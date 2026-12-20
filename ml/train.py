"""
Machine Learning Training & Evaluation Script for ThermaSense AI.

Implements:
- Leak-free Temporal Split (Train: 2020-2023, Test: 2024-2025)
- Leak-free Spatial Holdout Split (20% unseen zones per city held out completely)
- Baseline Ridge Regression model
- Primary XGBoost Regressor model
- Quantile XGBoost models (q10 & q90) for calibrated 80% prediction uncertainty bounds
- Real MAE, RMSE, and R² evaluation + grouped feature importances
- Serialization of trained pipelines & evaluation report into models/
"""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.pipeline import Pipeline
from xgboost import XGBRegressor

from ml.dataset_builder import build_training_dataset
from ml.preprocessing import (
    CATEGORICAL_FEATURES,
    FEATURE_DISPLAY_NAMES,
    NUMERIC_FEATURES,
    build_preprocessor,
    engineer_features,
)

logger = logging.getLogger(__name__)

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
MODELS_DIR.mkdir(parents=True, exist_ok=True)


def _eval_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, float]:
    return {
        "mae": round(float(mean_absolute_error(y_true, y_pred)), 4),
        "rmse": round(float(root_mean_squared_error(y_true, y_pred)), 4),
        "r2": round(float(r2_score(y_true, y_pred)), 4),
    }


def _aggregate_feature_importances(pipe: Pipeline) -> List[Dict[str, Any]]:
    pre = pipe.named_steps["preprocessor"]
    model = pipe.named_steps["regressor"]
    importances = model.feature_importances_
    raw_names = pre.get_feature_names_out()

    grouped: Dict[str, float] = {}
    for raw_name, imp in zip(raw_names, importances):
        clean = raw_name.replace("num__", "").replace("cat__", "")
        if clean.startswith("land_use_"):
            key = "land_use"
        elif clean.startswith("city_id_"):
            key = "city_id"
        else:
            key = clean
        grouped[key] = grouped.get(key, 0.0) + float(imp)

    total = sum(grouped.values()) or 1.0
    ranked = [
        {
            "feature": k,
            "label": FEATURE_DISPLAY_NAMES.get(k, k),
            "importance": round(v / total, 4),
        }
        for k, v in sorted(grouped.items(), key=lambda x: x[1], reverse=True)
    ]
    return ranked[:12]


def train_and_evaluate(force_rebuild_data: bool = False) -> Dict[str, Any]:
    df_raw, dataset_meta = build_training_dataset(force_rebuild=force_rebuild_data)
    df = engineer_features(df_raw)
    feature_cols = NUMERIC_FEATURES + CATEGORICAL_FEATURES

    # ------------------------------------------------------------------
    # 1. Temporal Holdout Split (No future leakage: train <=2023, test >=2024)
    # ------------------------------------------------------------------
    temp_train = df[df["year"] <= 2023].copy()
    temp_test = df[df["year"] >= 2024].copy()

    X_temp_train, y_temp_train = temp_train[feature_cols], temp_train["lst_c"].values
    X_temp_test, y_temp_test = temp_test[feature_cols], temp_test["lst_c"].values

    ridge_temp = Pipeline([
        ("preprocessor", build_preprocessor()),
        ("regressor", Ridge(alpha=1.5)),
    ])
    ridge_temp.fit(X_temp_train, y_temp_train)
    ridge_temp_pred = ridge_temp.predict(X_temp_test)

    xgb_params = dict(
        n_estimators=220,
        max_depth=5,
        learning_rate=0.06,
        subsample=0.85,
        colsample_bytree=0.85,
        reg_lambda=2.0,
        random_state=42,
        n_jobs=4,
    )

    xgb_temp = Pipeline([
        ("preprocessor", build_preprocessor()),
        ("regressor", XGBRegressor(objective="reg:squarederror", **xgb_params)),
    ])
    xgb_temp.fit(X_temp_train, y_temp_train)
    xgb_temp_pred = xgb_temp.predict(X_temp_test)

    # Quantile models for real prediction uncertainty intervals (80% interval: Q10..Q90)
    xgb_q10_temp = Pipeline([
        ("preprocessor", build_preprocessor()),
        ("regressor", XGBRegressor(objective="reg:quantileerror", quantile_alpha=0.10, **xgb_params)),
    ])
    xgb_q90_temp = Pipeline([
        ("preprocessor", build_preprocessor()),
        ("regressor", XGBRegressor(objective="reg:quantileerror", quantile_alpha=0.90, **xgb_params)),
    ])
    xgb_q10_temp.fit(X_temp_train, y_temp_train)
    xgb_q90_temp.fit(X_temp_train, y_temp_train)

    q10_test_pred = xgb_q10_temp.predict(X_temp_test)
    q90_test_pred = xgb_q90_temp.predict(X_temp_test)
    empirical_coverage = float(np.mean((y_temp_test >= q10_test_pred) & (y_temp_test <= q90_test_pred)))
    avg_interval_width = float(np.mean(np.maximum(0.2, q90_test_pred - q10_test_pred)))

    # Indore-specific temporal holdout metrics
    indore_mask = (temp_test["city_id"] == "indore").values
    indore_metrics = _eval_metrics(y_temp_test[indore_mask], xgb_temp_pred[indore_mask])

    # ------------------------------------------------------------------
    # 2. Spatial Holdout Split (20% of zones per city completely unseen)
    # ------------------------------------------------------------------
    held_out_zones = set()
    for cid, grp in df.groupby("city_id"):
        zones = sorted(grp["zone_id"].unique().tolist())
        # Deterministic every-5th zone holdout
        for i, zid in enumerate(zones):
            if i % 5 == 2:
                held_out_zones.add(zid)

    spat_train = df[~df["zone_id"].isin(held_out_zones)].copy()
    spat_test = df[df["zone_id"].isin(held_out_zones)].copy()

    xgb_spat = Pipeline([
        ("preprocessor", build_preprocessor()),
        ("regressor", XGBRegressor(objective="reg:squarederror", **xgb_params)),
    ])
    xgb_spat.fit(spat_train[feature_cols], spat_train["lst_c"].values)
    spat_xgb_pred = xgb_spat.predict(spat_test[feature_cols])

    ridge_spat = Pipeline([
        ("preprocessor", build_preprocessor()),
        ("regressor", Ridge(alpha=1.5)),
    ])
    ridge_spat.fit(spat_train[feature_cols], spat_train["lst_c"].values)
    spat_ridge_pred = ridge_spat.predict(spat_test[feature_cols])

    # ------------------------------------------------------------------
    # 3. Fit final production models on all historical years (2020-2025)
    # ------------------------------------------------------------------
    X_all, y_all = df[feature_cols], df["lst_c"].values

    final_xgb = Pipeline([
        ("preprocessor", build_preprocessor()),
        ("regressor", XGBRegressor(objective="reg:squarederror", **xgb_params)),
    ])
    final_xgb.fit(X_all, y_all)

    final_q10 = Pipeline([
        ("preprocessor", build_preprocessor()),
        ("regressor", XGBRegressor(objective="reg:quantileerror", quantile_alpha=0.10, **xgb_params)),
    ])
    final_q10.fit(X_all, y_all)

    final_q90 = Pipeline([
        ("preprocessor", build_preprocessor()),
        ("regressor", XGBRegressor(objective="reg:quantileerror", quantile_alpha=0.90, **xgb_params)),
    ])
    final_q90.fit(X_all, y_all)

    final_ridge = Pipeline([
        ("preprocessor", build_preprocessor()),
        ("regressor", Ridge(alpha=1.5)),
    ])
    final_ridge.fit(X_all, y_all)

    # Save artifacts
    joblib.dump(final_xgb, MODELS_DIR / "xgboost_lst_model.joblib")
    joblib.dump(final_q10, MODELS_DIR / "xgboost_q10_model.joblib")
    joblib.dump(final_q90, MODELS_DIR / "xgboost_q90_model.joblib")
    joblib.dump(final_ridge, MODELS_DIR / "baseline_ridge_model.joblib")

    metadata = {
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "model_version": "1.0.0",
        "primary_model": "XGBoost Regressor (Gradient Boosted Trees)",
        "baseline_model": "Ridge Regression (L2 Linear Baseline)",
        "uncertainty_method": "XGBoost Quantile Regression (10th & 90th percentiles, 80% prediction interval)",
        "target_variable": "Land Surface Temperature (LST °C) — distinct from 2m ambient air temperature",
        "dataset": dataset_meta,
        "splits": {
            "temporal_train_rows": int(len(temp_train)),
            "temporal_test_rows": int(len(temp_test)),
            "temporal_train_years": "2020–2023",
            "temporal_test_years": "2024–2025",
            "spatial_train_zones": int(spat_train["zone_id"].nunique()),
            "spatial_holdout_zones": int(spat_test["zone_id"].nunique()),
        },
        "metrics": {
            "temporal_holdout": {
                "xgboost": _eval_metrics(y_temp_test, xgb_temp_pred),
                "baseline_ridge": _eval_metrics(y_temp_test, ridge_temp_pred),
                "indore_xgboost": indore_metrics,
                "interval_80_empirical_coverage": round(empirical_coverage, 4),
                "interval_80_mean_width_c": round(avg_interval_width, 3),
            },
            "spatial_holdout": {
                "xgboost": _eval_metrics(spat_test["lst_c"].values, spat_xgb_pred),
                "baseline_ridge": _eval_metrics(spat_test["lst_c"].values, spat_ridge_pred),
            },
        },
        "feature_importances": _aggregate_feature_importances(final_xgb),
        "limitations": [
            "Model predicts daytime Land Surface Temperature (LST), which is typically 4°C–12°C warmer than 2m ambient air temperature.",
            "When trained in synthetic_demo mode (without GEE credentials), metrics reflect performance on city-calibrated synthetic benchmarks, not live Landsat scenes.",
            "Extreme anomalous heatwaves beyond historical meteorological distributions widen true prediction uncertainty.",
            "ML heat forecasts represent business-as-usual thermal trajectories and are kept strictly separate from empirical cooling intervention simulator estimates.",
        ],
    }

    (MODELS_DIR / "model_metadata.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    logger.info(
        "Training complete | Temporal XGB MAE=%.3f°C RMSE=%.3f°C R²=%.4f | Spatial XGB MAE=%.3f°C R²=%.4f",
        metadata["metrics"]["temporal_holdout"]["xgboost"]["mae"],
        metadata["metrics"]["temporal_holdout"]["xgboost"]["rmse"],
        metadata["metrics"]["temporal_holdout"]["xgboost"]["r2"],
        metadata["metrics"]["spatial_holdout"]["xgboost"]["mae"],
        metadata["metrics"]["spatial_holdout"]["xgboost"]["r2"],
    )
    return metadata


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    report = train_and_evaluate(force_rebuild_data=True)
    print(json.dumps(report["metrics"], indent=2))
