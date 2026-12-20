"""Dataset preparation CLI for ThermaSense AI."""

from __future__ import annotations

import json
import logging
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from geospatial.city_registry import list_cities
from geospatial.raster_processor import build_city_geospatial_snapshot
from ml.dataset_builder import build_training_dataset

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")


def main() -> None:
    print("Preparing ThermaSense AI geospatial snapshots & ML training dataset...")
    for city in list_cities():
        snap = build_city_geospatial_snapshot(city.city_id, "2025-05", use_cache=False)
        print(
            f"  [OK] {city.name:10s} | Avg LST={snap['summary']['avg_lst_c']}°C "
            f"| Hotspots={snap['summary']['hotspot_count']}/{snap['summary']['total_zones']} "
            f"| Mode={snap['provenance']['mode']}"
        )
    df, meta = build_training_dataset(force_rebuild=True)
    print(f"\nML training dataset ready: {len(df)} rows across {meta['zones_total']} zones.")
    print(json.dumps(meta, indent=2))


if __name__ == "__main__":
    main()
