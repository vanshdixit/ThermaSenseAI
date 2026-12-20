"""
Budget-Based Cooling Optimization Engine powered by Google OR-Tools (CBC MILP Solver).

Formulates urban cooling budget allocation as a Mixed-Integer Linear Program (MILP):
  Decision Variables: x_i in {0, 1} for each candidate zone-level cooling intervention i
  Subject to:
    1. Budget Constraint:        sum(cost_i * x_i) <= budget_inr
    2. Spatial Capacity Cap:     at most 3 complementary interventions per urban zone
    3. Roof Competition Cap:     green_roof + reflective_cool_roof <= 1 per zone (non-overlapping roof footprint)
    4. Land Competition Cap:     if open_land_pct < 12%, tree_plantation + urban_green_space <= 1 per zone
    5. Feasibility Filter:       only interventions with feasibility_score >= min_feasibility

Objectives supported:
  - `balanced`:       Multi-criteria composite (35% Cooling + 25% Population + 25% Vulnerability Equity + 15% Feasibility)
  - `max_cooling`:    Maximize cumulative zone-weighted surface cooling (°C)
  - `max_population`: Maximize total urban population directly benefiting
  - `max_equity`:     Maximize Heat-Vulnerability-weighted cooling prioritizing Critical & High-risk zones

Also computes 3 alternative strategy portfolios for the exact same budget + a 4-point
budget sensitivity curve (50%, 100%, 150%, 200%) for transparent municipal decision-making.
"""

from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional

from ortools.linear_solver import pywraplp

from backend.app.services.recommendations import generate_city_recommendations
from geospatial.raster_processor import build_city_geospatial_snapshot

logger = logging.getLogger(__name__)


def _compute_item_utility(rec: Dict[str, Any], objective: str) -> float:
    """Compute strictly positive normalized utility weight for OR-Tools objective function."""
    cooling_n = rec["cooling_potential_c"] / 2.5
    pop_n = min(1.5, rec["population_benefiting"] / 35_000.0)
    equity_n = (rec["hvi_score"] ** 1.4) * (1.0 + cooling_n * 0.5)
    feas_n = rec["feasibility_score"] / 100.0

    if objective == "max_cooling":
        return 0.78 * cooling_n + 0.12 * equity_n + 0.10 * feas_n
    if objective == "max_population":
        return 0.72 * pop_n + 0.18 * cooling_n + 0.10 * feas_n
    if objective == "max_equity":
        return 0.65 * equity_n + 0.20 * pop_n + 0.15 * cooling_n
    if objective == "quick_wins":
        return 0.50 * feas_n + 0.30 * (cooling_n / max(0.3, rec["estimated_cost_inr"] / 1e7)) + 0.20 * equity_n
    # Default: balanced
    return 0.35 * cooling_n + 0.25 * pop_n + 0.25 * equity_n + 0.15 * feas_n


def _solve_milp_portfolio(
    candidates: List[Dict[str, Any]],
    zone_lookup: Dict[str, Dict[str, Any]],
    budget_inr: float,
    objective: str,
    min_feasibility: int = 50,
) -> Dict[str, Any]:
    eligible = [c for c in candidates if c["feasibility_score"] >= min_feasibility and c["estimated_cost_inr"] <= budget_inr]

    if not eligible:
        return {
            "solver_status": "NO_ELIGIBLE_CANDIDATES",
            "selected": [],
            "spent_inr": 0.0,
            "remaining_budget_inr": round(budget_inr, 2),
            "budget_utilization_pct": 0.0,
            "estimated_city_cooling_c": 0.0,
            "estimated_target_zone_cooling_c": 0.0,
            "population_benefiting": 0,
            "cost_effectiveness_score": 0.0,
            "inr_per_resident_cooled": 0.0,
            "interventions_count": 0,
            "zones_covered": 0,
            "allocation_by_type": [],
            "allocation_by_zone": [],
        }

    solver = pywraplp.Solver.CreateSolver("CBC")
    if solver is None:
        raise RuntimeError("Google OR-Tools CBC MILP solver failed to initialize.")

    x = [solver.IntVar(0, 1, f"x_{i}") for i in range(len(eligible))]

    # 1. Budget Constraint
    solver.Add(
        sum(eligible[i]["estimated_cost_inr"] * x[i] for i in range(len(eligible))) <= budget_inr
    )

    # Group indices by zone for spatial & land-use capacity constraints
    by_zone: Dict[str, List[int]] = {}
    for i, rec in enumerate(eligible):
        by_zone.setdefault(rec["zone_id"], []).append(i)

    for zid, idxs in by_zone.items():
        # 2. Max 3 interventions per zone to avoid over-concentrating budget in one ward
        solver.Add(sum(x[i] for i in idxs) <= 3)

        # 3. Roof footprint mutual exclusion (either cool roof or green roof per phase in same zone)
        roof_idxs = [i for i in idxs if eligible[i]["intervention_type"] in ("reflective_cool_roof", "green_roof")]
        if len(roof_idxs) > 1:
            solver.Add(sum(x[i] for i in roof_idxs) <= 1)

        # 4. Space-constrained open land cap
        z_info = zone_lookup.get(zid, {})
        if z_info.get("open_land_pct", 20.0) < 12.0:
            land_idxs = [i for i in idxs if eligible[i]["intervention_type"] in ("tree_plantation", "urban_green_space")]
            if len(land_idxs) > 1:
                solver.Add(sum(x[i] for i in land_idxs) <= 1)

    # Objective function
    objective_expr = sum(_compute_item_utility(eligible[i], objective) * x[i] for i in range(len(eligible)))
    solver.Maximize(objective_expr)

    status = solver.Solve()
    status_name = {
        pywraplp.Solver.OPTIMAL: "OPTIMAL",
        pywraplp.Solver.FEASIBLE: "FEASIBLE",
        pywraplp.Solver.INFEASIBLE: "INFEASIBLE",
    }.get(status, "UNKNOWN")

    selected = [eligible[i] for i in range(len(eligible)) if x[i].solution_value() > 0.5]
    selected.sort(key=lambda r: r["priority_score"], reverse=True)

    spent_inr = float(sum(r["estimated_cost_inr"] for r in selected))
    remaining_inr = max(0.0, budget_inr - spent_inr)
    utilization = (spent_inr / budget_inr * 100.0) if budget_inr > 0 else 0.0

    # Aggregate zone-level cooling with diminishing synergy when multiple interventions overlap in the same zone
    zone_cool_map: Dict[str, float] = {}
    zone_pop_map: Dict[str, int] = {}
    zone_cost_map: Dict[str, float] = {}
    for r in selected:
        zid = r["zone_id"]
        prev = zone_cool_map.get(zid, 0.0)
        # Diminishing addition inside same zone (0.78 synergy decay)
        added = r["cooling_potential_c"] * (0.78 if prev > 0 else 1.0)
        zone_cool_map[zid] = min(4.2, prev + added)
        # Avoid double counting zone population beyond 85% of total zone population
        z_total_pop = zone_lookup.get(zid, {}).get("population_est", r["population_benefiting"])
        zone_pop_map[zid] = min(int(z_total_pop * 0.85), zone_pop_map.get(zid, 0) + r["population_benefiting"])
        zone_cost_map[zid] = zone_cost_map.get(zid, 0.0) + r["estimated_cost_inr"]

    total_zones_in_city = max(1, len(zone_lookup))
    avg_target_zone_cooling = (
        sum(zone_cool_map.values()) / len(zone_cool_map) if zone_cool_map else 0.0
    )
    city_wide_cooling = sum(zone_cool_map.values()) / total_zones_in_city
    pop_benefiting = sum(zone_pop_map.values())

    # Cost-effectiveness score: composite of °C-impact and population reached per ₹ Crore (scaled 0-100)
    spent_crores = max(0.1, spent_inr / 10_000_000.0)
    raw_ce = (sum(zone_cool_map.values()) * (pop_benefiting / 100_000.0)) / spent_crores
    cost_effectiveness = round(min(99.5, 22.0 + raw_ce * 4.5), 1) if selected else 0.0
    inr_per_resident = round(spent_inr / max(1, pop_benefiting), 1) if pop_benefiting > 0 else 0.0

    # Allocation breakdown by intervention type
    by_type: Dict[str, Dict[str, Any]] = {}
    for r in selected:
        t = r["intervention_type"]
        if t not in by_type:
            by_type[t] = {
                "intervention_type": t,
                "intervention_name": r["intervention_name"],
                "count": 0,
                "total_units": 0,
                "unit_label": r["unit_label"],
                "budget_inr": 0.0,
                "share_pct": 0.0,
                "avg_cooling_c": 0.0,
            }
        by_type[t]["count"] += 1
        by_type[t]["total_units"] += r["scale_units"]
        by_type[t]["budget_inr"] += r["estimated_cost_inr"]
        by_type[t]["avg_cooling_c"] += r["cooling_potential_c"]

    allocation_by_type = []
    for item in by_type.values():
        item["share_pct"] = round((item["budget_inr"] / spent_inr * 100.0) if spent_inr > 0 else 0.0, 1)
        item["avg_cooling_c"] = round(item["avg_cooling_c"] / max(1, item["count"]), 2)
        allocation_by_type.append(item)
    allocation_by_type.sort(key=lambda x: x["budget_inr"], reverse=True)

    allocation_by_zone = [
        {
            "zone_id": zid,
            "zone_name": zone_lookup[zid]["name"],
            "hvi_score": zone_lookup[zid]["hvi_score"],
            "baseline_lst_c": zone_lookup[zid]["lst_c"],
            "estimated_cooling_c": round(zone_cool_map[zid], 2),
            "post_intervention_lst_c": round(zone_lookup[zid]["lst_c"] - zone_cool_map[zid], 2),
            "budget_inr": round(zone_cost_map[zid], 2),
            "population_benefiting": zone_pop_map[zid],
        }
        for zid in zone_cool_map
    ]
    allocation_by_zone.sort(key=lambda x: x["budget_inr"], reverse=True)

    return {
        "solver_status": status_name,
        "selected": selected,
        "spent_inr": round(spent_inr, 2),
        "remaining_budget_inr": round(remaining_inr, 2),
        "budget_utilization_pct": round(utilization, 1),
        "estimated_city_cooling_c": round(city_wide_cooling, 2),
        "estimated_target_zone_cooling_c": round(avg_target_zone_cooling, 2),
        "population_benefiting": int(pop_benefiting),
        "cost_effectiveness_score": cost_effectiveness,
        "inr_per_resident_cooled": inr_per_resident,
        "interventions_count": len(selected),
        "zones_covered": len(zone_cool_map),
        "allocation_by_type": allocation_by_type,
        "allocation_by_zone": allocation_by_zone,
    }


def optimize_cooling_budget(
    city_id: str,
    budget_inr: float,
    objective: str = "balanced",
    target_zone_ids: Optional[List[str]] = None,
    min_feasibility: int = 50,
    date_str: str = "2025-05",
) -> Dict[str, Any]:
    """Run primary Google OR-Tools MILP optimization + alternative strategies + budget sensitivity."""
    snapshot = build_city_geospatial_snapshot(city_id, date_str)
    rec_bundle = generate_city_recommendations(city_id, date_str)

    zones = snapshot["zones"]
    zone_lookup = {z["zone_id"]: z for z in zones}
    candidates = rec_bundle["recommendations"]

    if target_zone_ids:
        target_set = set(target_zone_ids)
        candidates = [c for c in candidates if c["zone_id"] in target_set]
        zone_lookup = {zid: z for zid, z in zone_lookup.items() if zid in target_set}

    primary = _solve_milp_portfolio(
        candidates=candidates,
        zone_lookup=zone_lookup,
        budget_inr=budget_inr,
        objective=objective,
        min_feasibility=min_feasibility,
    )

    # Compute 3 alternative strategies for direct comparison under identical budget
    alt_specs = [
        ("balanced", "Balanced Multi-Objective"),
        ("max_cooling", "Maximum Surface Cooling"),
        ("max_equity", "Vulnerable Communities First"),
        ("max_population", "Maximum Population Reach"),
        ("quick_wins", "High-Feasibility Quick Wins"),
    ]
    alternatives = []
    for obj_key, label in alt_specs:
        if obj_key == objective:
            continue
        alt_res = _solve_milp_portfolio(
            candidates=candidates,
            zone_lookup=zone_lookup,
            budget_inr=budget_inr,
            objective=obj_key,
            min_feasibility=min_feasibility,
        )
        alternatives.append({
            "objective": obj_key,
            "strategy_name": label,
            "spent_inr": alt_res["spent_inr"],
            "remaining_budget_inr": alt_res["remaining_budget_inr"],
            "interventions_count": alt_res["interventions_count"],
            "zones_covered": alt_res["zones_covered"],
            "estimated_target_zone_cooling_c": alt_res["estimated_target_zone_cooling_c"],
            "estimated_city_cooling_c": alt_res["estimated_city_cooling_c"],
            "population_benefiting": alt_res["population_benefiting"],
            "cost_effectiveness_score": alt_res["cost_effectiveness_score"],
            "top_mix": [a["intervention_name"] for a in alt_res["allocation_by_type"][:3]],
        })

    # Budget sensitivity comparison (50%, 100%, 150%, 200% of entered budget)
    sensitivity = []
    for mult in (0.5, 1.0, 1.5, 2.0):
        b_val = round(budget_inr * mult)
        s_res = _solve_milp_portfolio(
            candidates=candidates,
            zone_lookup=zone_lookup,
            budget_inr=b_val,
            objective=objective,
            min_feasibility=min_feasibility,
        )
        sensitivity.append({
            "multiplier": mult,
            "budget_inr": b_val,
            "budget_crores": round(b_val / 10_000_000.0, 2),
            "spent_inr": s_res["spent_inr"],
            "estimated_city_cooling_c": s_res["estimated_city_cooling_c"],
            "estimated_target_zone_cooling_c": s_res["estimated_target_zone_cooling_c"],
            "population_benefiting": s_res["population_benefiting"],
            "interventions_count": s_res["interventions_count"],
            "cost_effectiveness_score": s_res["cost_effectiveness_score"],
        })

    return {
        "city": snapshot["city"],
        "date": snapshot["date"],
        "provenance": snapshot["provenance"],
        "solver_engine": "Google OR-Tools (CBC Mixed-Integer Linear Programming)",
        "request": {
            "budget_inr": budget_inr,
            "budget_crores": round(budget_inr / 10_000_000.0, 2),
            "objective": objective,
            "min_feasibility": min_feasibility,
            "target_zone_count": len(zone_lookup),
        },
        "portfolio": primary,
        "alternative_strategies": alternatives,
        "budget_sensitivity": sensitivity,
        "assumptions_note": (
            "Optimization uses empirical cooling-potential estimates per intervention project with "
            "diminishing returns for overlapping interventions in the same zone and strict rooftop/open-space "
            "capacity constraints. Outcomes are planning estimates, not guaranteed physical measurements."
        ),
    }
