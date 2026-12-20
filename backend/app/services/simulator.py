"""
Empirical Cooling Intervention Simulator for ThermaSense AI.

Models estimated Land Surface Temperature (LST) reductions across urban zones when
users adjust 5 sustainability levers:
  1. Number of trees planted
  2. Percentage increase in urban vegetation cover
  3. Green roof coverage (%)
  4. Reflective / cool roof coverage (%)
  5. Cool pavement coverage (%)

SCIENTIFIC TRANSPARENCY:
Uses documented empirical urban climatology response curves with diminishing-returns
saturation and explicit ±25% uncertainty bounds. Outputs are clearly labeled as
ESTIMATES—never scientifically guaranteed outcomes—and kept separate from ML forecasts.
"""

from __future__ import annotations

import math
from typing import Any, Dict, List, Optional

import numpy as np

from geospatial.city_registry import get_city
from geospatial.raster_processor import build_city_geospatial_snapshot, classify_hotspot, interpolate_heat_grid


SIMULATOR_ASSUMPTIONS = [
    "Cooling reductions are empirical Land Surface Temperature (LST) estimates derived from published urban climatology meta-analyses, NOT guaranteed physical outcomes.",
    "Tree canopy cooling assumes mature canopy area (~28 m² per tree after 5–7 years) with logarithmic saturation to prevent unrealistic linear cooling extrapolation.",
    "Reflective roof and green roof effects are weighted by each neighborhood's actual rooftop footprint fraction (roof_area_pct); total combined roof treatment is capped at 100% of available roofs.",
    "Cool pavement effects are weighted by each neighborhood's paved road area fraction (road_area_pct).",
    "Uncertainty band of ±25% reflects microclimate wind advection, humidity interactions, maintenance degradation, and building canyon geometry.",
    "Unit implementation costs reflect 2024–2025 Indian municipal procurement benchmarks in INR.",
]


def run_cooling_simulation(
    city_id: str,
    trees_planted: int = 25_000,
    vegetation_increase_pct: float = 8.0,
    green_roof_pct: float = 15.0,
    reflective_roof_pct: float = 30.0,
    cool_pavement_pct: float = 15.0,
    target_zone_ids: Optional[List[str]] = None,
    date_str: str = "2025-05",
) -> Dict[str, Any]:
    snapshot = build_city_geospatial_snapshot(city_id, date_str)
    city = get_city(city_id)
    zones = snapshot["zones"]

    target_set = set(target_zone_ids) if target_zone_ids else {z["zone_id"] for z in zones}
    target_zones = [z for z in zones if z["zone_id"] in target_set]
    total_target_area_km2 = sum(z["area_km2"] for z in target_zones) or 1.0

    # Prevent green + reflective roof share from exceeding 100% of available rooftops
    total_roof_req = green_roof_pct + reflective_roof_pct
    if total_roof_req > 100.0:
        scale_roof = 100.0 / total_roof_req
        eff_green_roof = green_roof_pct * scale_roof
        eff_refl_roof = reflective_roof_pct * scale_roof
    else:
        eff_green_roof = green_roof_pct
        eff_refl_roof = reflective_roof_pct

    # Distribute trees proportionally to each target zone's open/plantable land & heat deficit
    tree_weights = {}
    for z in target_zones:
        deficit = max(0.05, 0.45 - z["ndvi"])
        tree_weights[z["zone_id"]] = z["area_km2"] * max(4.0, z["open_land_pct"]) * deficit
    sum_tw = sum(tree_weights.values()) or 1.0

    # Compute zone-by-zone before & after LST
    before_lsts = [z["lst_c"] for z in zones]
    after_zones: List[Dict[str, Any]] = []
    zone_comparisons: List[Dict[str, Any]] = []

    cost_trees = 0.0
    cost_veg = 0.0
    cost_green_roof = 0.0
    cost_refl_roof = 0.0
    cost_cool_pavement = 0.0
    pop_benefiting = 0

    for z in zones:
        if z["zone_id"] not in target_set:
            after_z = dict(z)
            after_zones.append(after_z)
            zone_comparisons.append({
                "zone_id": z["zone_id"],
                "name": z["name"],
                "land_use": z["land_use"],
                "targeted": False,
                "before_lst_c": z["lst_c"],
                "after_lst_c": z["lst_c"],
                "delta_lst_c": 0.0,
                "before_hotspot": z["is_hotspot"],
                "after_hotspot": z["is_hotspot"],
                "population_est": z["population_est"],
            })
            continue

        area_m2 = z["area_km2"] * 1_000_000.0
        roof_m2 = area_m2 * (z["roof_area_pct"] / 100.0)
        road_m2 = area_m2 * (z["road_area_pct"] / 100.0)

        # 1. Trees cooling (canopy fraction -> logarithmic saturation)
        zone_trees = trees_planted * (tree_weights[z["zone_id"]] / sum_tw)
        canopy_added_pct = min(22.0, (zone_trees * 28.0 / area_m2) * 100.0)
        cool_trees = 0.095 * canopy_added_pct * (1.0 / (1.0 + 0.045 * canopy_added_pct))

        # 2. General urban vegetation increase (constrained by available open/permeable share)
        achievable_veg = min(vegetation_increase_pct, max(2.0, z["open_land_pct"] * 0.85))
        cool_veg = 0.072 * achievable_veg * (1.0 / (1.0 + 0.025 * achievable_veg))

        # 3. Green roof cooling (scaled by rooftop share of zone)
        cool_gr = 0.042 * eff_green_roof * (z["roof_area_pct"] / 40.0) * (1.0 / (1.0 + 0.012 * eff_green_roof))

        # 4. Reflective / cool roof cooling (higher solar reflectance efficiency)
        cool_rr = 0.048 * eff_refl_roof * (z["roof_area_pct"] / 40.0) * (1.0 / (1.0 + 0.010 * eff_refl_roof))

        # 5. Cool pavement cooling (scaled by paved road share)
        cool_cp = 0.036 * cool_pavement_pct * (z["road_area_pct"] / 25.0) * (1.0 / (1.0 + 0.015 * cool_pavement_pct))

        # Combined cooling with mild physical saturation ceiling (max ~6.2°C LST reduction)
        raw_cool = cool_trees + cool_veg + cool_gr + cool_rr + cool_cp
        total_cool = 6.2 * math.tanh(raw_cool / 6.2)

        # Cannot cool below natural rural baseline minus 0.5°C
        min_physical_lst = z["rural_baseline_lst_c"] - 0.5
        after_lst = max(min_physical_lst, z["lst_c"] - total_cool)
        actual_delta = round(z["lst_c"] - after_lst, 2)

        # Costs (practical phased municipal coverage in INR)
        cost_trees += zone_trees * 1_450.0
        veg_area_m2 = area_m2 * (achievable_veg / 100.0) * 0.12
        cost_veg += veg_area_m2 * 480.0
        gr_m2 = roof_m2 * (eff_green_roof / 100.0) * 0.15
        cost_green_roof += gr_m2 * 2_650.0
        rr_m2 = roof_m2 * (eff_refl_roof / 100.0) * 0.35
        cost_refl_roof += rr_m2 * 240.0
        cp_m2 = road_m2 * (cool_pavement_pct / 100.0) * 0.25
        cost_cool_pavement += cp_m2 * 520.0

        if actual_delta >= 0.25:
            pop_benefiting += int(round(z["population_est"] * min(0.90, 0.35 + actual_delta * 0.18)))

        after_z = dict(z)
        after_z["lst_c"] = round(after_lst, 2)
        after_z["uhi_intensity_c"] = round(after_lst - z["rural_baseline_lst_c"], 2)
        after_z["vegetation_pct"] = round(min(88.0, z["vegetation_pct"] + achievable_veg * 0.75 + canopy_added_pct * 0.5), 1)
        after_z["delta_lst_c"] = -actual_delta
        after_zones.append(after_z)

    # Re-evaluate hotspot counts using baseline mean/std reference threshold so reduction is honest
    base_mean = float(np.mean(before_lsts))
    base_std = float(np.std(before_lsts)) or 1.0

    hotspots_before = sum(1 for z in zones if z["is_hotspot"])
    hotspots_after = 0
    for idx, az in enumerate(after_zones):
        z_ref = (az["lst_c"] - base_mean) / base_std
        h_label, is_hot = classify_hotspot(az["lst_c"], az["uhi_intensity_c"], z_ref)
        az["hotspot_category"] = h_label
        az["is_hotspot"] = is_hot
        if is_hot:
            hotspots_after += 1

        bz = zones[idx]
        if bz["zone_id"] in target_set:
            zone_comparisons.append({
                "zone_id": az["zone_id"],
                "name": az["name"],
                "land_use": az["land_use"],
                "targeted": True,
                "before_lst_c": bz["lst_c"],
                "after_lst_c": az["lst_c"],
                "delta_lst_c": round(az["lst_c"] - bz["lst_c"], 2),
                "before_hotspot": bz["is_hotspot"],
                "after_hotspot": az["is_hotspot"],
                "population_est": az["population_est"],
            })

    zone_comparisons.sort(key=lambda x: x["delta_lst_c"])

    # Interpolated heat grids for before-and-after interactive map slider
    after_heat_grid, _, _ = interpolate_heat_grid(after_zones, city, grid_size=22)

    # Build after GeoJSON reusing before geometry coordinates
    after_features = []
    for idx, feat in enumerate(snapshot["geojson"]["features"]):
        az = after_zones[idx]
        after_features.append({
            "type": "Feature",
            "id": az["zone_id"],
            "properties": az,
            "geometry": feat["geometry"],
        })

    avg_before = float(np.mean([z["lst_c"] for z in zones]))
    avg_after = float(np.mean([z["lst_c"] for z in after_zones]))
    est_reduction = round(max(0.0, avg_before - avg_after), 2)
    max_zone_reduction = round(
        max([abs(c["delta_lst_c"]) for c in zone_comparisons] or [0.0]), 2
    )

    total_cost_inr = round(cost_trees + cost_veg + cost_green_roof + cost_refl_roof + cost_cool_pavement)
    hotspot_pct_before = round(hotspots_before / max(1, len(zones)) * 100.0, 1)
    hotspot_pct_after = round(hotspots_after / max(1, len(zones)) * 100.0, 1)

    # Approximate air temperature relief (~45% of daytime LST reduction per urban climatology studies)
    est_air_relief = round(est_reduction * 0.45, 2)

    return {
        "city": snapshot["city"],
        "date": snapshot["date"],
        "provenance": snapshot["provenance"],
        "is_estimate": True,
        "estimate_label": "Empirical Simulation Estimate (±25% Uncertainty)",
        "inputs": {
            "trees_planted": trees_planted,
            "vegetation_increase_pct": vegetation_increase_pct,
            "green_roof_pct": round(eff_green_roof, 1),
            "reflective_roof_pct": round(eff_refl_roof, 1),
            "cool_pavement_pct": cool_pavement_pct,
            "target_zones_count": len(target_zones),
            "target_area_km2": round(total_target_area_km2, 2),
        },
        "summary": {
            "before_avg_lst_c": round(avg_before, 2),
            "after_avg_lst_c": round(avg_after, 2),
            "estimated_lst_reduction_c": est_reduction,
            "uncertainty_range_c": [round(est_reduction * 0.75, 2), round(est_reduction * 1.25, 2)],
            "estimated_air_temp_relief_c": est_air_relief,
            "max_zone_reduction_c": max_zone_reduction,
            "hotspots_before": hotspots_before,
            "hotspots_after": hotspots_after,
            "hotspot_reduction_count": max(0, hotspots_before - hotspots_after),
            "hotspot_coverage_before_pct": hotspot_pct_before,
            "hotspot_coverage_after_pct": hotspot_pct_after,
            "estimated_total_cost_inr": total_cost_inr,
            "estimated_total_cost_crores": round(total_cost_inr / 10_000_000.0, 2),
            "population_benefiting": int(pop_benefiting),
            "co2_sequestration_tons_yr": round(trees_planted * 0.022 + vegetation_increase_pct * 48.0, 1),
        },
        "cost_breakdown": [
            {"lever": "Tree Plantation", "cost_inr": round(cost_trees)},
            {"lever": "Urban Vegetation Expansion", "cost_inr": round(cost_veg)},
            {"lever": "Green Roofs", "cost_inr": round(cost_green_roof)},
            {"lever": "Reflective / Cool Roofs", "cost_inr": round(cost_refl_roof)},
            {"lever": "Cool Pavements", "cost_inr": round(cost_cool_pavement)},
        ],
        "zone_comparisons": zone_comparisons,
        "before_geojson": snapshot["geojson"],
        "after_geojson": {"type": "FeatureCollection", "features": after_features},
        "before_heat_grid": snapshot["heat_grid"],
        "after_heat_grid": after_heat_grid,
        "assumptions": SIMULATOR_ASSUMPTIONS,
    }
