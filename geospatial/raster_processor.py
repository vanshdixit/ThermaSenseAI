"""
Geospatial Raster & Vector Processing Pipeline using GeoPandas, Shapely, and Rasterio.

- Constructs WGS84 (EPSG:4326) GeoJSON urban zone polygons around neighborhood centroids.
- Computes spatial hotspot Z-scores and UHI classifications.
- Generates interpolated 2D thermal grids and caches GeoTIFF rasters via Rasterio.
- Supports historical heatmap comparisons between two acquisition dates.
"""

from __future__ import annotations

import json
import logging
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

from geospatial.city_registry import CityConfig, get_city
from geospatial.gee_client import DataProvenance, satellite_client

logger = logging.getLogger(__name__)

CACHE_DIR = Path(__file__).resolve().parent.parent / "data" / "cache"
CACHE_DIR.mkdir(parents=True, exist_ok=True)


def _zone_polygon_coords(lat: float, lon: float, area_km2: float, seed_idx: int) -> List[List[float]]:
    """Build an authentic 6-sided urban ward-style polygon in WGS84 coordinates."""
    # Area of regular hexagon = (3*sqrt(3)/2) * R^2 -> R_km = sqrt(area / 2.598)
    r_km = math.sqrt(max(0.8, area_km2) / 2.598) * 1.05
    d_lat = r_km / 111.0
    d_lon = r_km / (111.32 * math.cos(math.radians(lat)))

    coords: List[List[float]] = []
    phase = (seed_idx % 6) * 0.14
    for k in range(6):
        angle = math.radians(60 * k + 15) + phase
        # Slight organic ward irregularity
        wobble = 0.90 + 0.18 * math.sin(seed_idx * 1.7 + k * 2.1)
        p_lon = round(lon + d_lon * math.cos(angle) * wobble, 6)
        p_lat = round(lat + d_lat * math.sin(angle) * wobble, 6)
        coords.append([p_lon, p_lat])
    coords.append(coords[0])
    return coords


def classify_hotspot(lst_c: float, uhi_c: float, z_score: float) -> Tuple[str, bool]:
    if z_score >= 0.85 or (uhi_c >= 8.2 and lst_c >= 46.5):
        return "Critical Hotspot", True
    if z_score >= 0.25 or (uhi_c >= 6.8 and lst_c >= 45.2):
        return "High Heat Hotspot", True
    if z_score >= -0.45 or uhi_c >= 3.5:
        return "Moderate Heat Zone", False
    return "Cool / Vegetated Buffer", False


def _write_geotiff_cache(
    city: CityConfig,
    date_str: str,
    grid: np.ndarray,
    bounds: Tuple[float, float, float, float],
) -> Optional[str]:
    """Write an EPSG:4326 GeoTIFF LST raster to data/cache/ using Rasterio if available."""
    tif_path = CACHE_DIR / f"{city.city_id}_{date_str}_lst.tif"
    if tif_path.exists():
        return str(tif_path)
    try:
        import rasterio  # type: ignore
        from rasterio.transform import from_bounds  # type: ignore

        min_lon, min_lat, max_lon, max_lat = bounds
        rows, cols = grid.shape
        transform = from_bounds(min_lon, min_lat, max_lon, max_lat, cols, rows)
        with rasterio.open(
            tif_path,
            "w",
            driver="GTiff",
            height=rows,
            width=cols,
            count=1,
            dtype="float32",
            crs="EPSG:4326",
            transform=transform,
            compress="lzw",
        ) as dst:
            dst.write(grid.astype(np.float32), 1)
        return str(tif_path)
    except Exception as exc:
        logger.debug("Rasterio GeoTIFF export skipped (%s).", exc)
        return None


def interpolate_heat_grid(
    zones: List[Dict[str, Any]],
    city: CityConfig,
    grid_size: int = 24,
) -> Tuple[List[Dict[str, float]], np.ndarray, Tuple[float, float, float, float]]:
    """
    Inverse-Distance Weighting (IDW) thermal interpolation across the city bounding box.
    Returns dense heatmap points for Leaflet visualization and a 2D NumPy raster array.
    """
    lats = np.array([z["lat"] for z in zones], dtype=float)
    lons = np.array([z["lon"] for z in zones], dtype=float)
    lsts = np.array([z["lst_c"] for z in zones], dtype=float)

    pad_lat = 0.025
    pad_lon = 0.025
    min_lat, max_lat = float(lats.min() - pad_lat), float(lats.max() + pad_lat)
    min_lon, max_lon = float(lons.min() - pad_lon), float(lons.max() + pad_lon)

    grid_lats = np.linspace(max_lat, min_lat, grid_size)
    grid_lons = np.linspace(min_lon, max_lon, grid_size)

    raster = np.zeros((grid_size, grid_size), dtype=np.float32)
    heat_points: List[Dict[str, float]] = []

    t_min = float(lsts.min()) - 1.0
    t_max = float(lsts.max()) + 1.0
    t_span = max(1.0, t_max - t_min)

    for i, glat in enumerate(grid_lats):
        for j, glon in enumerate(grid_lons):
            d2 = (lats - glat) ** 2 + (lons - glon) ** 2 + 1e-6
            weights = 1.0 / (d2 ** 1.35)
            val = float(np.sum(weights * lsts) / np.sum(weights))
            # Soft rural cool-off at far edges
            min_dist = float(np.sqrt(np.min(d2)))
            if min_dist > 0.032:
                edge_blend = min(0.45, (min_dist - 0.032) * 8.0)
                val = val * (1.0 - edge_blend) + city.rural_baseline_lst_c * edge_blend
            raster[i, j] = val
            if min_dist <= 0.048:
                intensity = float(np.clip((val - t_min) / t_span, 0.05, 1.0))
                heat_points.append({
                    "lat": round(float(glat), 5),
                    "lon": round(float(glon), 5),
                    "lst_c": round(val, 2),
                    "intensity": round(intensity, 3),
                })

    return heat_points, raster, (min_lon, min_lat, max_lon, max_lat)


def build_city_geospatial_snapshot(
    city_id: str,
    date_str: str = "2025-05",
    use_cache: bool = True,
) -> Dict[str, Any]:
    """
    Build a complete geospatial intelligence snapshot for a city and date:
    - Enriched zones with hotspot classification, UHI intensity, and Vulnerability Index
    - GeoJSON FeatureCollection built with Shapely / GeoPandas semantics
    - IDW interpolated heat points + cached GeoTIFF raster path
    - Summary KPIs and explicit data provenance metadata
    """
    from geospatial.vulnerability import enrich_with_vulnerability

    city = get_city(city_id)
    cache_file = CACHE_DIR / f"snapshot_{city.city_id}_{date_str}_{'gee' if satellite_client.is_live_gee else 'demo'}.json"
    if use_cache and cache_file.exists():
        try:
            return json.loads(cache_file.read_text(encoding="utf-8"))
        except Exception:
            pass

    raw_zones, provenance = satellite_client.fetch_zone_observations(city.city_id, date_str)
    lst_vals = np.array([z["lst_c"] for z in raw_zones], dtype=float)
    mean_lst = float(np.mean(lst_vals))
    std_lst = float(np.std(lst_vals)) or 1.0

    enriched_zones: List[Dict[str, Any]] = []
    for idx, z in enumerate(raw_zones):
        z_score = (z["lst_c"] - mean_lst) / std_lst
        h_label, is_hotspot = classify_hotspot(z["lst_c"], z["uhi_intensity_c"], z_score)
        item = dict(z)
        item["hotspot_z_score"] = round(float(z_score), 2)
        item["hotspot_category"] = h_label
        item["is_hotspot"] = is_hotspot
        item["polygon_coords"] = _zone_polygon_coords(z["lat"], z["lon"], z["area_km2"], idx + 1)
        enriched_zones.append(item)

    enriched_zones, vuln_meta = enrich_with_vulnerability(enriched_zones)

    # Validate geometry layer via GeoPandas when installed
    geopandas_validated = False
    try:
        import geopandas as gpd  # type: ignore
        from shapely.geometry import Polygon  # type: ignore

        geoms = [Polygon(z["polygon_coords"]) for z in enriched_zones]
        gdf = gpd.GeoDataFrame(
            [{"zone_id": z["zone_id"], "lst_c": z["lst_c"]} for z in enriched_zones],
            geometry=geoms,
            crs="EPSG:4326",
        )
        geopandas_validated = len(gdf) == len(enriched_zones) and bool(gdf.is_valid.all())
    except Exception as exc:
        logger.debug("GeoPandas validation note: %s", exc)

    features = []
    for z in enriched_zones:
        props = {k: v for k, v in z.items() if k != "polygon_coords"}
        features.append({
            "type": "Feature",
            "id": z["zone_id"],
            "properties": props,
            "geometry": {
                "type": "Polygon",
                "coordinates": [z["polygon_coords"]],
            },
        })

    heat_points, raster, bounds = interpolate_heat_grid(enriched_zones, city, grid_size=22)
    tif_path = _write_geotiff_cache(city, provenance.acquisition_date, raster, bounds)

    hotspots = [z for z in enriched_zones if z["is_hotspot"]]
    high_risk_zones = [z for z in enriched_zones if z["vulnerability_category"] in ("High", "Critical")]
    high_risk_pop = sum(z["population_est"] for z in high_risk_zones)
    total_pop_zones = sum(z["population_est"] for z in enriched_zones)

    snapshot: Dict[str, Any] = {
        "city": {
            "city_id": city.city_id,
            "name": city.name,
            "state": city.state,
            "country": city.country,
            "center_lat": city.center_lat,
            "center_lon": city.center_lon,
            "default_zoom": city.default_zoom,
            "climate_zone": city.climate_zone,
            "population_total": city.population_total,
            "is_primary_validated": city.is_primary_validated,
        },
        "date": provenance.acquisition_date,
        "provenance": {
            "mode": provenance.mode,
            "label": provenance.label,
            "is_demo": provenance.is_demo,
            "sources": provenance.sources,
            "disclaimer": provenance.disclaimer,
            "geopandas_validated": geopandas_validated,
            "raster_cache_geotiff": Path(tif_path).name if tif_path else None,
        },
        "summary": {
            "avg_lst_c": round(mean_lst, 2),
            "max_lst_c": round(float(np.max(lst_vals)), 2),
            "min_lst_c": round(float(np.min(lst_vals)), 2),
            "avg_air_temp_c": round(float(np.mean([z["air_temp_c"] for z in enriched_zones])), 2),
            "avg_uhi_intensity_c": round(float(np.mean([z["uhi_intensity_c"] for z in enriched_zones])), 2),
            "hotspot_count": len(hotspots),
            "total_zones": len(enriched_zones),
            "vegetation_coverage_pct": round(float(np.mean([z["vegetation_pct"] for z in enriched_zones])), 1),
            "built_up_coverage_pct": round(float(np.mean([z["built_up_pct"] for z in enriched_zones])), 1),
            "high_risk_population": high_risk_pop,
            "analyzed_population": total_pop_zones,
            "critical_vulnerability_zones": sum(1 for z in enriched_zones if z["vulnerability_category"] == "Critical"),
            "avg_hvi_score": round(float(np.mean([z["hvi_score"] for z in enriched_zones])), 3),
        },
        "vulnerability_methodology": vuln_meta,
        "zones": [{k: v for k, v in z.items() if k != "polygon_coords"} for z in enriched_zones],
        "geojson": {
            "type": "FeatureCollection",
            "features": features,
        },
        "heat_grid": heat_points,
        "bounds": {
            "min_lon": round(bounds[0], 5),
            "min_lat": round(bounds[1], 5),
            "max_lon": round(bounds[2], 5),
            "max_lat": round(bounds[3], 5),
        },
    }

    try:
        cache_file.write_text(json.dumps(snapshot), encoding="utf-8")
    except Exception as exc:
        logger.debug("Could not write snapshot cache: %s", exc)

    return snapshot


def compare_historical_snapshots(
    city_id: str,
    baseline_date: str = "2020-05",
    comparison_date: str = "2025-05",
) -> Dict[str, Any]:
    """Compare two dates for the same city to highlight UHI intensification & vegetation shifts."""
    snap_a = build_city_geospatial_snapshot(city_id, baseline_date)
    snap_b = build_city_geospatial_snapshot(city_id, comparison_date)

    by_id_a = {z["zone_id"]: z for z in snap_a["zones"]}
    zone_deltas = []
    for zb in snap_b["zones"]:
        za = by_id_a.get(zb["zone_id"], zb)
        delta_lst = round(zb["lst_c"] - za["lst_c"], 2)
        delta_ndvi = round(zb["ndvi"] - za["ndvi"], 3)
        delta_veg = round(zb["vegetation_pct"] - za["vegetation_pct"], 1)
        zone_deltas.append({
            "zone_id": zb["zone_id"],
            "name": zb["name"],
            "lat": zb["lat"],
            "lon": zb["lon"],
            "baseline_lst_c": za["lst_c"],
            "comparison_lst_c": zb["lst_c"],
            "delta_lst_c": delta_lst,
            "baseline_ndvi": za["ndvi"],
            "comparison_ndvi": zb["ndvi"],
            "delta_ndvi": delta_ndvi,
            "delta_vegetation_pct": delta_veg,
            "newly_hotspot": (not za["is_hotspot"]) and zb["is_hotspot"],
        })

    zone_deltas.sort(key=lambda x: x["delta_lst_c"], reverse=True)
    return {
        "city_id": city_id,
        "baseline_date": snap_a["date"],
        "comparison_date": snap_b["date"],
        "provenance": snap_b["provenance"],
        "summary_delta": {
            "avg_lst_delta_c": round(snap_b["summary"]["avg_lst_c"] - snap_a["summary"]["avg_lst_c"], 2),
            "max_lst_delta_c": round(snap_b["summary"]["max_lst_c"] - snap_a["summary"]["max_lst_c"], 2),
            "hotspot_count_delta": snap_b["summary"]["hotspot_count"] - snap_a["summary"]["hotspot_count"],
            "vegetation_delta_pct": round(
                snap_b["summary"]["vegetation_coverage_pct"] - snap_a["summary"]["vegetation_coverage_pct"], 1
            ),
        },
        "baseline_summary": snap_a["summary"],
        "comparison_summary": snap_b["summary"],
        "zone_deltas": zone_deltas,
    }
