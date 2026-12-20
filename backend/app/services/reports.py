"""
Downloadable PDF (ReportLab) & CSV Report Generator for ThermaSense AI.

Generates comprehensive, publication-grade urban heat intelligence briefings containing:
- Executive City Heat Summary & Provenance Disclaimer
- Identified Urban Heat Hotspots
- Urban Heat Vulnerability Assessment & Missing Data Disclosure
- Top Recommended Cooling Interventions
- Google OR-Tools Budget Optimization Portfolio
- Cooling Intervention Simulator Estimates
- Data Sources, ML Accuracy Metrics & Methodology
"""

from __future__ import annotations

import csv
import io
from datetime import datetime, timezone
from typing import Any, Dict

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from backend.app.services.optimizer import optimize_cooling_budget
from backend.app.services.recommendations import generate_city_recommendations
from backend.app.services.simulator import run_cooling_simulation
from geospatial.raster_processor import build_city_geospatial_snapshot
from ml.predictor import prediction_service


def _fmt_inr(val: float) -> str:
    if val >= 10_000_000:
        return f"INR {val / 10_000_000:.2f} Cr"
    if val >= 100_000:
        return f"INR {val / 100_000:.2f} L"
    return f"INR {val:,.0f}"


def assemble_report_payload(
    city_id: str,
    date_str: str = "2025-05",
    budget_inr: float = 50_000_000,
    objective: str = "balanced",
    include_simulation: bool = True,
    trees_planted: int = 25_000,
    vegetation_increase_pct: float = 8.0,
    green_roof_pct: float = 15.0,
    reflective_roof_pct: float = 30.0,
    cool_pavement_pct: float = 15.0,
) -> Dict[str, Any]:
    snapshot = build_city_geospatial_snapshot(city_id, date_str)
    recs = generate_city_recommendations(city_id, date_str)
    opt = optimize_cooling_budget(city_id, budget_inr, objective=objective, date_str=date_str)
    sim = (
        run_cooling_simulation(
            city_id=city_id,
            trees_planted=trees_planted,
            vegetation_increase_pct=vegetation_increase_pct,
            green_roof_pct=green_roof_pct,
            reflective_roof_pct=reflective_roof_pct,
            cool_pavement_pct=cool_pavement_pct,
            date_str=date_str,
        )
        if include_simulation
        else None
    )
    ml_meta = prediction_service.get_model_metadata()

    hotspots = sorted([z for z in snapshot["zones"] if z["is_hotspot"]], key=lambda x: x["lst_c"], reverse=True)
    top_vulnerable = sorted(snapshot["zones"], key=lambda x: x["hvi_score"], reverse=True)[:10]

    return {
        "generated_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
        "city": snapshot["city"],
        "date": snapshot["date"],
        "provenance": snapshot["provenance"],
        "summary": snapshot["summary"],
        "hotspots": hotspots,
        "top_vulnerable_zones": top_vulnerable,
        "vulnerability_methodology": snapshot["vulnerability_methodology"],
        "top_recommendations": recs["recommendations"][:10],
        "optimization": opt,
        "simulation": sim,
        "ml_metrics": ml_meta["metrics"],
    }


def generate_csv_bytes(payload: Dict[str, Any]) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf)

    writer.writerow(["ThermaSense AI – Urban Heat Intelligence Report (CSV Export)"])
    writer.writerow(["City", payload["city"]["name"], "State", payload["city"]["state"], "Date", payload["date"]])
    writer.writerow(["Data Mode", payload["provenance"]["label"]])
    writer.writerow(["Disclaimer", payload["provenance"]["disclaimer"]])
    writer.writerow([])

    writer.writerow(["SECTION 1: CITY HEAT & VULNERABILITY BY ZONE"])
    writer.writerow([
        "Zone ID", "Zone Name", "Land Use", "LST (°C)", "Air Temp (°C)", "UHI (°C)",
        "NDVI", "NDBI", "Vegetation %", "Built-Up %", "Population Est.", "HVI Score",
        "Vulnerability Tier", "Hotspot Status"
    ])
    for z in payload["top_vulnerable_zones"]:
        writer.writerow([
            z["zone_id"], z["name"], z["land_use"], z["lst_c"], z["air_temp_c"], z["uhi_intensity_c"],
            z["ndvi"], z["ndbi"], z["vegetation_pct"], z["built_up_pct"], z["population_est"],
            z["hvi_score"], z["vulnerability_category"], z["hotspot_category"]
        ])

    writer.writerow([])
    writer.writerow(["SECTION 2: OR-TOOLS OPTIMIZED BUDGET ALLOCATION"])
    opt_p = payload["optimization"]["portfolio"]
    writer.writerow(["Budget (INR)", payload["optimization"]["request"]["budget_inr"], "Spent (INR)", opt_p["spent_inr"], "Remaining (INR)", opt_p["remaining_budget_inr"]])
    writer.writerow(["Objective", payload["optimization"]["request"]["objective"], "Estimated Target Zone Cooling (°C)", opt_p["estimated_target_zone_cooling_c"], "Population Benefiting", opt_p["population_benefiting"]])
    writer.writerow(["Zone", "Intervention", "Units", "Unit Label", "Cost (INR)", "Est. Cooling (°C)", "Feasibility", "Priority"])
    for item in opt_p["selected"]:
        writer.writerow([
            item["zone_name"], item["intervention_name"], item["scale_units"], item["unit_label"],
            item["estimated_cost_inr"], item["cooling_potential_c"], item["feasibility_score"], item["priority_level"]
        ])

    if payload.get("simulation"):
        s = payload["simulation"]["summary"]
        writer.writerow([])
        writer.writerow(["SECTION 3: COOLING INTERVENTION SIMULATOR ESTIMATES (±25% UNCERTAINTY)"])
        writer.writerow([
            "Before Avg LST (°C)", s["before_avg_lst_c"],
            "After Avg LST (°C)", s["after_avg_lst_c"],
            "Est. LST Reduction (°C)", s["estimated_lst_reduction_c"],
            "Hotspots Before", s["hotspots_before"],
            "Hotspots After", s["hotspots_after"],
            "Est. Cost (INR)", s["estimated_total_cost_inr"],
        ])

    return buf.getvalue().encode("utf-8")


def generate_pdf_bytes(payload: Dict[str, Any]) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        rightMargin=1.6 * cm,
        leftMargin=1.6 * cm,
        topMargin=1.6 * cm,
        bottomMargin=1.6 * cm,
        title=f"ThermaSense AI Report - {payload['city']['name']}",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "TS_Title",
        parent=styles["Heading1"],
        fontSize=18,
        textColor=colors.HexColor("#0F172A"),
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "TS_Sub",
        parent=styles["Normal"],
        fontSize=9.5,
        textColor=colors.HexColor("#475569"),
        spaceAfter=10,
    )
    h2_style = ParagraphStyle(
        "TS_H2",
        parent=styles["Heading2"],
        fontSize=12.5,
        textColor=colors.HexColor("#0D9488"),
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "TS_Body",
        parent=styles["Normal"],
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#1E293B"),
    )
    warn_style = ParagraphStyle(
        "TS_Warn",
        parent=styles["Normal"],
        fontSize=8.5,
        leading=12,
        textColor=colors.HexColor("#92400E"),
        backColor=colors.HexColor("#FEF3C7"),
        borderPadding=6,
    )

    story = []
    city = payload["city"]
    summary = payload["summary"]

    story.append(Paragraph(f"ThermaSense AI — Urban Heat Intelligence Briefing", title_style))
    story.append(
        Paragraph(
            f"<b>City:</b> {city['name']}, {city['state']} &nbsp;|&nbsp; "
            f"<b>Reference Period:</b> {payload['date']} &nbsp;|&nbsp; "
            f"<b>Generated:</b> {payload['generated_at_utc']} &nbsp;|&nbsp; "
            f"<b>Mode:</b> {payload['provenance']['label']}",
            subtitle_style,
        )
    )
    story.append(Paragraph(f"<b>Data Provenance & Scientific Notice:</b> {payload['provenance']['disclaimer']}", warn_style))
    story.append(Spacer(1, 10))

    # 1. Executive Summary KPI Table
    story.append(Paragraph("1. City Heat Intelligence Summary", h2_style))
    kpi_data = [
        ["Metric", "Value", "Metric", "Value"],
        ["Average Land Surface Temp (LST)", f"{summary['avg_lst_c']} °C", "Average 2m Air Temp (distinct)", f"{summary['avg_air_temp_c']} °C"],
        ["Peak Hotspot LST", f"{summary['max_lst_c']} °C", "Mean UHI Intensity", f"+{summary['avg_uhi_intensity_c']} °C"],
        ["Identified Heat Hotspots", f"{summary['hotspot_count']} / {summary['total_zones']} zones", "Vegetation Coverage", f"{summary['vegetation_coverage_pct']}%"],
        ["High-Risk Exposed Population", f"{summary['high_risk_population']:,}", "Critical Vulnerability Zones", str(summary["critical_vulnerability_zones"])],
    ]
    t_kpi = Table(kpi_data, colWidths=[5.1 * cm, 3.6 * cm, 5.1 * cm, 3.6 * cm])
    t_kpi.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#F8FAFC"), colors.white]),
        ("PADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(t_kpi)

    # 2. Top Hotspots & Vulnerable Zones
    story.append(Paragraph("2. Priority Heat Hotspots & Vulnerable Neighborhoods", h2_style))
    z_rows = [["Neighborhood", "Land Use", "LST (°C)", "NDVI", "HVI", "Risk Tier"]]
    for z in payload["top_vulnerable_zones"][:8]:
        z_rows.append([
            z["name"][:28],
            z["land_use"][:20],
            f"{z['lst_c']:.1f}",
            f"{z['ndvi']:.2f}",
            f"{z['hvi_score']:.2f}",
            z["vulnerability_category"],
        ])
    t_zones = Table(z_rows, colWidths=[5.2 * cm, 3.6 * cm, 2.0 * cm, 1.8 * cm, 1.8 * cm, 3.0 * cm])
    t_zones.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#134E4A")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F1F5F9")]),
        ("PADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(t_zones)

    # 3. Google OR-Tools Budget Optimization
    opt = payload["optimization"]
    port = opt["portfolio"]
    story.append(Paragraph("3. Budget-Based Cooling Optimization (Google OR-Tools MILP)", h2_style))
    story.append(
        Paragraph(
            f"<b>Budget Entered:</b> {_fmt_inr(opt['request']['budget_inr'])} &nbsp;|&nbsp; "
            f"<b>Objective:</b> {opt['request']['objective']} &nbsp;|&nbsp; "
            f"<b>Allocated:</b> {_fmt_inr(port['spent_inr'])} ({port['budget_utilization_pct']}%) &nbsp;|&nbsp; "
            f"<b>Remaining:</b> {_fmt_inr(port['remaining_budget_inr'])}<br/>"
            f"<b>Target-Zone Avg Cooling Estimate:</b> -{port['estimated_target_zone_cooling_c']} °C &nbsp;|&nbsp; "
            f"<b>Population Potentially Benefiting:</b> {port['population_benefiting']:,} &nbsp;|&nbsp; "
            f"<b>Cost-Effectiveness Score:</b> {port['cost_effectiveness_score']}/100",
            body_style,
        )
    )
    story.append(Spacer(1, 5))
    o_rows = [["Zone", "Intervention", "Est. Cost", "Cooling (°C)", "Feas."]]
    for item in port["selected"][:8]:
        o_rows.append([
            item["zone_name"][:26],
            item["intervention_name"][:26],
            _fmt_inr(item["estimated_cost_inr"]),
            f"-{item['cooling_potential_c']:.2f}",
            f"{item['feasibility_score']}%",
        ])
    t_opt = Table(o_rows, colWidths=[5.0 * cm, 5.2 * cm, 2.8 * cm, 2.4 * cm, 2.0 * cm])
    t_opt.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0369A1")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
        ("PADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(t_opt)

    # 4. Simulator Summary
    if payload.get("simulation"):
        sim_s = payload["simulation"]["summary"]
        story.append(Paragraph("4. Cooling Intervention Simulator Results (Empirical Estimates)", h2_style))
        story.append(
            Paragraph(
                f"<b>Before Avg LST:</b> {sim_s['before_avg_lst_c']} °C → <b>After Avg LST:</b> {sim_s['after_avg_lst_c']} °C "
                f"(<b>Estimated Reduction:</b> -{sim_s['estimated_lst_reduction_c']} °C, ±25% range: "
                f"-{sim_s['uncertainty_range_c'][0]} to -{sim_s['uncertainty_range_c'][1]} °C)<br/>"
                f"<b>Hotspots Reduced:</b> {sim_s['hotspots_before']} → {sim_s['hotspots_after']} zones &nbsp;|&nbsp; "
                f"<b>Estimated Scenario Cost:</b> {_fmt_inr(sim_s['estimated_total_cost_inr'])} &nbsp;|&nbsp; "
                f"<b>CO₂ Sequestration Est.:</b> {sim_s['co2_sequestration_tons_yr']} tons/yr",
                body_style,
            )
        )

    # 5. ML Model Metrics & Methodology
    m_temp = payload["ml_metrics"]["temporal_holdout"]["xgboost"]
    m_spat = payload["ml_metrics"]["spatial_holdout"]["xgboost"]
    story.append(Paragraph("5. Machine Learning Performance & Methodology", h2_style))
    story.append(
        Paragraph(
            f"<b>Model:</b> XGBoost Regressor + Quantile Q10/Q90 Uncertainty Bounds (vs Ridge Baseline).<br/>"
            f"<b>Temporal Holdout (2024–2025):</b> MAE = {m_temp['mae']} °C, RMSE = {m_temp['rmse']} °C, R² = {m_temp['r2']}.<br/>"
            f"<b>Spatial Holdout (20% Unseen Zones):</b> MAE = {m_spat['mae']} °C, RMSE = {m_spat['rmse']} °C, R² = {m_spat['r2']}.<br/>"
            f"<b>Vulnerability Formula:</b> {payload['vulnerability_methodology']['formula']}.<br/>"
            f"<b>Note:</b> Simulation cooling figures are empirical planning estimates and not scientifically guaranteed physical outcomes.",
            body_style,
        )
    )

    doc.build(story)
    return buf.getvalue()
