"""Pydantic v2 request and response validation schemas."""

from __future__ import annotations

from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class OptimizationRequest(BaseModel):
    city_id: str = Field(default="indore", description="Target city identifier (e.g., indore, delhi)")
    budget_inr: float = Field(
        default=50_000_000,
        ge=1_000_000,
        le=50_000_000_000,
        description="Total available cooling budget in Indian Rupees (INR)",
    )
    objective: Literal["balanced", "max_cooling", "max_population", "max_equity"] = Field(
        default="balanced",
        description="Optimization objective for Google OR-Tools MILP solver",
    )
    target_zone_ids: Optional[List[str]] = Field(
        default=None,
        description="Optional subset of zone IDs to focus optimization on; defaults to entire city",
    )
    min_feasibility: int = Field(
        default=50,
        ge=0,
        le=95,
        description="Minimum implementation feasibility score (0-100) for candidate interventions",
    )
    date: str = Field(default="2025-05", description="Reference analysis month (YYYY-MM)")


class SimulationRequest(BaseModel):
    city_id: str = Field(default="indore")
    date: str = Field(default="2025-05")
    target_zone_ids: Optional[List[str]] = Field(default=None)
    trees_planted: int = Field(default=25_000, ge=0, le=500_000)
    vegetation_increase_pct: float = Field(default=8.0, ge=0.0, le=40.0)
    green_roof_pct: float = Field(default=15.0, ge=0.0, le=70.0)
    reflective_roof_pct: float = Field(default=30.0, ge=0.0, le=85.0)
    cool_pavement_pct: float = Field(default=15.0, ge=0.0, le=65.0)


class SaveScenarioRequest(SimulationRequest):
    name: str = Field(..., min_length=2, max_length=120, description="Scenario label for comparison")


class ReportRequest(BaseModel):
    city_id: str = Field(default="indore")
    date: str = Field(default="2025-05")
    budget_inr: float = Field(default=50_000_000, ge=1_000_000, le=50_000_000_000)
    objective: Literal["balanced", "max_cooling", "max_population", "max_equity"] = Field(default="balanced")
    include_simulation: bool = Field(default=True)
    trees_planted: int = Field(default=25_000, ge=0, le=500_000)
    vegetation_increase_pct: float = Field(default=8.0, ge=0.0, le=40.0)
    green_roof_pct: float = Field(default=15.0, ge=0.0, le=70.0)
    reflective_roof_pct: float = Field(default=30.0, ge=0.0, le=85.0)
    cool_pavement_pct: float = Field(default=15.0, ge=0.0, le=65.0)
