"""
ML Heat Prediction Inference Service for ThermaSense AI.

Loads serialized XGBoost (point + Q10/Q90 quantile) and Baseline Ridge models to:
- Forecast future monthly Land Surface Temperature (LST) and 2m Air Temperature
- Quantify prediction uncertainty with 80% quantile prediction intervals
- Identify neighborhoods projected to become emerging or intensifying heat hotspots
- Expose real held-out MAE, RMSE, R², and feature importances
"""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd

from geospatial.city_registry import get_city
from geospatial.gee_client import satellite_client
from ml.preprocessing import CATEGORICAL_FEATURES, NUMERIC_FEATURES, engineer_features

logger = logging.getLogger(__name__)

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"


class HeatPredictionService:
    def __init__(self) -> None:
        self._xgb = None
        self._q10 = None
        self._q90 = None
        self._ridge = None
        self._metadata: Optional[Dict[str, Any]] = None

    def _ensure_loaded(self) -> None:
        if self._xgb is not None and self._metadata is not None:
            return
        model_path = MODELS_DIR / "xgboost_lst_model.joblib"
        meta_path = MODELS_DIR / "model_metadata.json"
        if not model_path.exists() or not meta_path.exists():
            logger.info("Serialized models not found; running ML training pipeline automatically...")
            from ml.train import train_and_evaluate

            train_and_evaluate(force_rebuild_data=False)

        self._xgb = joblib.load(MODELS_DIR / "xgboost_lst_model.joblib")
        self._q10 = joblib.load(MODELS_DIR / "xgboost_q10_model.joblib")
        self._q90 = joblib.load(MODELS_DIR / "xgboost_q90_model.joblib")
        self._ridge = joblib.load(MODELS_DIR / "baseline_ridge_model.joblib")
        self._metadata = json.loads(meta_path.read_text(encoding="utf-8"))

    def get_model_metadata(self) -> Dict[str, Any]:
        self._ensure_loaded()
        assert self._metadata is not None
        return self._metadata

    def predict_city_heat(
        self,
        city_id: str,
        horizon_months: int = 12,
        target_year: int = 2027,
        target_month: int = 5,
    ) -> Dict[str, Any]:
        """
        Produce:
        1. Historical monthly LST vs 2m air temp (2021–2025)
        2. Future monthly predicted LST with 80% uncertainty band (2026–2027)
        3. Multi-year peak summer trajectory (2020–2030)
        4. Per-zone future hotspot predictions for (target_year, target_month)
        """
        self._ensure_loaded()
        assert self._xgb is not None and self._q10 is not None and self._q90 is not None

        city = get_city(city_id)
        feature_cols = NUMERIC_FEATURES + CATEGORICAL_FEATURES

        # Historical city monthly trend (2021–2025)
        hist_series, provenance = satellite_client.fetch_historical_series(city.city_id, start_year=2021, end_year=2025)

        # Retrieve 2025 monthly baseline per zone to seed autoregressive lags
        zone_history: Dict[int, List[Dict[str, Any]]] = {}
        for mo in range(1, 13):
            rows, _ = satellite_client.fetch_zone_observations(city.city_id, f"2025-{mo:02d}")
            zone_history[mo] = rows

        # Forecast month-by-month for `horizon_months` starting 2026-01
        forecast_series: List[Dict[str, Any]] = []
        prev_month_lst = {r["zone_id"]: r["lst_c"] for r in zone_history[12]}
        rolling_12m_lst = {
            mo: {r["zone_id"]: r["lst_c"] for r in zone_history[mo]}
            for mo in range(1, 13)
        }
        rolling_12m_ndvi = {
            mo: {r["zone_id"]: r["ndvi"] for r in zone_history[mo]}
            for mo in range(1, 13)
        }

        steps = max(6, min(36, horizon_months))
        target_zone_predictions: List[Dict[str, Any]] = []

        # Also ensure we evaluate target_year/target_month for the map
        max_steps = max(steps, (target_year - 2026) * 12 + target_month)

        for step in range(max_steps):
            yr = 2026 + (step // 12)
            mo = (step % 12) + 1
            base_rows = zone_history[mo]
            years_ahead = yr - 2025

            input_rows = []
            for r in base_rows:
                row = dict(r)
                zid = r["zone_id"]
                urban_mult = 1.3 if r["land_use"] in ("Peri-Urban", "Industrial", "Transit Corridor") else 0.95
                # Project input drivers (gradual warming + urbanization pressure)
                row["year"] = yr
                row["month"] = mo
                row["air_temp_c"] = round(r["air_temp_c"] + years_ahead * (city.warming_trend_c_per_yr * 0.85), 2)
                row["ndvi"] = round(max(0.03, r["ndvi"] - 0.004 * years_ahead * urban_mult), 3)
                row["ndbi"] = round(min(0.55, r["ndbi"] + 0.005 * years_ahead * urban_mult), 3)
                row["vegetation_pct"] = round(max(2.0, r["vegetation_pct"] - 0.35 * years_ahead * urban_mult), 1)
                row["lst_lag_1m"] = prev_month_lst[zid]
                row["lst_lag_12m"] = rolling_12m_lst[mo][zid]
                row["ndvi_lag_12m"] = rolling_12m_ndvi[mo][zid]
                input_rows.append(row)

            df_in = engineer_features(pd.DataFrame(input_rows))
            X_in = df_in[feature_cols]

            pred_point = self._xgb.predict(X_in)
            pred_q10 = self._q10.predict(X_in)
            pred_q90 = self._q90.predict(X_in)
            pred_ridge = self._ridge.predict(X_in)

            # Horizon uncertainty widens slightly further into the future
            horizon_spread = 0.12 * (step / 12.0)
            lower = np.minimum(pred_q10, pred_point - 0.35) - horizon_spread
            upper = np.maximum(pred_q90, pred_point + 0.35) + horizon_spread

            # Apply modest multi-year climate trend adjustment beyond tree training domain
            # (Gradient boosted trees extrapolate flatly beyond training year_index)
            extrap_trend = max(0.0, (yr - 2025)) * (city.warming_trend_c_per_yr * 0.65)
            pred_point = pred_point + extrap_trend
            lower = lower + extrap_trend
            upper = upper + extrap_trend

            # Update autoregressive state
            for idx, r in enumerate(input_rows):
                zid = r["zone_id"]
                prev_month_lst[zid] = float(pred_point[idx])
                rolling_12m_lst[mo][zid] = float(pred_point[idx])
                rolling_12m_ndvi[mo][zid] = float(r["ndvi"])

            if step < steps:
                forecast_series.append({
                    "date": f"{yr:04d}-{mo:02d}",
                    "year": yr,
                    "month": mo,
                    "predicted_lst_c": round(float(np.mean(pred_point)), 2),
                    "lst_lower_80_c": round(float(np.mean(lower)), 2),
                    "lst_upper_80_c": round(float(np.mean(upper)), 2),
                    "baseline_ridge_lst_c": round(float(np.mean(pred_ridge) + extrap_trend), 2),
                    "predicted_air_temp_c": round(float(np.mean([r["air_temp_c"] for r in input_rows])), 2),
                    "uncertainty_half_width_c": round(float(np.mean(upper - lower) / 2.0), 2),
                })

            if yr == target_year and mo == target_month:
                baseline_2025 = {r["zone_id"]: r["lst_c"] for r in zone_history[target_month]}
                mean_pred = float(np.mean(pred_point))
                std_pred = float(np.std(pred_point)) or 1.0
                for idx, r in enumerate(input_rows):
                    zid = r["zone_id"]
                    p_lst = float(pred_point[idx])
                    b_lst = float(baseline_2025[zid])
                    delta = p_lst - b_lst
                    z_sc = (p_lst - mean_pred) / std_pred
                    was_hotspot = b_lst >= 44.5
                    will_be_hotspot = p_lst >= 44.5 or z_sc >= 0.55
                    risk_tier = (
                        "Critical Future Hotspot"
                        if p_lst >= 47.0 or z_sc >= 1.0
                        else "Emerging Hotspot"
                        if (not was_hotspot and will_be_hotspot)
                        else "High Heat Risk"
                        if will_be_hotspot
                        else "Moderate / Stable"
                    )
                    target_zone_predictions.append({
                        "zone_id": zid,
                        "name": r["name"],
                        "lat": r["lat"],
                        "lon": r["lon"],
                        "land_use": r["land_use"],
                        "baseline_2025_lst_c": round(b_lst, 2),
                        "predicted_lst_c": round(p_lst, 2),
                        "lst_lower_80_c": round(float(lower[idx]), 2),
                        "lst_upper_80_c": round(float(upper[idx]), 2),
                        "uncertainty_c": round(float((upper[idx] - lower[idx]) / 2.0), 2),
                        "predicted_air_temp_c": round(float(r["air_temp_c"]), 2),
                        "lst_minus_air_gap_c": round(p_lst - float(r["air_temp_c"]), 2),
                        "projected_delta_c": round(delta, 2),
                        "emerging_hotspot": (not was_hotspot) and will_be_hotspot,
                        "future_hotspot": will_be_hotspot,
                        "risk_tier": risk_tier,
                        "population_est": r["population_est"],
                    })

        target_zone_predictions.sort(key=lambda x: x["predicted_lst_c"], reverse=True)
        meta = self.get_model_metadata()

        return {
            "city_id": city.city_id,
            "city_name": city.name,
            "target_date": f"{target_year:04d}-{target_month:02d}",
            "provenance": {
                "mode": provenance.mode,
                "label": provenance.label,
                "is_demo": provenance.is_demo,
                "disclaimer": provenance.disclaimer,
            },
            "surface_vs_air_note": (
                "Predicted Land Surface Temperature (LST) represents daytime surface skin temperature "
                "from thermal infrared bands and is typically 4°C–10°C higher than 2-meter ambient air temperature. "
                "Both metrics are charted separately to prevent misinterpretation."
            ),
            "summary": {
                "projected_avg_lst_c": round(float(np.mean([z["predicted_lst_c"] for z in target_zone_predictions])), 2)
                if target_zone_predictions
                else 0.0,
                "projected_avg_air_c": round(float(np.mean([z["predicted_air_temp_c"] for z in target_zone_predictions])), 2)
                if target_zone_predictions
                else 0.0,
                "projected_warming_vs_2025_c": round(
                    float(np.mean([z["projected_delta_c"] for z in target_zone_predictions])), 2
                )
                if target_zone_predictions
                else 0.0,
                "future_hotspot_count": sum(1 for z in target_zone_predictions if z["future_hotspot"]),
                "emerging_hotspot_count": sum(1 for z in target_zone_predictions if z["emerging_hotspot"]),
                "mean_uncertainty_half_width_c": round(
                    float(np.mean([z["uncertainty_c"] for z in target_zone_predictions])), 2
                )
                if target_zone_predictions
                else 0.0,
            },
            "historical_series": hist_series,
            "forecast_series": forecast_series,
            "zone_predictions": target_zone_predictions,
            "model_metrics": meta["metrics"],
            "feature_importances": meta["feature_importances"],
            "model_info": {
                "primary_model": meta["primary_model"],
                "baseline_model": meta["baseline_model"],
                "uncertainty_method": meta["uncertainty_method"],
                "splits": meta["splits"],
                "limitations": meta["limitations"],
                "trained_at_utc": meta["trained_at_utc"],
            },
        }


prediction_service = HeatPredictionService()
