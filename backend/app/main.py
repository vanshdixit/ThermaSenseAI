"""ThermaSense AI FastAPI Entrypoint."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.app.api.routes import router as api_router
from backend.app.core.config import configure_logging, get_settings
from backend.app.db.database import init_database

configure_logging()
logger = logging.getLogger(__name__)
settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Starting %s v%s...", settings.app_name, settings.app_version)
    init_database()
    yield
    logger.info("Shutting down %s.", settings.app_name)


app = FastAPI(
    title="ThermaSense AI API",
    version=settings.app_version,
    description=(
        "AI-Powered Urban Heat Intelligence & Cooling Optimization Platform.\n\n"
        "**Tagline:** Mapping Heat. Engineering Cooler Cities.\n\n"
        "Provides REST endpoints for satellite-derived urban heat mapping, XGBoost LST forecasting, "
        "deterministic cooling recommendations, Google OR-Tools budget optimization, empirical cooling "
        "simulation, heat vulnerability analysis, and downloadable PDF/CSV reports."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s: %s", request.method, request.url.path, exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error in ThermaSense AI API.", "error": str(exc)},
    )


app.include_router(api_router)
init_database()


@app.get("/", tags=["Root"])
def root():
    return {
        "name": settings.app_name,
        "tagline": "Mapping Heat. Engineering Cooler Cities.",
        "docs": "/docs",
        "health": "/api/v1/health",
    }
