"""Comprehensive automated test suite for ThermaSense AI backend, geospatial, ML, and OR-Tools."""

from __future__ import annotations

from fastapi.testclient import TestClient

from backend.app.main import app

client = TestClient(app)


def test_health_and_cities():
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "healthy"
    assert body["cities_supported"] == 7
    assert body["primary_validated_city"] == "indore"
    assert body["is_demo_mode"] is True

    c_res = client.get("/api/v1/cities?q=ind")
    assert c_res.status_code == 200
    assert c_res.json()["cities"][0]["city_id"] == "indore"


def test_indore_heatmap_and_historical_comparison():
    res = client.get("/api/v1/heatmap/indore?date=2025-05")
    assert res.status_code == 200
    data = res.json()
    assert data["city"]["city_id"] == "indore"
    assert data["provenance"]["is_demo"] is True
    assert len(data["zones"]) == 24
    assert data["summary"]["hotspot_count"] >= 6
    assert data["summary"]["avg_lst_c"] > data["summary"]["avg_air_temp_c"]
    assert len(data["geojson"]["features"]) == 24
    assert len(data["heat_grid"]) > 50

    cmp_res = client.get("/api/v1/heatmap/indore/compare?baseline_date=2020-05&comparison_date=2025-05")
    assert cmp_res.status_code == 200
    cmp_data = cmp_res.json()
    assert len(cmp_data["zone_deltas"]) == 24
    assert cmp_data["summary_delta"]["avg_lst_delta_c"] > 0


def test_ml_predictions_and_metrics():
    res = client.get("/api/v1/predictions/indore?horizon_months=18&target_year=2027&target_month=5")
    assert res.status_code == 200
    data = res.json()
    assert len(data["historical_series"]) == 60
    assert len(data["forecast_series"]) == 18
    assert len(data["zone_predictions"]) == 24
    # Verify real ML evaluation metrics & uncertainty bounds
    metrics = data["model_metrics"]["temporal_holdout"]["xgboost"]
    assert 0.0 < metrics["mae"] < 3.0
    assert 0.0 < metrics["rmse"] < 4.0
    assert 0.5 < metrics["r2"] <= 1.0
    first_z = data["zone_predictions"][0]
    assert first_z["lst_lower_80_c"] < first_z["predicted_lst_c"] < first_z["lst_upper_80_c"]
    assert first_z["predicted_lst_c"] > first_z["predicted_air_temp_c"]


def test_recommendations_deterministic():
    res = client.get("/api/v1/recommendations/indore?sort_by=priority_score")
    assert res.status_code == 200
    data = res.json()
    assert data["total_recommendations"] >= 30
    first = data["recommendations"][0]
    assert first["estimated_cost_inr"] > 0
    assert first["cooling_potential_c"] > 0
    assert "explanation" in first and len(first["explanation"]) > 30


def test_ortools_budget_optimizer_constraints():
    budget = 50_000_000  # INR 5 Crore
    res = client.post(
        "/api/v1/optimize",
        json={
            "city_id": "indore",
            "budget_inr": budget,
            "objective": "balanced",
            "min_feasibility": 55,
        },
    )
    assert res.status_code == 200
    data = res.json()
    p = data["portfolio"]
    assert p["solver_status"] in ("OPTIMAL", "FEASIBLE")
    assert p["spent_inr"] <= budget
    assert abs(p["spent_inr"] + p["remaining_budget_inr"] - budget) < 1.0
    assert p["interventions_count"] >= 3
    assert p["population_benefiting"] > 0
    assert len(data["alternative_strategies"]) == 4
    assert len(data["budget_sensitivity"]) == 4


def test_simulator_and_scenario_crud():
    sim_payload = {
        "city_id": "indore",
        "trees_planted": 40000,
        "vegetation_increase_pct": 12.0,
        "green_roof_pct": 20.0,
        "reflective_roof_pct": 40.0,
        "cool_pavement_pct": 25.0,
    }
    res = client.post("/api/v1/simulate", json=sim_payload)
    assert res.status_code == 200
    data = res.json()
    assert data["is_estimate"] is True
    assert data["summary"]["estimated_lst_reduction_c"] > 0.5
    assert data["summary"]["after_avg_lst_c"] < data["summary"]["before_avg_lst_c"]

    # Save scenario -> list -> delete
    save_res = client.post("/api/v1/simulate/scenarios", json={**sim_payload, "name": "Indore Smart Cool 2027"})
    assert save_res.status_code == 200
    sid = save_res.json()["id"]

    list_res = client.get("/api/v1/simulate/scenarios?city_id=indore")
    assert list_res.status_code == 200
    assert any(s["id"] == sid for s in list_res.json()["scenarios"])

    del_res = client.delete(f"/api/v1/simulate/scenarios/{sid}")
    assert del_res.status_code == 200


def test_vulnerability_and_reports_pdf_csv():
    v_res = client.get("/api/v1/vulnerability/indore")
    assert v_res.status_code == 200
    v_data = v_res.json()
    assert len(v_data["zones_ranked"]) == 24
    assert len(v_data["methodology"]["missing_data"]) >= 3

    rep_req = {"city_id": "indore", "budget_inr": 50_000_000, "objective": "max_equity"}
    pdf_res = client.post("/api/v1/reports/export/pdf", json=rep_req)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content[:4] == b"%PDF"

    csv_res = client.post("/api/v1/reports/export/csv", json=rep_req)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert b"ThermaSense AI" in csv_res.content
