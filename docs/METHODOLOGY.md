# ThermaSense AI – Academic Methodology, Validation & Limitations

## 1. Problem Formulation

Rapid urbanization across Indian cities has replaced vegetated land with low-albedo impervious surfaces (asphalt, concrete, tin/metal industrial roofs), generating pronounced **Urban Heat Islands (UHIs)** where daytime Land Surface Temperature (LST) exceeds surrounding rural baselines by $5^\circ\text{C}\text{–}10^\circ\text{C}$. Municipal climate action plans often lack fine-grained geospatial prioritization and mathematical optimization to allocate limited INR budgets across competing cooling interventions.

**ThermaSense AI** addresses this gap as a purely software-based geospatial intelligence and decision-support system combining:
1. Remote-sensing thermal & biophysical indexing (Landsat 8/9 + Sentinel-2 + ERA5-Land + WorldPop)
2. Leak-free spatiotemporal Machine Learning (XGBoost point & quantile regression)
3. Deterministic environmental cooling recommendation rules
4. Exact Mixed-Integer Linear Programming (Google OR-Tools CBC) for budget-constrained cooling optimization
5. Transparent empirical scenario simulation with explicit uncertainty bounds

---

## 2. Satellite & Geospatial Processing Pipeline

### 2.1 Thermal & Spectral Indices
- **Land Surface Temperature (Landsat 8/9 Collection 2 Level 2 `ST_B10`)**:
  $$\text{LST}(^\circ\text{C}) = (\text{ST\_B10} \times 0.00341802 + 149.0) - 273.15$$
  Cloud and cloud-shadow pixels are masked using bit flags 3 and 4 of `QA_PIXEL`.
- **Normalized Difference Vegetation Index (Sentinel-2 SR, 10m)**:
  $$\text{NDVI} = \frac{B_8 - B_4}{B_8 + B_4}$$
- **Normalized Difference Built-up Index (Sentinel-2 SR, 20m)**:
  $$\text{NDBI} = \frac{B_{11} - B_8}{B_{11} + B_8}$$
- **Urban Heat Island Intensity**:
  $$\text{UHI}_i = \text{LST}_i - \text{LST}_{\text{rural\_baseline}}$$
- **Hotspot Identification**: Within-city standardized thermal $Z$-score $Z_i = (\text{LST}_i - \mu_{\text{city}}) / \sigma_{\text{city}}$ combined with absolute UHI thresholds classifies zones into *Critical Hotspot*, *High Heat Hotspot*, *Moderate Heat Zone*, and *Cool / Vegetated Buffer*.
- **Spatial Grids & Caching**: Ward polygons are validated in `EPSG:4326` via `GeoPandas`/`Shapely`, interpolated via Inverse-Distance Weighting (IDW), and cached as LZW-compressed `GeoTIFF` rasters via `Rasterio` in `data/cache/`.

### 2.2 Land Surface Temperature (LST) vs. 2m Air Temperature
Satellite thermal infrared sensors measure **surface skin temperature (LST)** of rooftops, pavements, and tree canopies—not shaded ambient air temperature measured 2 meters above ground ($T_{\text{air}}$). During midday Indian summer peaks, urban LST typically exceeds $T_{\text{air}}$ by $4^\circ\text{C}\text{–}10^\circ\text{C}$. ThermaSense AI explicitly models, labels, and charts LST and $T_{\text{air}}$ separately across all views.

---

## 3. Machine Learning Methodology (`ml/`)

### 3.1 Dataset & Leak-Free Spatiotemporal Evaluation
The training dataset spans **8,496 monthly zone observations across 118 urban zones in 7 Indian cities (2020–2025)** (with 2019 retained strictly to construct lagged historical features `lst_lag_1m`, `lst_lag_12m`, and `ndvi_lag_12m`). Sparse missingness (~1.5%) is handled inside a `scikit-learn` `ColumnTransformer` using median/most-frequent imputation fit strictly on training folds.

To prevent spatiotemporal data leakage, two separate holdout protocols are evaluated:
1. **Temporal Holdout**: Train on `2020–2023` (5,664 rows), evaluate on unseen future years `2024–2025` (2,832 rows).
2. **Spatial Holdout**: Hold out 20% of urban zones per city completely unseen during training (23 held-out zones vs. 95 training zones).

### 3.2 Measured Model Performance (Synthetic Benchmark Mode)

| Evaluation Split | Model | MAE (°C) | RMSE (°C) | $R^2$ |
| :--- | :--- | :---: | :---: | :---: |
| **Temporal Holdout (2024–2025)** | **XGBoost Regressor** | **0.2790** | **0.3529** | **0.9940** |
| Temporal Holdout (2024–2025) | Ridge Baseline (L2) | 0.2919 | 0.3720 | 0.9934 |
| Temporal Holdout (Indore Subset) | XGBoost Regressor | 0.2555 | 0.3183 | 0.9944 |
| **Spatial Holdout (20% Unseen Zones)** | **XGBoost Regressor** | **0.2208** | **0.2779** | **0.9963** |
| Spatial Holdout (20% Unseen Zones) | Ridge Baseline (L2) | 0.2731 | 0.3510 | 0.9940 |

- **Uncertainty Quantification**: Separate XGBoost quantile models (`objective="reg:quantileerror"`, $\alpha = 0.10$ and $\alpha = 0.90$) produce calibrated 80% prediction intervals. On the 2024–2025 temporal holdout, the empirical 80% interval coverage was **81.25%** with a mean interval width of **1.353°C**.
- **Important Caveat**: Because Google Earth Engine credentials are not pre-loaded in the default local environment, the metrics above reflect performance on the deterministic, city-calibrated synthetic benchmark dataset (`synthetic_demo`). When live Landsat/ERA5 scenes are ingested via GEE, real cloud noise and synoptic weather variability will increase MAE (typically $1.2^\circ\text{C}\text{–}2.5^\circ\text{C}$ in operational satellite LST modeling).

---

## 4. Heat Vulnerability Index (HVI)

Each urban zone $i$ is assigned a normalized Heat Vulnerability Index in $[0, 1]$:

$$\text{HVI}_i = 0.30\,\tilde{T}_i + 0.25\,\tilde{P}_i + 0.20\,(1 - \widetilde{\text{NDVI}}_i) + 0.15\,\widetilde{\text{NDBI}}_i + 0.10\,S_i$$

where $\tilde{T}_i, \tilde{P}_i, \widetilde{\text{NDVI}}_i, \widetilde{\text{NDBI}}_i$ are within-city min-max normalized LST, population density, vegetation index, and built-up index, and $S_i$ is a socioeconomic heat-exposure proxy. Risk tiers: **Critical** ($\ge 0.72$), **High** ($0.54\text{–}0.71$), **Moderate** ($0.36\text{–}0.53$), **Low** ($< 0.36$).

**Explicit Missing Data Disclosures**: Ward-level 65+ elderly population share (post-2011 census), informal roof material surveys, emergency hospital bed capacity, and household AC penetration are not yet available at uniform spatial resolution and are explicitly flagged in the UI and exported reports.

---

## 5. Budget-Based Cooling Optimization (Google OR-Tools MILP)

Given an INR budget $B$ and candidate environmentally validated zone projects $i \in \{1, \dots, N\}$, the platform solves a binary Mixed-Integer Linear Program via **Google OR-Tools CBC**:

$$\max_{x_i \in \{0,1\}} \sum_{i=1}^{N} u_i(\text{objective}) \cdot x_i$$

subject to:
1. $\sum_i c_i x_i \le B$ (INR budget cap)
2. $\sum_{i \in Z_k} x_i \le 3$ for each zone $Z_k$ (prevents over-concentration)
3. $x_{k,\text{cool\_roof}} + x_{k,\text{green\_roof}} \le 1$ (non-overlapping phase-1 rooftop footprint)
4. $x_{k,\text{trees}} + x_{k,\text{park}} \le 1$ when zone open land $< 12\%$
5. $\text{feasibility}_i \ge \tau_{\text{min}}$

---

## 6. Empirical Cooling Simulator & Limitations

The Intervention Simulator uses documented empirical cooling response curves with diminishing-returns saturation (`tanh` and rational damping) weighted by zone rooftop, road, and open-land shares. All simulator metrics display an explicit **$\pm 25\%$ uncertainty range** and are strictly separated from ML forecasts so users never confuse statistical estimates with guaranteed physical outcomes.
