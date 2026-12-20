"""
Feature Engineering & Scikit-Learn Preprocessing Pipeline for ThermaSense AI.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

NUMERIC_FEATURES = [
    "lst_lag_1m",
    "lst_lag_12m",
    "ndvi",
    "ndvi_lag_12m",
    "ndbi",
    "vegetation_pct",
    "impervious_pct",
    "population_density",
    "air_temp_c",
    "humidity_pct",
    "solar_radiation_wm2",
    "wind_speed_ms",
    "elevation_m",
    "month_sin",
    "month_cos",
    "year_index",
    "veg_built_ratio",
    "thermal_lag_delta",
]

CATEGORICAL_FEATURES = [
    "land_use",
    "city_id",
]

FEATURE_DISPLAY_NAMES = {
    "lst_lag_12m": "Same-Month Prior Year LST (°C)",
    "air_temp_c": "Ambient 2m Air Temperature (°C)",
    "lst_lag_1m": "Previous Month LST (°C)",
    "solar_radiation_wm2": "Surface Solar Radiation (W/m²)",
    "ndvi": "Vegetation Index (NDVI)",
    "ndbi": "Built-up Index (NDBI)",
    "impervious_pct": "Impervious Surface (%)",
    "humidity_pct": "Relative Humidity (%)",
    "vegetation_pct": "Vegetation Coverage (%)",
    "population_density": "Population Density (per km²)",
    "month_sin": "Seasonal Cycle (sin)",
    "month_cos": "Seasonal Cycle (cos)",
    "veg_built_ratio": "Vegetation-to-Built-up Ratio",
    "thermal_lag_delta": "Month-over-Year LST Anomaly",
    "wind_speed_ms": "Wind Speed (m/s)",
    "elevation_m": "Elevation (m)",
    "year_index": "Multi-Year Warming Trend",
    "ndvi_lag_12m": "Prior-Year NDVI",
    "land_use": "Urban Land-Use Class",
    "city_id": "City Climate Regime",
}


def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """Create deterministic domain features without target leakage."""
    out = df.copy()
    radians = 2.0 * np.pi * (out["month"].astype(float) / 12.0)
    out["month_sin"] = np.sin(radians)
    out["month_cos"] = np.cos(radians)
    out["year_index"] = out["year"].astype(float) - 2020.0
    ndvi_safe = out["ndvi"].fillna(0.15)
    ndbi_safe = out["ndbi"].fillna(0.25)
    out["veg_built_ratio"] = (ndvi_safe + 0.35) / (ndbi_safe + 0.55)
    out["thermal_lag_delta"] = out["lst_lag_1m"] - out["lst_lag_12m"]
    return out


def build_preprocessor() -> ColumnTransformer:
    """Build missing-value tolerant scikit-learn ColumnTransformer."""
    numeric_pipe = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )
    categorical_pipe = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("onehot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]
    )
    return ColumnTransformer(
        transformers=[
            ("num", numeric_pipe, NUMERIC_FEATURES),
            ("cat", categorical_pipe, CATEGORICAL_FEATURES),
        ],
        remainder="drop",
    )
