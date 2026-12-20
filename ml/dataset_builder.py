"""
Dataset Preparation Pipeline for ThermaSense AI ML Heat Prediction.

Builds a clean spatiotemporal panel dataset (city x zone x month, 2019-2025)
using the geospatial satellite client (live GEE when configured, or explicitly
labeled city-calibrated synthetic benchmark otherwise).

Also injects realistic cloud-cover missingness (~1.5% in NDVI/weather columns)
so the scikit-learn imputation pipeline is genuinely exercised and validated.
"""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Tuple

import numpy as np
import pandas as pd

from geospatial.city_registry import list_cities
from geospatial.gee_client import satellite_client

logger = logging.getLogger(__name__)

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
DATASET_PATH = DATA_DIR / "urban_heat_training_dataset.csv"
DATASET_META_PATH = DATA_DIR / "urban_heat_dataset_meta.json"


def build_training_dataset(
    start_year: int = 2019,
    end_year: int = 2025,
    force_rebuild: bool = False,
) -> Tuple[pd.DataFrame, dict]:
    if DATASET_PATH.exists() and DATASET_META_PATH.exists() and not force_rebuild:
        df = pd.read_csv(DATASET_PATH)
        meta = json.loads(DATASET_META_PATH.read_text(encoding="utf-8"))
        return df, meta

    records = []
    provenance = satellite_client.get_provenance(f"{end_year:04d}-05")

    for city in list_cities():
        for yr in range(start_year, end_year + 1):
            for mo in range(1, 13):
                rows, provenance = satellite_client.fetch_zone_observations(city.city_id, f"{yr:04d}-{mo:02d}")
                records.extend(rows)

    df = pd.DataFrame(records)
    df = df.sort_values(["city_id", "zone_id", "year", "month"]).reset_index(drop=True)

    # Create temporal lag features strictly from past observations (no future leakage)
    df["lst_lag_1m"] = df.groupby("zone_id")["lst_c"].shift(1)
    df["lst_lag_12m"] = df.groupby("zone_id")["lst_c"].shift(12)
    df["ndvi_lag_12m"] = df.groupby("zone_id")["ndvi"].shift(12)

    # Drop first year rows without 12-month lag so training has complete lagged history
    df = df.dropna(subset=["lst_lag_12m", "lst_lag_1m"]).reset_index(drop=True)

    # Simulate realistic satellite cloud-mask missingness (~1.5%) in non-target inputs
    rng = np.random.default_rng(42)
    for col in ["ndvi", "humidity_pct", "solar_radiation_wm2", "wind_speed_ms"]:
        mask = rng.random(len(df)) < 0.015
        df.loc[mask, col] = np.nan

    df.to_csv(DATASET_PATH, index=False)

    meta = {
        "rows": int(len(df)),
        "cities": sorted(df["city_id"].unique().tolist()),
        "zones_total": int(df["zone_id"].nunique()),
        "years": [int(df["year"].min()), int(df["year"].max())],
        "data_mode": provenance.mode,
        "is_demo": provenance.is_demo,
        "provenance_label": provenance.label,
        "disclaimer": provenance.disclaimer,
        "missing_value_counts": {k: int(v) for k, v in df.isna().sum().items() if v > 0},
    }
    DATASET_META_PATH.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    logger.info("Built ML dataset with %d rows across %d zones.", len(df), meta["zones_total"])
    return df, meta


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    frame, info = build_training_dataset(force_rebuild=True)
    print(f"Saved {len(frame)} rows -> {DATASET_PATH}")
    print(json.dumps(info, indent=2))
