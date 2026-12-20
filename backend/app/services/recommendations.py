"""
Intelligent Cooling Recommendation Engine for ThermaSense AI.

Deterministic, environmentally grounded rule & scoring engine (NO random AI text).
Analyzes each urban zone's LST, UHI intensity, NDVI, NDBI, land-use type, roof/road/open-land
availability, population density, and Heat Vulnerability Index (HVI) to recommend tailored
interventions from 6 evidence-backed urban cooling categories:
  1. Tree Plantation
  2. Green Roofs
  3. Reflective / Cool Roofs
  4. Cool Pavements
  5. Urban Green Spaces
  6. Shade Infrastructure
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, List, Optional

from geospatial.raster_processor import build_city_geospatial_snapshot


@dataclass(frozen=True)
class InterventionCatalogItem:
    type_id: str
    name: str
    category: str
    unit_label: str
    cost_per_unit_inr: float
    cooling_per_project_min_c: float
    cooling_per_project_max_c: float
    co2_tons_per_yr_per_project: float
    energy_savings_mwh_yr: float
    stormwater_k_liters_yr: float
    maintenance_note: str
    evidence_citation: str


INTERVENTION_CATALOG: Dict[str, InterventionCatalogItem] = {
    "reflective_cool_roof": InterventionCatalogItem(
        type_id="reflective_cool_roof",
        name="Reflective / Cool Roofs",
        category="Built Envelope",
        unit_label="sq.m coated",
        cost_per_unit_inr=240.0,  # ~₹240/m² solar reflective white/lime elastomeric coating (Indian municipal benchmark)
        cooling_per_project_min_c=1.1,
        cooling_per_project_max_c=2.4,
        co2_tons_per_yr_per_project=62.0,
        energy_savings_mwh_yr=145.0,
        stormwater_k_liters_yr=0.0,
        maintenance_note="Recoating every 4–5 years; rapid 2–6 week deployment across residential & industrial sheds.",
        evidence_citation="Ahmedabad Heat Action Plan Cool Roofs Program; Akbari et al. (2009) solar reflectance studies.",
    ),
    "tree_plantation": InterventionCatalogItem(
        type_id="tree_plantation",
        name="Tree Plantation (Native Canopy)",
        category="Urban Forestry",
        unit_label="trees planted",
        cost_per_unit_inr=1_450.0,  # Sapling, tree guard, soil prep & 3-year survival watering in Indian cities
        cooling_per_project_min_c=0.9,
        cooling_per_project_max_c=2.1,
        co2_tons_per_yr_per_project=110.0,
        energy_savings_mwh_yr=58.0,
        stormwater_k_liters_yr=420.0,
        maintenance_note="3-year irrigation & survival monitoring; full canopy cooling develops over 4–7 years.",
        evidence_citation="Bowler et al. (2010) Urban Greening Meta-Analysis; Ziter et al. (2019) PNAS canopy thresholds.",
    ),
    "green_roof": InterventionCatalogItem(
        type_id="green_roof",
        name="Green Roofs (Extensive Vegetated)",
        category="Green Infrastructure",
        unit_label="sq.m installed",
        cost_per_unit_inr=2_650.0,  # Waterproofing membrane, drainage layer, substrate & hardy sedum/native flora
        cooling_per_project_min_c=0.8,
        cooling_per_project_max_c=1.9,
        co2_tons_per_yr_per_project=48.0,
        energy_savings_mwh_yr=120.0,
        stormwater_k_liters_yr=680.0,
        maintenance_note="Requires structural load audit (~120 kg/m²) and drip irrigation; best on RCC institutional/commercial roofs.",
        evidence_citation="Santamouris (2014) Solar Energy review of vegetated vs reflective roof cooling.",
    ),
    "cool_pavement": InterventionCatalogItem(
        type_id="cool_pavement",
        name="Cool Pavements (High-Albedo Seal)",
        category="Mobility & Roads",
        unit_label="sq.m treated",
        cost_per_unit_inr=520.0,  # High-SRI light-aggregate / acrylic seal coat on urban asphalt corridors
        cooling_per_project_min_c=0.6,
        cooling_per_project_max_c=1.5,
        co2_tons_per_yr_per_project=18.0,
        energy_savings_mwh_yr=32.0,
        stormwater_k_liters_yr=180.0,
        maintenance_note="Periodic sweeping to preserve solar reflectance; prioritize bus lanes, markets & industrial truck corridors.",
        evidence_citation="US EPA Cool Pavements Compendium; Phoenix & Los Angeles Cool Seal field pilots.",
    ),
    "urban_green_space": InterventionCatalogItem(
        type_id="urban_green_space",
        name="Urban Green Spaces & Pocket Parks",
        category="Open Space Cooling",
        unit_label="sq.m developed",
        cost_per_unit_inr=1_200.0,  # Multi-layer Miyawaki/native micro-forests, permeable paths & water recharge pits
        cooling_per_project_min_c=1.2,
        cooling_per_project_max_c=2.8,
        co2_tons_per_yr_per_project=145.0,
        energy_savings_mwh_yr=74.0,
        stormwater_k_liters_yr=1_150.0,
        maintenance_note="Municipal land parcel identification required; creates measurable Park Cool Island (PCI) radius up to 300m.",
        evidence_citation="Yu et al. (2020) Urban Park Cool Island Thresholds; Indian Smart Cities pocket-park norms.",
    ),
    "shade_infrastructure": InterventionCatalogItem(
        type_id="shade_infrastructure",
        name="Shade Infrastructure (Transit & Markets)",
        category="Pedestrian Protection",
        unit_label="structures / canopies",
        cost_per_unit_inr=285_000.0,  # Tensile/solar-integrated shade canopy + misting/cool-water kiosk for busy nodes
        cooling_per_project_min_c=0.7,
        cooling_per_project_max_c=1.6,
        co2_tons_per_yr_per_project=26.0,
        energy_savings_mwh_yr=44.0,
        stormwater_k_liters_yr=85.0,
        maintenance_note="High pedestrian thermal comfort gain (Mean Radiant Temp drop 6–10°C beneath canopy) in space-constrained cores.",
        evidence_citation="Middel et al. (2021) Urban Shade Equity; NDMA Heatwave Action Guidelines.",
    ),
}


def _priority_from_score(score: float) -> str:
    if score >= 78:
        return "Critical"
    if score >= 62:
        return "High"
    if score >= 45:
        return "Medium"
    return "Low"


def _evaluate_zone_interventions(zone: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Deterministically evaluate suitable interventions for a single zone based on real physical attributes."""
    lst = zone["lst_c"]
    uhi = zone["uhi_intensity_c"]
    ndvi = zone["ndvi"]
    ndbi = zone["ndbi"]
    land_use = zone["land_use"]
    roof_pct = zone["roof_area_pct"]
    road_pct = zone["road_area_pct"]
    open_pct = zone["open_land_pct"]
    area_m2 = zone["area_km2"] * 1_000_000.0
    pop = zone["population_est"]
    hvi = zone["hvi_score"]

    # Skip cool vegetated buffers unless mild monitoring
    if land_use == "Urban Green/Water" and lst < 40.5:
        return []

    recs: List[Dict[str, Any]] = []

    # 1. Reflective / Cool Roofs — ideal where roof_pct >= 30% & high heat
    if roof_pct >= 28.0 and (lst >= 42.0 or uhi >= 4.0):
        cat = INTERVENTION_CATALOG["reflective_cool_roof"]
        # Target 12% of zone rooftops as a practical municipal phase-1 program
        target_m2 = int(round(min(65_000, max(12_000, area_m2 * (roof_pct / 100.0) * 0.04))))
        cost_inr = round(target_m2 * cat.cost_per_unit_inr)
        cooling_est = round(
            min(2.4, 0.95 + 0.015 * roof_pct + 0.06 * max(0.0, uhi - 4.0)),
            2,
        )
        feasibility = int(min(96, 78 + (12 if land_use in ("Industrial", "High-Density Residential") else 4)))
        priority_score = 0.40 * min(100, (lst - 35) * 6.5) + 0.35 * (hvi * 100) + 0.25 * feasibility
        pop_benefit = int(round(pop * min(0.55, 0.22 + roof_pct / 160.0)))
        recs.append({
            "recommendation_id": f"{zone['zone_id']}_cool_roof",
            "zone_id": zone["zone_id"],
            "zone_name": zone["name"],
            "lat": zone["lat"],
            "lon": zone["lon"],
            "land_use": land_use,
            "intervention_type": cat.type_id,
            "intervention_name": cat.name,
            "category": cat.category,
            "scale_units": target_m2,
            "unit_label": cat.unit_label,
            "estimated_cost_inr": cost_inr,
            "cooling_potential_c": cooling_est,
            "cooling_range_c": [round(cooling_est * 0.75, 2), round(cooling_est * 1.25, 2)],
            "population_benefiting": pop_benefit,
            "feasibility_score": feasibility,
            "priority_score": round(priority_score, 1),
            "priority_level": _priority_from_score(priority_score),
            "hvi_score": hvi,
            "zone_lst_c": lst,
            "zone_ndvi": ndvi,
            "environmental_benefits": {
                "co2_reduction_tons_yr": round(cat.co2_tons_per_yr_per_project * (target_m2 / 25_000), 1),
                "energy_savings_mwh_yr": round(cat.energy_savings_mwh_yr * (target_m2 / 25_000), 1),
                "stormwater_retention_kl_yr": 0.0,
                "indoor_peak_temp_drop_c": "2.0–3.5°C indoor relief",
            },
            "explanation": (
                f"{zone['name']} exhibits high daytime surface heat ({lst:.1f}°C LST, +{uhi:.1f}°C UHI) "
                f"with {roof_pct:.0f}% rooftop surface share ({land_use}). High-albedo reflective roof coatings "
                f"over {target_m2:,} m² offer rapid, high-feasibility surface cooling without requiring scarce ground land."
            ),
            "evidence_citation": cat.evidence_citation,
            "maintenance_note": cat.maintenance_note,
        })

    # 2. Tree Plantation — suited where NDVI < 0.28 and open_land_pct >= 7%
    if ndvi < 0.30 and open_pct >= 6.0:
        cat = INTERVENTION_CATALOG["tree_plantation"]
        trees = int(round(min(8_000, max(1_500, zone["area_km2"] * open_pct * 85))))
        cost_inr = round(trees * cat.cost_per_unit_inr)
        cooling_est = round(
            min(2.1, 0.75 + (0.28 - ndvi) * 3.8 + min(0.4, trees / 15_000)),
            2,
        )
        feasibility = int(min(92, 62 + open_pct * 1.2))
        priority_score = 0.38 * min(100, (lst - 35) * 6.2) + 0.37 * (hvi * 100) + 0.25 * (100 - ndvi * 200)
        pop_benefit = int(round(pop * min(0.50, 0.24 + open_pct / 90.0)))
        recs.append({
            "recommendation_id": f"{zone['zone_id']}_tree_plantation",
            "zone_id": zone["zone_id"],
            "zone_name": zone["name"],
            "lat": zone["lat"],
            "lon": zone["lon"],
            "land_use": land_use,
            "intervention_type": cat.type_id,
            "intervention_name": cat.name,
            "category": cat.category,
            "scale_units": trees,
            "unit_label": cat.unit_label,
            "estimated_cost_inr": cost_inr,
            "cooling_potential_c": cooling_est,
            "cooling_range_c": [round(cooling_est * 0.75, 2), round(cooling_est * 1.25, 2)],
            "population_benefiting": pop_benefit,
            "feasibility_score": feasibility,
            "priority_score": round(priority_score, 1),
            "priority_level": _priority_from_score(priority_score),
            "hvi_score": hvi,
            "zone_lst_c": lst,
            "zone_ndvi": ndvi,
            "environmental_benefits": {
                "co2_reduction_tons_yr": round(trees * 0.022, 1),
                "energy_savings_mwh_yr": round(cat.energy_savings_mwh_yr * (trees / 3_500), 1),
                "stormwater_retention_kl_yr": round(cat.stormwater_k_liters_yr * (trees / 3_500), 1),
                "air_quality_benefit": "PM2.5 & dust interception along avenues",
            },
            "explanation": (
                f"Low vegetation density (NDVI {ndvi:.2f}, {zone['vegetation_pct']:.1f}% canopy) combined with "
                f"{open_pct:.0f}% available open/roadside land makes {zone['name']} well suited for planting "
                f"{trees:,} heat-tolerant native shade trees (Neem, Pongamia, Peepal, Amaltas)."
            ),
            "evidence_citation": cat.evidence_citation,
            "maintenance_note": cat.maintenance_note,
        })

    # 3. Cool Pavements — suited for Transit Corridors, Industrial, Dense Commercial with road_pct >= 20%
    if road_pct >= 20.0 and lst >= 42.5:
        cat = INTERVENTION_CATALOG["cool_pavement"]
        target_m2 = int(round(min(45_000, max(10_000, area_m2 * (road_pct / 100.0) * 0.032))))
        cost_inr = round(target_m2 * cat.cost_per_unit_inr)
        cooling_est = round(min(1.5, 0.55 + 0.022 * road_pct + 0.03 * max(0.0, uhi - 4.0)), 2)
        feasibility = int(min(86, 68 + (10 if land_use in ("Transit Corridor", "Industrial") else 2)))
        priority_score = 0.42 * min(100, (lst - 35) * 6.0) + 0.30 * (hvi * 100) + 0.28 * min(100, road_pct * 3.1)
        pop_benefit = int(round(pop * min(0.45, 0.18 + road_pct / 110.0)))
        recs.append({
            "recommendation_id": f"{zone['zone_id']}_cool_pavement",
            "zone_id": zone["zone_id"],
            "zone_name": zone["name"],
            "lat": zone["lat"],
            "lon": zone["lon"],
            "land_use": land_use,
            "intervention_type": cat.type_id,
            "intervention_name": cat.name,
            "category": cat.category,
            "scale_units": target_m2,
            "unit_label": cat.unit_label,
            "estimated_cost_inr": cost_inr,
            "cooling_potential_c": cooling_est,
            "cooling_range_c": [round(cooling_est * 0.75, 2), round(cooling_est * 1.25, 2)],
            "population_benefiting": pop_benefit,
            "feasibility_score": feasibility,
            "priority_score": round(priority_score, 1),
            "priority_level": _priority_from_score(priority_score),
            "hvi_score": hvi,
            "zone_lst_c": lst,
            "zone_ndvi": ndvi,
            "environmental_benefits": {
                "co2_reduction_tons_yr": round(cat.co2_tons_per_yr_per_project * (target_m2 / 20_000), 1),
                "energy_savings_mwh_yr": round(cat.energy_savings_mwh_yr * (target_m2 / 20_000), 1),
                "stormwater_retention_kl_yr": round(cat.stormwater_k_liters_yr * (target_m2 / 20_000), 1),
                "nighttime_heat_release": "Reduces asphalt heat storage after sunset",
            },
            "explanation": (
                f"Extensive dark paved road corridors ({road_pct:.0f}% road coverage, NDBI {ndbi:.2f}) in "
                f"{zone['name']} amplify daytime surface heat ({lst:.1f}°C). Applying high-SRI cool pavement sealants "
                f"across {target_m2:,} m² of arterial roads directly cuts road heat absorption."
            ),
            "evidence_citation": cat.evidence_citation,
            "maintenance_note": cat.maintenance_note,
        })

    # 4. Green Roofs — suited for Dense Commercial, Institutional, Mixed Residential with RCC roofs
    if land_use in ("Dense Commercial", "Institutional", "Mixed Residential") and roof_pct >= 30.0 and lst >= 41.5:
        cat = INTERVENTION_CATALOG["green_roof"]
        target_m2 = int(round(min(12_000, max(3_500, area_m2 * (roof_pct / 100.0) * 0.008))))
        cost_inr = round(target_m2 * cat.cost_per_unit_inr)
        cooling_est = round(min(1.9, 0.72 + 0.014 * roof_pct + 0.04 * max(0.0, uhi - 3.0)), 2)
        feasibility = int(68 if land_use in ("Institutional", "Dense Commercial") else 58)
        priority_score = 0.36 * min(100, (lst - 35) * 6.0) + 0.34 * (hvi * 100) + 0.30 * feasibility
        pop_benefit = int(round(pop * 0.22))
        recs.append({
            "recommendation_id": f"{zone['zone_id']}_green_roof",
            "zone_id": zone["zone_id"],
            "zone_name": zone["name"],
            "lat": zone["lat"],
            "lon": zone["lon"],
            "land_use": land_use,
            "intervention_type": cat.type_id,
            "intervention_name": cat.name,
            "category": cat.category,
            "scale_units": target_m2,
            "unit_label": cat.unit_label,
            "estimated_cost_inr": cost_inr,
            "cooling_potential_c": cooling_est,
            "cooling_range_c": [round(cooling_est * 0.75, 2), round(cooling_est * 1.25, 2)],
            "population_benefiting": pop_benefit,
            "feasibility_score": feasibility,
            "priority_score": round(priority_score, 1),
            "priority_level": _priority_from_score(priority_score),
            "hvi_score": hvi,
            "zone_lst_c": lst,
            "zone_ndvi": ndvi,
            "environmental_benefits": {
                "co2_reduction_tons_yr": round(cat.co2_tons_per_yr_per_project * (target_m2 / 6_000), 1),
                "energy_savings_mwh_yr": round(cat.energy_savings_mwh_yr * (target_m2 / 6_000), 1),
                "stormwater_retention_kl_yr": round(cat.stormwater_k_liters_yr * (target_m2 / 6_000), 1),
                "biodiversity_benefit": "Pollinator habitat & monsoon runoff attenuation",
            },
            "explanation": (
                f"{zone['name']} ({land_use}) has substantial flat RCC roof inventory ({roof_pct:.0f}% roof area) "
                f"and scarce ground-level green cover (NDVI {ndvi:.2f}). Extensive vegetated roofs on {target_m2:,} m² "
                f"of commercial/public buildings combine evapotranspiration cooling with monsoon stormwater retention."
            ),
            "evidence_citation": cat.evidence_citation,
            "maintenance_note": cat.maintenance_note,
        })

    # 5. Urban Green Spaces & Pocket Parks — where open_land_pct >= 11% and NDVI < 0.27
    if open_pct >= 11.0 and ndvi < 0.27 and lst >= 42.0:
        cat = INTERVENTION_CATALOG["urban_green_space"]
        park_m2 = int(round(min(22_000, max(6_000, zone["area_km2"] * open_pct * 260))))
        cost_inr = round(park_m2 * cat.cost_per_unit_inr)
        cooling_est = round(min(2.7, 1.05 + (0.28 - ndvi) * 4.2 + min(0.35, park_m2 / 40_000)), 2)
        feasibility = int(min(84, 54 + open_pct * 1.1))
        priority_score = 0.35 * min(100, (lst - 35) * 6.2) + 0.40 * (hvi * 100) + 0.25 * feasibility
        pop_benefit = int(round(pop * min(0.55, 0.28 + open_pct / 120.0)))
        recs.append({
            "recommendation_id": f"{zone['zone_id']}_green_space",
            "zone_id": zone["zone_id"],
            "zone_name": zone["name"],
            "lat": zone["lat"],
            "lon": zone["lon"],
            "land_use": land_use,
            "intervention_type": cat.type_id,
            "intervention_name": cat.name,
            "category": cat.category,
            "scale_units": park_m2,
            "unit_label": cat.unit_label,
            "estimated_cost_inr": cost_inr,
            "cooling_potential_c": cooling_est,
            "cooling_range_c": [round(cooling_est * 0.75, 2), round(cooling_est * 1.25, 2)],
            "population_benefiting": pop_benefit,
            "feasibility_score": feasibility,
            "priority_score": round(priority_score, 1),
            "priority_level": _priority_from_score(priority_score),
            "hvi_score": hvi,
            "zone_lst_c": lst,
            "zone_ndvi": ndvi,
            "environmental_benefits": {
                "co2_reduction_tons_yr": round(cat.co2_tons_per_yr_per_project * (park_m2 / 12_000), 1),
                "energy_savings_mwh_yr": round(cat.energy_savings_mwh_yr * (park_m2 / 12_000), 1),
                "stormwater_retention_kl_yr": round(cat.stormwater_k_liters_yr * (park_m2 / 12_000), 1),
                "community_benefit": "Public cool-refuge microclimate within 300m walking radius",
            },
            "explanation": (
                f"Available open land ({open_pct:.0f}%) paired with severe vegetation deficit (NDVI {ndvi:.2f}) "
                f"in {zone['name']} supports developing {park_m2:,} m² of multi-tier urban pocket parks and "
                f"permeable recharge gardens to generate a localized Park Cool Island effect."
            ),
            "evidence_citation": cat.evidence_citation,
            "maintenance_note": cat.maintenance_note,
        })

    # 6. Shade Infrastructure — essential in ultra-dense cores / transit hubs where open_pct <= 13% or high pop
    if (open_pct <= 13.0 or land_use in ("Dense Commercial", "Transit Corridor", "High-Density Residential")) and lst >= 43.0:
        cat = INTERVENTION_CATALOG["shade_infrastructure"]
        units = int(min(32, max(8, round(pop / 4_500))))
        cost_inr = round(units * cat.cost_per_unit_inr)
        cooling_est = round(min(1.6, 0.65 + 0.018 * (100 - open_pct) * 0.4 + 0.04 * max(0.0, uhi - 4.0)), 2)
        feasibility = int(min(93, 76 + (10 if land_use in ("Transit Corridor", "Dense Commercial") else 4)))
        priority_score = 0.35 * min(100, (lst - 35) * 6.3) + 0.40 * (hvi * 100) + 0.25 * feasibility
        pop_benefit = int(round(pop * min(0.60, 0.30 + units / 85.0)))
        recs.append({
            "recommendation_id": f"{zone['zone_id']}_shade_infra",
            "zone_id": zone["zone_id"],
            "zone_name": zone["name"],
            "lat": zone["lat"],
            "lon": zone["lon"],
            "land_use": land_use,
            "intervention_type": cat.type_id,
            "intervention_name": cat.name,
            "category": cat.category,
            "scale_units": units,
            "unit_label": cat.unit_label,
            "estimated_cost_inr": cost_inr,
            "cooling_potential_c": cooling_est,
            "cooling_range_c": [round(cooling_est * 0.75, 2), round(cooling_est * 1.25, 2)],
            "population_benefiting": pop_benefit,
            "feasibility_score": feasibility,
            "priority_score": round(priority_score, 1),
            "priority_level": _priority_from_score(priority_score),
            "hvi_score": hvi,
            "zone_lst_c": lst,
            "zone_ndvi": ndvi,
            "environmental_benefits": {
                "co2_reduction_tons_yr": round(cat.co2_tons_per_yr_per_project * (units / 15), 1),
                "energy_savings_mwh_yr": round(cat.energy_savings_mwh_yr * (units / 15), 1),
                "stormwater_retention_kl_yr": round(cat.stormwater_k_liters_yr * (units / 15), 1),
                "pedestrian_comfort": "Cuts Mean Radiant Temperature by 6–10°C at street/bus-stop level",
            },
            "explanation": (
                f"High pedestrian & resident exposure ({zone['population_density']:,} people/km²) with minimal "
                f"open space ({open_pct:.0f}%) restricts large parks in {zone['name']}. Deploying {units} tensile/solar "
                f"shade canopies along transit stops and markets provides immediate daytime radiant-heat protection."
            ),
            "evidence_citation": cat.evidence_citation,
            "maintenance_note": cat.maintenance_note,
        })

    return recs


def generate_city_recommendations(
    city_id: str,
    date_str: str = "2025-05",
    intervention_type: Optional[str] = None,
    priority_level: Optional[str] = None,
    zone_id: Optional[str] = None,
    sort_by: str = "priority_score",
) -> Dict[str, Any]:
    """Generate ranked, environmentally justified cooling recommendations for a city."""
    snapshot = build_city_geospatial_snapshot(city_id, date_str)
    all_recs: List[Dict[str, Any]] = []
    for z in snapshot["zones"]:
        all_recs.extend(_evaluate_zone_interventions(z))

    filtered = all_recs
    if intervention_type and intervention_type != "all":
        filtered = [r for r in filtered if r["intervention_type"] == intervention_type]
    if priority_level and priority_level != "all":
        filtered = [r for r in filtered if r["priority_level"].lower() == priority_level.lower()]
    if zone_id and zone_id != "all":
        filtered = [r for r in filtered if r["zone_id"] == zone_id]

    sort_map = {
        "priority_score": lambda x: x["priority_score"],
        "cooling_potential_c": lambda x: x["cooling_potential_c"],
        "estimated_cost_inr": lambda x: x["estimated_cost_inr"],
        "feasibility_score": lambda x: x["feasibility_score"],
        "cost_effectiveness": lambda x: (x["cooling_potential_c"] * x["population_benefiting"]) / max(1.0, x["estimated_cost_inr"]),
    }
    reverse = sort_by != "estimated_cost_inr"
    filtered.sort(key=sort_map.get(sort_by, sort_map["priority_score"]), reverse=reverse)

    # Category summary
    by_type: Dict[str, Dict[str, Any]] = {}
    for r in all_recs:
        t = r["intervention_type"]
        if t not in by_type:
            by_type[t] = {
                "intervention_type": t,
                "intervention_name": r["intervention_name"],
                "count": 0,
                "total_cost_inr": 0,
                "avg_cooling_c": 0.0,
                "avg_feasibility": 0.0,
            }
        by_type[t]["count"] += 1
        by_type[t]["total_cost_inr"] += r["estimated_cost_inr"]
        by_type[t]["avg_cooling_c"] += r["cooling_potential_c"]
        by_type[t]["avg_feasibility"] += r["feasibility_score"]

    category_summary = []
    for item in by_type.values():
        c = item["count"] or 1
        item["avg_cooling_c"] = round(item["avg_cooling_c"] / c, 2)
        item["avg_feasibility"] = round(item["avg_feasibility"] / c, 1)
        category_summary.append(item)

    return {
        "city": snapshot["city"],
        "date": snapshot["date"],
        "provenance": snapshot["provenance"],
        "total_recommendations": len(filtered),
        "critical_count": sum(1 for r in filtered if r["priority_level"] == "Critical"),
        "high_count": sum(1 for r in filtered if r["priority_level"] == "High"),
        "total_estimated_cost_inr": sum(r["estimated_cost_inr"] for r in filtered),
        "category_summary": category_summary,
        "recommendations": filtered,
        "methodology_note": (
            "Recommendations are computed deterministically from each zone's LST, UHI intensity, NDVI, NDBI, "
            "rooftop/road/open-land availability, population density, and Heat Vulnerability Index—not randomly generated."
        ),
    }
