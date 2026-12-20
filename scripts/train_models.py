"""Model training CLI for ThermaSense AI."""

from __future__ import annotations

import json
import logging
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from ml.train import train_and_evaluate

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")


def main() -> None:
    report = train_and_evaluate(force_rebuild_data=False)
    print("\nThermaSense AI – Model Evaluation Summary:")
    print(json.dumps(report["metrics"], indent=2))


if __name__ == "__main__":
    main()
