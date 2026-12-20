"""FastAPI REST API routes for ThermaSense AI."""

from __future__ import annotations

import json
import logging
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from backend.app.db.database import DB_BACKEND, get_db
from backend.app.db.models import OptimizationLog, SavedScenario, ZoneSpatialCache
from backend.app.schemas.api_models import OptimizationRequest, ReportRequest, SaveScenarioRequest, SimulationRequest
from backend.app.services.optimizer import optimize_cooling_budget
from backend.app.services.recommendations import generate_city_recommendations
from backend.app.services.reports import assemble_report_payload, generate_csv_bytes, generate_pdf_bytes
from backend.app.services.simulator import run_cooling_simulation
from geospatial.city_registry import get_city, list_cities
from geospatial.gee_client import satellite_client
from geospatial.raster_processor import build_city_geospatial_snapshot, compare_historical_snapshots
from ml.predictor import prediction_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1", tags=["ThermaSense AI"])


def _validate_city(city_id: str) -> str:
    try:
        return get_city(city_id).city_id
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/health", summary="System Health & Operating Mode")
def health_check():
    prov = satellite_client.get_provenance("2025-05")
    return {
        "status": "healthy",
        "service": "ThermaSense AI API",
        "database_backend": DB_BACKEND,
        "data_mode": prov.mode,
        "data_mode_label": prov.label,
        "is_demo_mode": prov.is_demo,
        "cities_supported": len(list_cities()),
        "primary_validated_city": "indore",
    }


@router.get("/cities", summary="Search & List Supported Cities")
def search_cities(q: Optional[str] = Query(default=None, description="Optional city or state search query")):
    cities = list_cities()
    if q:
        q_low = q.strip().lower()
        cities = [
            c for c in cities
            if q_low in c.name.lower() or q_low in c.state.lower() or q_low in c.city_id.lower()
        ]
    return {
        "count": len(cities),
        "cities": [
            {
                "city_id": c.city_id,
                "name": c.name,
                "state": c.state,
                "country": c.country,
                "center_lat": c.center_lat,
                "center_lon": c.center_lon,
                "default_zoom": c.default_zoom,
                "climate_zone": c.climate_zone,
                "population_total": c.population_total,
                "zone_count": len(c.zones),
                "is_primary_validated": c.is_primary_validated,
            }
            for c in cities
        ],
    }


@router.get("/heatmap/{city_id}", summary="Retrieve Urban Heat Intelligence Map & Zone Analytics")
def get_city_heatmap(
    city_id: str,
    date: str = Query(default="2025-05", pattern=r"^\d{4}-\d{2}$", description="Analysis month (YYYY-MM)"),
    db: Session = Depends(get_db),
):
    cid = _validate_city(city_id)
    snapshot = build_city_geospatial_snapshot(cid, date_str=date)

    # Synchronize processed urban zones into DB table (lightweight upsert for auditability)
    try:
        existing_ids = {
            r[0] for r in db.query(ZoneSpatialCache.zone_id).filter(ZoneSpatialCache.city_id == cid).all()
        }
        if len(existing_ids) < len(snapshot["zones"]):
            feat_by_id = {f["id"]: f for f in snapshot["geojson"]["features"]}
            for z in snapshot["zones"]:
                if z["zone_id"] not in existing_ids:
                    db.add(
                        ZoneSpatialCache(
                            zone_id=z["zone_id"],
                            city_id=cid,
                            name=z["name"],
                            land_use=z["land_use"],
                            lat=z["lat"],
                            lon=z["lon"],
                            area_km2=z["area_km2"],
                            geojson_text=json.dumps(feat_by_id[z["zone_id"]]["geometry"]),
                        )
                    )
            db.commit()
    except Exception as exc:
        logger.debug("Zone spatial cache sync skipped: %s", exc)
        db.rollback()

    return snapshot


@router.get("/heatmap/{city_id}/compare", summary="Historical Heatmap Comparison Between Two Dates")
def compare_city_heatmaps(
    city_id: str,
    baseline_date: str = Query(default="2020-05", pattern=r"^\d{4}-\d{2}$"),
    comparison_date: str = Query(default="2025-05", pattern=r"^\d{4}-\d{2}$"),
):
    cid = _validate_city(city_id)
    return compare_historical_snapshots(cid, baseline_date=baseline_date, comparison_date=comparison_date)


@router.get("/historical/{city_id}", summary="Historical Monthly Temperature & Vegetation Series")
def get_historical_trends(
    city_id: str,
    start_year: int = Query(default=2019, ge=2019, le=2025),
    end_year: int = Query(default=2025, ge=2019, le=2025),
):
    cid = _validate_city(city_id)
    if start_year > end_year:
        raise HTTPException(status_code=400, detail="start_year must be <= end_year")
    series, prov = satellite_client.fetch_historical_series(cid, start_year=start_year, end_year=end_year)
    return {
        "city_id": cid,
        "provenance": {
            "mode": prov.mode,
            "label": prov.label,
            "is_demo": prov.is_demo,
            "disclaimer": prov.disclaimer,
        },
        "series": series,
    }


@router.get("/hotspots/{city_id}", summary="Detailed Urban Heat Hotspot Analysis")
def get_city_hotspots(
    city_id: str,
    date: str = Query(default="2025-05", pattern=r"^\d{4}-\d{2}$"),
):
    cid = _validate_city(city_id)
    snapshot = build_city_geospatial_snapshot(cid, date_str=date)
    hotspots = sorted([z for z in snapshot["zones"] if z["is_hotspot"]], key=lambda x: x["lst_c"], reverse=True)
    return {
        "city": snapshot["city"],
        "date": snapshot["date"],
        "provenance": snapshot["provenance"],
        "hotspot_count": len(hotspots),
        "total_zones": len(snapshot["zones"]),
        "hotspots": hotspots,
    }


@router.get("/predictions/{city_id}", summary="AI-Powered Heat Prediction & Future Hotspots")
def get_heat_predictions(
    city_id: str,
    horizon_months: int = Query(default=24, ge=6, le=36),
    target_year: int = Query(default=2027, ge=2026, le=2030),
    target_month: int = Query(default=5, ge=1, le=12),
):
    cid = _validate_city(city_id)
    return prediction_service.predict_city_heat(
        city_id=cid,
        horizon_months=horizon_months,
        target_year=target_year,
        target_month=target_month,
    )


@router.get("/recommendations/{city_id}", summary="Intelligent Cooling Recommendations")
def get_recommendations(
    city_id: str,
    date: str = Query(default="2025-05", pattern=r"^\d{4}-\d{2}$"),
    intervention_type: Optional[str] = Query(default=None),
    priority_level: Optional[str] = Query(default=None),
    zone_id: Optional[str] = Query(default=None),
    sort_by: str = Query(default="priority_score"),
):
    cid = _validate_city(city_id)
    return generate_city_recommendations(
        city_id=cid,
        date_str=date,
        intervention_type=intervention_type,
        priority_level=priority_level,
        zone_id=zone_id,
        sort_by=sort_by,
    )


@router.post("/optimize", summary="Budget-Based Cooling Optimization (Google OR-Tools)")
def run_budget_optimization(req: OptimizationRequest, db: Session = Depends(get_db)):
    cid = _validate_city(req.city_id)
    result = optimize_cooling_budget(
        city_id=cid,
        budget_inr=req.budget_inr,
        objective=req.objective,
        target_zone_ids=req.target_zone_ids,
        min_feasibility=req.min_feasibility,
        date_str=req.date,
    )
    try:
        p = result["portfolio"]
        db.add(
            OptimizationLog(
                city_id=cid,
                budget_inr=req.budget_inr,
                objective=req.objective,
                spent_inr=p["spent_inr"],
                estimated_cooling_c=p["estimated_target_zone_cooling_c"],
                population_benefiting=p["population_benefiting"],
                interventions_count=p["interventions_count"],
                result_json=json.dumps({
                    "request": result["request"],
                    "spent_inr": p["spent_inr"],
                    "interventions_count": p["interventions_count"],
                }),
            )
        )
        db.commit()
    except Exception as exc:
        logger.debug("Optimization log save skipped: %s", exc)
        db.rollback()
    return result


@router.post("/simulate", summary="Run Cooling Intervention Scenario Simulation")
def run_simulation(req: SimulationRequest):
    cid = _validate_city(req.city_id)
    return run_cooling_simulation(
        city_id=cid,
        trees_planted=req.trees_planted,
        vegetation_increase_pct=req.vegetation_increase_pct,
        green_roof_pct=req.green_roof_pct,
        reflective_roof_pct=req.reflective_roof_pct,
        cool_pavement_pct=req.cool_pavement_pct,
        target_zone_ids=req.target_zone_ids,
        date_str=req.date,
    )


@router.post("/simulate/scenarios", summary="Save a Cooling Simulation Scenario")
def save_simulation_scenario(req: SaveScenarioRequest, db: Session = Depends(get_db)):
    cid = _validate_city(req.city_id)
    sim = run_cooling_simulation(
        city_id=cid,
        trees_planted=req.trees_planted,
        vegetation_increase_pct=req.vegetation_increase_pct,
        green_roof_pct=req.green_roof_pct,
        reflective_roof_pct=req.reflective_roof_pct,
        cool_pavement_pct=req.cool_pavement_pct,
        target_zone_ids=req.target_zone_ids,
        date_str=req.date,
    )
    s = sim["summary"]
    record = SavedScenario(
        name=req.name.strip(),
        city_id=cid,
        zone_ids_json=json.dumps(req.target_zone_ids or []),
        trees_planted=req.trees_planted,
        vegetation_increase_pct=req.vegetation_increase_pct,
        green_roof_pct=req.green_roof_pct,
        reflective_roof_pct=req.reflective_roof_pct,
        cool_pavement_pct=req.cool_pavement_pct,
        estimated_cooling_c=s["estimated_lst_reduction_c"],
        estimated_cost_inr=s["estimated_total_cost_inr"],
        population_benefiting=s["population_benefiting"],
        hotspot_reduction=s["hotspot_reduction_count"],
        summary_json=json.dumps(s),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return {
        "id": record.id,
        "name": record.name,
        "city_id": record.city_id,
        "trees_planted": record.trees_planted,
        "vegetation_increase_pct": record.vegetation_increase_pct,
        "green_roof_pct": record.green_roof_pct,
        "reflective_roof_pct": record.reflective_roof_pct,
        "cool_pavement_pct": record.cool_pavement_pct,
        "estimated_cooling_c": record.estimated_cooling_c,
        "estimated_cost_inr": record.estimated_cost_inr,
        "population_benefiting": record.population_benefiting,
        "hotspot_reduction": record.hotspot_reduction,
        "created_at": record.created_at.isoformat(),
    }


@router.get("/simulate/scenarios", summary="List Saved Simulation Scenarios")
def list_simulation_scenarios(
    city_id: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(SavedScenario)
    if city_id:
        q = q.filter(SavedScenario.city_id == _validate_city(city_id))
    rows = q.order_by(SavedScenario.created_at.desc()).limit(30).all()
    return {
        "scenarios": [
            {
                "id": r.id,
                "name": r.name,
                "city_id": r.city_id,
                "trees_planted": r.trees_planted,
                "vegetation_increase_pct": r.vegetation_increase_pct,
                "green_roof_pct": r.green_roof_pct,
                "reflective_roof_pct": r.reflective_roof_pct,
                "cool_pavement_pct": r.cool_pavement_pct,
                "estimated_cooling_c": r.estimated_cooling_c,
                "estimated_cost_inr": r.estimated_cost_inr,
                "population_benefiting": r.population_benefiting,
                "hotspot_reduction": r.hotspot_reduction,
                "summary": json.loads(r.summary_json),
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ]
    }


@router.delete("/simulate/scenarios/{scenario_id}", summary="Delete a Saved Simulation Scenario")
def delete_simulation_scenario(scenario_id: int, db: Session = Depends(get_db)):
    row = db.query(SavedScenario).filter(SavedScenario.id == scenario_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Scenario not found")
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": scenario_id}


@router.get("/vulnerability/{city_id}", summary="Urban Heat Vulnerability Index (HVI) Analysis")
def get_vulnerability_analysis(
    city_id: str,
    date: str = Query(default="2025-05", pattern=r"^\d{4}-\d{2}$"),
):
    cid = _validate_city(city_id)
    snapshot = build_city_geospatial_snapshot(cid, date_str=date)
    zones_ranked = sorted(snapshot["zones"], key=lambda z: z["hvi_score"], reverse=True)

    tier_counts = {"Critical": 0, "High": 0, "Moderate": 0, "Low": 0}
    tier_pop = {"Critical": 0, "High": 0, "Moderate": 0, "Low": 0}
    for z in zones_ranked:
        cat = z["vulnerability_category"]
        tier_counts[cat] = tier_counts.get(cat, 0) + 1
        tier_pop[cat] = tier_pop.get(cat, 0) + z["population_est"]

    return {
        "city": snapshot["city"],
        "date": snapshot["date"],
        "provenance": snapshot["provenance"],
        "summary": snapshot["summary"],
        "tier_distribution": [
            {"tier": t, "zone_count": tier_counts[t], "population_exposed": tier_pop[t]}
            for t in ("Critical", "High", "Moderate", "Low")
        ],
        "priority_zones": [z for z in zones_ranked if z["vulnerability_category"] in ("Critical", "High")],
        "zones_ranked": zones_ranked,
        "geojson": snapshot["geojson"],
        "methodology": snapshot["vulnerability_methodology"],
    }


@router.post("/reports/preview", summary="Preview Structured Analytics Report")
def preview_report(req: ReportRequest):
    cid = _validate_city(req.city_id)
    return assemble_report_payload(
        city_id=cid,
        date_str=req.date,
        budget_inr=req.budget_inr,
        objective=req.objective,
        include_simulation=req.include_simulation,
        trees_planted=req.trees_planted,
        vegetation_increase_pct=req.vegetation_increase_pct,
        green_roof_pct=req.green_roof_pct,
        reflective_roof_pct=req.reflective_roof_pct,
        cool_pavement_pct=req.cool_pavement_pct,
    )


@router.post("/reports/export/pdf", summary="Export Downloadable PDF Report")
def export_report_pdf(req: ReportRequest):
    cid = _validate_city(req.city_id)
    payload = assemble_report_payload(
        city_id=cid,
        date_str=req.date,
        budget_inr=req.budget_inr,
        objective=req.objective,
        include_simulation=req.include_simulation,
        trees_planted=req.trees_planted,
        vegetation_increase_pct=req.vegetation_increase_pct,
        green_roof_pct=req.green_roof_pct,
        reflective_roof_pct=req.reflective_roof_pct,
        cool_pavement_pct=req.cool_pavement_pct,
    )
    pdf_bytes = generate_pdf_bytes(payload)
    filename = f"ThermaSenseAI_{cid}_{req.date}_Report.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/reports/export/csv", summary="Export Downloadable CSV Report")
def export_report_csv(req: ReportRequest):
    cid = _validate_city(req.city_id)
    payload = assemble_report_payload(
        city_id=cid,
        date_str=req.date,
        budget_inr=req.budget_inr,
        objective=req.objective,
        include_simulation=req.include_simulation,
        trees_planted=req.trees_planted,
        vegetation_increase_pct=req.vegetation_increase_pct,
        green_roof_pct=req.green_roof_pct,
        reflective_roof_pct=req.reflective_roof_pct,
        cool_pavement_pct=req.cool_pavement_pct,
    )
    csv_bytes = generate_csv_bytes(payload)
    filename = f"ThermaSenseAI_{cid}_{req.date}_Data.csv"
    return Response(
        content=csv_bytes,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/methodology", summary="Platform Methodology, Datasets, ML Metrics & Limitations")
def get_methodology():
    ml_meta = prediction_service.get_model_metadata()
    prov = satellite_client.get_provenance("2025-05")
    return {
        "platform": "ThermaSense AI",
        "tagline": "Mapping Heat. Engineering Cooler Cities.",
        "current_data_mode": {
            "mode": prov.mode,
            "label": prov.label,
            "is_demo": prov.is_demo,
            "disclaimer": prov.disclaimer,
        },
        "satellite_processing": {
            "landsat_lst_formula": "LST (°C) = (ST_B10 × 0.00341802 + 149.0) − 273.15 after QA_PIXEL cloud/shadow masking",
            "sentinel_ndvi_formula": "NDVI = (B8 − B4) / (B8 + B4) at 10m spatial resolution",
            "sentinel_ndbi_formula": "NDBI = (B11 − B8) / (B11 + B8) at 20m spatial resolution",
            "uhi_formula": "UHI Intensity = Zone LST − City Rural Reference Baseline LST",
            "surface_vs_air_distinction": (
                "Thermal satellites measure Land Surface Temperature (skin temperature of roofs, roads, and canopy), "
                "which is typically 4°C–12°C warmer than 2-meter ambient air temperature during midday peaks."
            ),
        },
        "ml_pipeline": {
            "primary_model": ml_meta["primary_model"],
            "baseline_model": ml_meta["baseline_model"],
            "uncertainty_method": ml_meta["uncertainty_method"],
            "splits": ml_meta["splits"],
            "metrics": ml_meta["metrics"],
            "feature_importances": ml_meta["feature_importances"],
            "limitations": ml_meta["limitations"],
        },
        "optimization_engine": {
            "solver": "Google OR-Tools CBC Mixed-Integer Linear Programming (MILP)",
            "decision_variables": "Binary selection variables x_i ∈ {0, 1} across environmentally valid zone-level cooling projects",
            "constraints": [
                "Total INR expenditure ≤ user-specified budget",
                "Maximum 3 complementary interventions per urban zone",
                "Mutual exclusivity between reflective cool roofs and green roofs within the same phase per zone",
                "Open-land cap for tree plantation + pocket parks in high-density zones (<12% open land)",
                "Minimum implementation feasibility score threshold",
            ],
            "objectives": ["balanced", "max_cooling", "max_population", "max_equity"],
        },
        "datasets": [
            {"name": "USGS Landsat 8 & 9 Collection 2 Level 2", "role": "30m Thermal Infrared Land Surface Temperature (ST_B10)", "access": "Google Earth Engine / USGS EarthExplorer"},
            {"name": "ESA Copernicus Sentinel-2 SR Harmonized", "role": "10m–20m Vegetation (NDVI) & Built-up (NDBI) indices", "access": "Google Earth Engine / Copernicus Data Space"},
            {"name": "ECMWF ERA5-Land Monthly Aggregated", "role": "2m air temperature, humidity, solar radiation & wind speed", "access": "Copernicus Climate Data Store / GEE"},
            {"name": "WorldPop 100m Unconstrained", "role": "High-resolution urban population density estimates", "access": "WorldPop Open Data / GEE"},
            {"name": "OpenStreetMap (OSM)", "role": "Urban road network, land-use classes & built infrastructure", "access": "OpenStreetMap / Overpass API"},
        ],
        "references": [
            "Akbari, H., Menon, S., & Rosenfeld, A. (2009). Global cooling: increasing world-wide urban albedos to offset CO2. Climatic Change.",
            "Bowler, D. E., Buyung-Ali, L., Knight, T. M., & Pullin, A. S. (2010). Urban greening to cool towns and cities: A systematic review. Landscape and Urban Planning.",
            "Santamouris, M. (2014). Cooling the cities – A review of reflective and green roof mitigation technologies. Solar Energy.",
            "Ziter, C. D., Pedersen, E. J., Kucharik, C. J., & Turner, M. G. (2019). Scale-dependent interactions between tree canopy cover and impervious surfaces reduce daytime urban heat. PNAS.",
            "Ahmedabad Municipal Corporation & NRDC (2019). Ahmedabad Heat Action Plan & Cool Roofs Program.",
        ],
    }
