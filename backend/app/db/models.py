"""SQLAlchemy ORM models for spatial heat intelligence, saved scenarios, and audit logs."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Float, Integer, String, Text

from backend.app.db.database import Base, DB_BACKEND

try:
    from geoalchemy2 import Geometry  # type: ignore
except Exception:
    Geometry = None


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class SavedScenario(Base):
    """Persists user-created Cooling Intervention Simulator scenarios for comparison."""

    __tablename__ = "saved_scenarios"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    city_id = Column(String(40), nullable=False, index=True)
    zone_ids_json = Column(Text, nullable=False, default="[]")
    trees_planted = Column(Integer, nullable=False, default=0)
    vegetation_increase_pct = Column(Float, nullable=False, default=0.0)
    green_roof_pct = Column(Float, nullable=False, default=0.0)
    reflective_roof_pct = Column(Float, nullable=False, default=0.0)
    cool_pavement_pct = Column(Float, nullable=False, default=0.0)
    estimated_cooling_c = Column(Float, nullable=False)
    estimated_cost_inr = Column(Float, nullable=False)
    population_benefiting = Column(Integer, nullable=False)
    hotspot_reduction = Column(Integer, nullable=False, default=0)
    summary_json = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False)


class OptimizationLog(Base):
    """Persists OR-Tools budget optimization runs for reports and history."""

    __tablename__ = "optimization_runs"

    id = Column(Integer, primary_key=True, index=True)
    city_id = Column(String(40), nullable=False, index=True)
    budget_inr = Column(Float, nullable=False)
    objective = Column(String(40), nullable=False)
    spent_inr = Column(Float, nullable=False)
    estimated_cooling_c = Column(Float, nullable=False)
    population_benefiting = Column(Integer, nullable=False)
    interventions_count = Column(Integer, nullable=False)
    result_json = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False)


class ZoneSpatialCache(Base):
    """Stores processed urban zone geometries (PostGIS Polygon in Postgres, GeoJSON text in SQLite)."""

    __tablename__ = "urban_zones"

    zone_id = Column(String(40), primary_key=True)
    city_id = Column(String(40), nullable=False, index=True)
    name = Column(String(140), nullable=False)
    land_use = Column(String(60), nullable=False)
    lat = Column(Float, nullable=False)
    lon = Column(Float, nullable=False)
    area_km2 = Column(Float, nullable=False)
    geojson_text = Column(Text, nullable=False)
    if DB_BACKEND == "postgresql+postgis" and Geometry is not None:
        geom = Column(Geometry(geometry_type="POLYGON", srid=4326), nullable=True)
    updated_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False)
