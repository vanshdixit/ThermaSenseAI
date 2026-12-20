-- ============================================================
-- ThermaSense AI – PostgreSQL + PostGIS Initialization Script
-- ============================================================

CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS urban_zones (
    zone_id VARCHAR(40) PRIMARY KEY,
    city_id VARCHAR(40) NOT NULL,
    name VARCHAR(140) NOT NULL,
    land_use VARCHAR(60) NOT NULL,
    lat DOUBLE PRECISION NOT NULL,
    lon DOUBLE PRECISION NOT NULL,
    area_km2 DOUBLE PRECISION NOT NULL,
    geojson_text TEXT NOT NULL,
    geom GEOMETRY(POLYGON, 4326),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_urban_zones_city ON urban_zones (city_id);
CREATE INDEX IF NOT EXISTS idx_urban_zones_geom ON urban_zones USING GIST (geom);

CREATE TABLE IF NOT EXISTS saved_scenarios (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    city_id VARCHAR(40) NOT NULL,
    zone_ids_json TEXT NOT NULL DEFAULT '[]',
    trees_planted INTEGER NOT NULL DEFAULT 0,
    vegetation_increase_pct DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    green_roof_pct DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    reflective_roof_pct DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    cool_pavement_pct DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    estimated_cooling_c DOUBLE PRECISION NOT NULL,
    estimated_cost_inr DOUBLE PRECISION NOT NULL,
    population_benefiting INTEGER NOT NULL,
    hotspot_reduction INTEGER NOT NULL DEFAULT 0,
    summary_json TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_saved_scenarios_city ON saved_scenarios (city_id);

CREATE TABLE IF NOT EXISTS optimization_runs (
    id SERIAL PRIMARY KEY,
    city_id VARCHAR(40) NOT NULL,
    budget_inr DOUBLE PRECISION NOT NULL,
    objective VARCHAR(40) NOT NULL,
    spent_inr DOUBLE PRECISION NOT NULL,
    estimated_cooling_c DOUBLE PRECISION NOT NULL,
    population_benefiting INTEGER NOT NULL,
    interventions_count INTEGER NOT NULL,
    result_json TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_optimization_runs_city ON optimization_runs (city_id);
