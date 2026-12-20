"""
Database engine and session management.

Supports PostgreSQL + PostGIS when DATABASE_URL points to PostgreSQL,
and automatically falls back to local SQLite (data/thermasense.db) when
PostgreSQL is not running in local development environments.
"""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from backend.app.core.config import get_settings

logger = logging.getLogger(__name__)

DATA_DIR = Path(__file__).resolve().parent.parent.parent.parent / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
DEFAULT_SQLITE_URL = f"sqlite:///{(DATA_DIR / 'thermasense.db').as_posix()}"


class Base(DeclarativeBase):
    pass


def _build_engine():
    settings = get_settings()
    url = settings.database_url or DEFAULT_SQLITE_URL

    if url.startswith("postgresql"):
        try:
            eng = create_engine(url, pool_pre_ping=True, future=True)
            with eng.connect() as conn:
                conn.execute(text("SELECT 1"))
            logger.info("Connected to PostgreSQL/PostGIS database.")
            return eng, "postgresql+postgis"
        except Exception as exc:
            logger.warning(
                "PostgreSQL unreachable (%s); falling back to local SQLite at %s.",
                exc,
                DEFAULT_SQLITE_URL,
            )
            url = DEFAULT_SQLITE_URL

    if url.startswith("sqlite:///./"):
        rel = url.replace("sqlite:///./", "")
        abs_path = (Path(__file__).resolve().parent.parent.parent.parent / rel).resolve()
        abs_path.parent.mkdir(parents=True, exist_ok=True)
        url = f"sqlite:///{abs_path.as_posix()}"

    eng = create_engine(
        url,
        connect_args={"check_same_thread": False},
        future=True,
    )
    logger.info("Using SQLite local persistence at %s.", url)
    return eng, "sqlite"


engine, DB_BACKEND = _build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_database() -> None:
    from backend.app.db import models  # noqa: F401

    if DB_BACKEND == "postgresql+postgis":
        try:
            with engine.begin() as conn:
                conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis;"))
        except Exception as exc:
            logger.warning("Could not verify PostGIS extension: %s", exc)
    Base.metadata.create_all(bind=engine)
