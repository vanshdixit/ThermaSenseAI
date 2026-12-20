# ThermaSense AI — Urban Heat Intelligence & Cooling Optimization Platform

> **Mapping Heat. Engineering Cooler Cities.**

**ThermaSense AI** is a software-only, AI-powered urban climate intelligence platform that maps urban heat islands from satellite imagery, forecasts future thermal hotspots with uncertainty quantification, recommends environmentally grounded cooling interventions, and optimizes municipal cooling budgets in INR using **Google OR-Tools**.

---

## Key Capabilities

1. **Urban Heat Intelligence Mapping** — Interactive Leaflet heatmaps (Dark, OSM Street, Esri Satellite) with Heat Intensity (LST), Vegetation (NDVI), Population Density, and Vulnerability (HVI) layers, historical date filters, and multi-year comparison deltas.
2. **AI-Powered Heat Prediction** — Leak-free **XGBoost Regressor** + **Quantile XGBoost (Q10/Q90)** uncertainty bounds benchmarked against a Ridge baseline across both temporal (2024–2025) and spatial (20% unseen zones) holdouts. Explicitly separates Land Surface Temperature (LST) from 2m ambient air temperature.
3. **Intelligent Cooling Recommendations** — Deterministic, physically grounded interventions across 6 categories (*Tree Plantation, Green Roofs, Reflective/Cool Roofs, Cool Pavements, Urban Green Spaces, Shade Infrastructure*) tailored to each zone's LST, NDVI, NDBI, roof/road/open-land footprint, and vulnerability.
4. **Budget-Based Cooling Optimizer (Primary Differentiator)** — Enter any municipal budget in INR and solve a Mixed-Integer Linear Program (**Google OR-Tools CBC**) under *Balanced*, *Max Cooling*, *Max Equity*, or *Max Population* objectives, with alternative strategy comparisons and 50%–200% budget sensitivity curves.
5. **Cooling Intervention Simulator** — Interactive sliders for trees, vegetation, green roofs, cool roofs, and cool pavements with a live **Before-and-After Map Comparison Slider**, $\pm 25\%$ uncertainty bounds, empirical assumptions, and database-persisted scenario comparison.
6. **Urban Heat Vulnerability Analysis** — Normalized 5-factor Heat Vulnerability Index (HVI) classifying wards into *Low, Moderate, High,* and *Critical* risk tiers with explicit missing-data disclosures.
7. **Downloadable PDF & CSV Reports** — Executive ReportLab PDF briefings and structured CSV exports combining city heat telemetry, hotspots, vulnerability rankings, OR-Tools optimization allocations, and simulation estimates.

**Supported Launch Cities (Global-Ready Architecture):**
**Indore** *(Primary Validated City — 24 neighborhoods)*, Bhopal, Delhi, Mumbai, Ahmedabad, Raipur, and Jabalpur.

---

## Repository Structure

```text
ThermaSenseAI/
├── frontend/                 # React 18 + TypeScript + Tailwind CSS + Leaflet + Plotly
├── backend/                  # FastAPI REST API, SQLAlchemy/PostGIS models, OR-Tools, Simulator, Reports
├── geospatial/               # Google Earth Engine client, GeoPandas/Rasterio grid processor, HVI engine
├── ml/                       # Dataset builder, scikit-learn preprocessing, XGBoost training & inference
├── data/                     # Training datasets, cached GeoTIFF rasters, local SQLite fallback DB
├── models/                   # Serialized XGBoost point/quantile & Ridge models + model_metadata.json
├── scripts/                  # init_db.sql (PostGIS), prepare_datasets.py, train_models.py
├── tests/                    # Pytest automated suite for backend, ML, geospatial, OR-Tools & PDF/CSV
├── docs/                     # ARCHITECTURE.md, METHODOLOGY.md
├── Dockerfile                # Production FastAPI container
├── docker-compose.yml        # PostgreSQL/PostGIS + Backend + Frontend local stack
└── render.yaml               # Render backend deployment blueprint
```

---

## Quick Start (Local Development)

### 1. Backend & ML Setup

```powershell
# Create & activate Python virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# Install Python dependencies
pip install -r requirements.txt

# (Optional) Re-generate datasets and train ML models
python scripts/prepare_datasets.py
python scripts/train_models.py

# Start FastAPI server (Swagger UI at http://127.0.0.1:8000/docs)
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Frontend Setup

```powershell
cd frontend
npm install
npm run dev
```

Open **http://127.0.0.1:5173** in your browser.

### 3. Run Automated Tests

```powershell
python -m pytest -v
```

---

## Demo Mode vs. Live Google Earth Engine (GEE) Mode

By default (`THERMASENSE_DATA_MODE=auto`), when Google Earth Engine credentials are not present, ThermaSense AI runs in an **explicitly labeled Demo Mode (`synthetic_demo`)** powered by reproducible, city-calibrated synthetic benchmarks so the entire application works out-of-the-box without misleading anyone into treating synthetic values as live satellite observations.

### Enabling Live Satellite Ingestion (Google Earth Engine)
1. Create a Google Cloud Project and register it for free non-commercial access at [earthengine.google.com](https://earthengine.google.com/).
2. Enable the **Google Earth Engine API** and create a Service Account with Earth Engine Resource Viewer permissions; download its JSON key file locally (keep it outside Git).
3. Copy `.env.example` to `.env` and populate:
   ```env
   THERMASENSE_DATA_MODE=gee
   GEE_PROJECT_ID=your-gcp-project-id
   GEE_SERVICE_ACCOUNT=your-sa@your-project.iam.gserviceaccount.com
   GEE_PRIVATE_KEY_PATH=C:/path/to/gee-service-account-key.json
   ```
4. Restart the FastAPI backend.

---

## Deployment

- **Frontend (Vercel):** Connect the repository, set Root Directory to `frontend`, Build Command to `npm run build`, Output Directory to `dist`, and environment variable `VITE_API_BASE_URL=https://<your-render-backend>.onrender.com/api/v1`. SPA routing is configured in [frontend/vercel.json](frontend/vercel.json).
- **Backend + PostGIS (Render):** Use the included [render.yaml](render.yaml) Blueprint or deploy the root [Dockerfile](Dockerfile) with a managed PostgreSQL + PostGIS database (`DATABASE_URL`).
- **Docker Compose (Full Stack with PostGIS):**
  ```bash
  docker compose up --build
  ```

---

## Documentation
- [System Architecture](docs/ARCHITECTURE.md)
- [Academic Methodology, ML Metrics & Limitations](docs/METHODOLOGY.md)
- Interactive Swagger API Docs: `http://127.0.0.1:8000/docs`
