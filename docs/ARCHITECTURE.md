# ThermaSense AI – System Architecture

**Tagline:** Mapping Heat. Engineering Cooler Cities.

## 1. High-Level Architecture

ThermaSense AI is a modular, software-only geospatial intelligence and decision-support platform structured into four cleanly separated tiers:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Frontend (React + TypeScript + Vite)                 │
│  Tailwind CSS · Leaflet Interactive Maps · Plotly Charts · Lucide Icons │
│  10 Pages: Landing, Overview, Explorer, Prediction, Recommendations,    │
│  Budget Optimizer, Intervention Simulator, Vulnerability, Reports, Docs │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ REST JSON / PDF / CSV (HTTPS)
┌───────────────────────────────────▼─────────────────────────────────────┐
│                     Backend API (Python + FastAPI)                      │
│  Pydantic v2 Validation · Structured Logging · Response Caching         │
│  ├─ Geospatial Service      ├─ ML Prediction Service                    │
│  ├─ Recommendation Engine   ├─ OR-Tools Budget Optimizer (MILP/CBC)     │
│  ├─ Intervention Simulator  ├─ Vulnerability Index Engine               │
│  └─ PDF & CSV Report Builder                                            │
└──────────────┬─────────────────────────────────────────┬────────────────┘
               │                                         │
┌──────────────▼────────────────────┐     ┌──────────────▼────────────────┐
│   Geospatial & ML Pipelines       │     │     Data & Persistence        │
│  ├─ Google Earth Engine Client    │     │  ├─ PostgreSQL + PostGIS      │
│  │  (Landsat 8/9, Sentinel-2,     │     │  │  (GeoAlchemy2 geometries,  │
│  │   ERA5-Land, WorldPop, OSM)    │     │  │   zones, observations,     │
│  ├─ Rasterio / GeoPandas Grid     │     │  │   interventions, scenarios)│
│  ├─ Scikit-learn + XGBoost ML     │     │  ├─ SQLite Local Fallback     │
│  │  (Point + Q10/Q90 Quantiles)   │     │  └─ Disk Cache (data/cache)   │
│  └─ Transparent Demo Benchmark    │     └───────────────────────────────┘
└───────────────────────────────────┘
```

## 2. Module Responsibilities

- **`geospatial/`**: Satellite retrieval (Google Earth Engine when credentials are provided; explicitly labeled city-calibrated synthetic benchmark mode otherwise), Rasterio/GeoPandas spatial grid processing, LST/NDVI/NDBI derivation, hotspot detection ($Z$-score / UHI intensity), and Heat Vulnerability Index (HVI) computation.
- **`ml/`**: Feature engineering, missing-value imputation, spatiotemporal leak-free splitting, baseline Ridge Regression, XGBoost point + quantile regression models for uncertainty estimation, evaluation reporting (MAE, RMSE, $R^2$), and serialized inference.
- **`backend/`**: FastAPI REST service, SQLAlchemy/PostGIS models, Google OR-Tools MILP budget optimizer, deterministic cooling recommendation engine, empirical cooling intervention simulator, and ReportLab PDF / CSV export engine.
- **`frontend/`**: Premium dark-mode climate-tech SPA adhering strictly to the ThermaSense AI design system (`#080F14`, `#101C24`, `#14232D`, `#2DD4BF`, `#38BDF8`, Space Grotesk + Inter), featuring full interactive Leaflet maps, comparison sliders, Plotly visualizations, and real API integration.

## 3. Data Provenance & Scientific Integrity

- **Live Satellite Mode (`satellite_gee`)**: Uses Google Earth Engine (`LANDSAT/LC08/C02/T1_L2`, `LANDSAT/LC09/C02/T1_L2`, `COPERNICUS/S2_SR_HARMONIZED`, `ECMWF/ERA5_LAND/MONTHLY_AGGR`, `WorldPop/GP/100m/pop`).
- **Explicit Demo Mode (`synthetic_demo`)**: When GEE credentials are not configured, the platform uses a documented, reproducible synthetic benchmark calibrated to authentic Indian urban geography (Indore primary validation city + Bhopal, Delhi, Mumbai, Ahmedabad, Raipur, Jabalpur). Every API payload, UI header, map tooltip, chart, and exported report displays a clear provenance badge.
- **LST vs. Air Temperature**: Satellite thermal bands measure Land Surface Temperature (LST), typically $4^\circ\text{C}\text{–}12^\circ\text{C}$ higher than 2-meter ambient air temperature during daytime urban peaks. The UI and ML outputs explicitly separate LST from $T_{\text{air}}$.
