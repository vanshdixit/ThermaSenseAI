import React, { useEffect, useState } from 'react';
import { AlertTriangle, Brain, Flame, Info, Thermometer, TrendingUp } from 'lucide-react';
import { useCity } from '../context/CityContext';
import { api } from '../services/api';
import { StatCard } from '../components/ui/StatCard';
import { DemoModeBanner } from '../components/ui/DemoModeBanner';
import { PlotlyChart } from '../components/charts/PlotlyChart';
import { UrbanHeatMap } from '../components/maps/UrbanHeatMap';
import { getRiskBadgeClasses } from '../utils/formatters';

export const HeatPredictionPage: React.FC = () => {
  const { selectedCityId, selectedCity } = useCity();
  const [targetYear, setTargetYear] = useState<number>(2027);
  const [targetMonth, setTargetMonth] = useState<number>(5);
  const [horizonMonths, setHorizonMonths] = useState<number>(24);
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getPredictions(selectedCityId, horizonMonths, targetYear, targetMonth)
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedCityId, horizonMonths, targetYear, targetMonth]);

  const hist = data?.historical_series || [];
  const fc = data?.forecast_series || [];
  const tempXgb = data?.model_metrics?.temporal_holdout?.xgboost;
  const tempRidge = data?.model_metrics?.temporal_holdout?.baseline_ridge;
  const spatXgb = data?.model_metrics?.spatial_holdout?.xgboost;
  const featImps = data?.feature_importances || [];

  return (
    <div className="space-y-6 ts-page-enter">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            AI-Powered Heat Prediction
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-1">
            XGBoost spatiotemporal regression with Q10–Q90 quantile uncertainty bands forecasting future urban heat risk
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#101C24] border border-slate-700/70">
            <span className="text-[#94A3B8]">Forecast Year:</span>
            <select
              value={targetYear}
              onChange={(e) => setTargetYear(Number(e.target.value))}
              className="bg-transparent text-[#F1F5F9] font-semibold focus:outline-none"
            >
              {[2026, 2027, 2028, 2029, 2030].map((y) => (
                <option key={y} value={y} className="bg-[#101C24]">
                  {y}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#101C24] border border-slate-700/70">
            <span className="text-[#94A3B8]">Month:</span>
            <select
              value={targetMonth}
              onChange={(e) => setTargetMonth(Number(e.target.value))}
              className="bg-transparent text-[#F1F5F9] font-semibold focus:outline-none"
            >
              {[
                [4, 'April (Pre-Peak)'],
                [5, 'May (Peak Summer)'],
                [6, 'June (Late Summer)'],
                [10, 'October (Post-Monsoon)'],
                [1, 'January (Winter)'],
              ].map(([m, label]) => (
                <option key={m} value={m} className="bg-[#101C24]">
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#101C24] border border-slate-700/70">
            <span className="text-[#94A3B8]">Horizon:</span>
            <select
              value={horizonMonths}
              onChange={(e) => setHorizonMonths(Number(e.target.value))}
              className="bg-transparent text-[#F1F5F9] font-semibold focus:outline-none"
            >
              <option value={12} className="bg-[#101C24]">12 Months</option>
              <option value={24} className="bg-[#101C24]">24 Months</option>
              <option value={36} className="bg-[#101C24]">36 Months</option>
            </select>
          </label>
        </div>
      </div>

      {data && (
        <DemoModeBanner
          isDemo={data.provenance.is_demo}
          label={data.provenance.label}
          disclaimer={data.provenance.disclaimer}
        />
      )}

      {/* Surface vs Air Temperature Distinction Callout */}
      <div className="rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/30 px-4 py-3 flex items-start gap-3 text-xs text-sky-100">
        <Info className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-[#38BDF8]">
            Land Surface Temperature (LST) ≠ 2m Ambient Air Temperature:
          </span>{' '}
          {data?.surface_vs_air_note ||
            'Thermal satellites measure urban surface skin temperature, which is typically 4°C–10°C higher than shaded 2-meter air temperature.'}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label={`Projected Avg LST (${data?.target_date || ''})`}
          value={data?.summary?.projected_avg_lst_c ?? 0}
          suffix="°C"
          icon={Thermometer}
          accent="orange"
          loading={loading}
          subtext={
            data
              ? `2m Air Temp Forecast: ${data.summary.projected_avg_air_c}°C (Δ ${
                  data.summary.projected_warming_vs_2025_c >= 0 ? '+' : ''
                }${data.summary.projected_warming_vs_2025_c}°C vs 2025)`
              : undefined
          }
        />
        <StatCard
          label="Projected Future Hotspots"
          value={data?.summary?.future_hotspot_count ?? 0}
          decimals={0}
          suffix=" zones"
          icon={Flame}
          accent="red"
          loading={loading}
          subtext={
            data ? `${data.summary.emerging_hotspot_count} newly emerging hotspots flagged` : undefined
          }
        />
        <StatCard
          label="XGBoost Temporal MAE / R²"
          value={tempXgb?.mae ?? 0}
          decimals={3}
          suffix="°C"
          icon={Brain}
          accent="teal"
          loading={loading}
          subtext={
            tempXgb
              ? `RMSE: ${tempXgb.rmse}°C · R²: ${tempXgb.r2} (Ridge MAE: ${tempRidge?.mae}°C)`
              : undefined
          }
        />
        <StatCard
          label="80% Prediction Uncertainty"
          value={data?.summary?.mean_uncertainty_half_width_c ?? 0}
          prefix="±"
          suffix="°C"
          decimals={2}
          icon={TrendingUp}
          accent="sky"
          loading={loading}
          subtext={
            data
              ? `Empirical Q10–Q90 coverage: ${(
                  data.model_metrics.temporal_holdout.interval_80_empirical_coverage * 100
                ).toFixed(1)}%`
              : undefined
          }
        />
      </div>

      {/* Historical vs Predicted Trend Chart with Uncertainty Band */}
      <div className="ts-card rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
          <div>
            <h2 className="font-display font-semibold text-lg">
              Historical vs. Predicted Temperature Trajectory (with 80% Uncertainty Band)
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Solid orange = Observed LST · Solid teal = XGBoost Forecast LST · Shaded teal = Q10–Q90 uncertainty · Dashed sky = 2m Air Temp
            </p>
          </div>
        </div>
        {loading ? (
          <div className="h-[340px] rounded-xl bg-[#101C24] animate-pulse" />
        ) : (
          <PlotlyChart
            height={340}
            data={[
              {
                x: hist.map((d: any) => d.date),
                y: hist.map((d: any) => d.mean_lst_c),
                type: 'scatter',
                mode: 'lines',
                name: 'Historical LST (°C)',
                line: { color: '#F97316', width: 2.2 },
              },
              {
                x: hist.map((d: any) => d.date),
                y: hist.map((d: any) => d.mean_air_temp_c),
                type: 'scatter',
                mode: 'lines',
                name: 'Historical 2m Air Temp (°C)',
                line: { color: '#38BDF8', width: 1.5, dash: 'dot' },
              },
              {
                x: [
                  ...fc.map((d: any) => d.date),
                  ...[...fc].reverse().map((d: any) => d.date),
                ],
                y: [
                  ...fc.map((d: any) => d.lst_upper_80_c),
                  ...[...fc].reverse().map((d: any) => d.lst_lower_80_c),
                ],
                fill: 'toself',
                fillcolor: 'rgba(45, 212, 191, 0.16)',
                line: { color: 'transparent' },
                type: 'scatter',
                name: '80% Uncertainty Band (Q10–Q90)',
                hoverinfo: 'skip',
              },
              {
                x: fc.map((d: any) => d.date),
                y: fc.map((d: any) => d.predicted_lst_c),
                type: 'scatter',
                mode: 'lines+markers',
                name: 'XGBoost Predicted LST (°C)',
                line: { color: '#2DD4BF', width: 2.5 },
                marker: { size: 4 },
              },
              {
                x: fc.map((d: any) => d.date),
                y: fc.map((d: any) => d.predicted_air_temp_c),
                type: 'scatter',
                mode: 'lines',
                name: 'Projected 2m Air Temp (°C)',
                line: { color: '#7DD3FC', width: 1.8, dash: 'dash' },
              },
            ]}
            layout={{
              yaxis: { title: 'Temperature (°C)' },
              xaxis: { title: 'Month' },
            }}
          />
        )}
      </div>

      {/* Predicted Hotspot Map + Feature Importances & Model Validation */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 ts-card rounded-2xl p-4 space-y-3">
          <div>
            <h2 className="font-display font-semibold text-base">
              Predicted Hotspot Risk Map ({data?.target_date})
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Blue-ringed zones highlight newly emerging hotspots projected to cross critical heat thresholds
            </p>
          </div>
          {loading || !selectedCity || !data ? (
            <div className="h-[400px] rounded-xl bg-[#101C24] animate-pulse" />
          ) : (
            <UrbanHeatMap
              center={[selectedCity.center_lat, selectedCity.center_lon]}
              zoom={selectedCity.default_zoom}
              predictionOverlay={data.zone_predictions}
              activeLayer="heat"
              basemap="dark"
              heightClass="h-[400px]"
            />
          )}
        </div>

        <div className="lg:col-span-5 space-y-5">
          {/* Feature Importance Chart */}
          <div className="ts-card rounded-2xl p-5">
            <h3 className="font-display font-semibold text-base mb-1">
              XGBoost Feature Importance
            </h3>
            <p className="text-xs text-[#94A3B8] mb-2">
              Top biophysical &amp; seasonal drivers governing LST predictions
            </p>
            <PlotlyChart
              height={240}
              data={[
                {
                  type: 'bar',
                  orientation: 'h',
                  x: [...featImps].slice(0, 8).reverse().map((f: any) => +(f.importance * 100).toFixed(1)),
                  y: [...featImps].slice(0, 8).reverse().map((f: any) => f.label),
                  marker: { color: '#2DD4BF' },
                  hovertemplate: '%{y}: %{x}%<extra></extra>',
                },
              ]}
              layout={{
                margin: { t: 8, r: 16, b: 30, l: 175 },
                xaxis: { title: 'Relative Importance (%)' },
              }}
            />
          </div>

          {/* Leak-Free Validation Table */}
          <div className="ts-card rounded-2xl p-5">
            <h3 className="font-display font-semibold text-base mb-3">
              Leak-Free Spatiotemporal Validation
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[#94A3B8] border-b border-slate-800">
                  <tr>
                    <th className="py-1.5">Evaluation Split</th>
                    <th className="py-1.5">Model</th>
                    <th className="py-1.5">MAE</th>
                    <th className="py-1.5">RMSE</th>
                    <th className="py-1.5">R²</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {tempXgb && (
                    <tr>
                      <td className="py-2 text-[#94A3B8]">Temporal (2024–25)</td>
                      <td className="py-2 font-semibold text-[#2DD4BF]">XGBoost</td>
                      <td className="py-2">{tempXgb.mae}°C</td>
                      <td className="py-2">{tempXgb.rmse}°C</td>
                      <td className="py-2 font-semibold">{tempXgb.r2}</td>
                    </tr>
                  )}
                  {tempRidge && (
                    <tr>
                      <td className="py-2 text-[#94A3B8]">Temporal (2024–25)</td>
                      <td className="py-2 text-[#F1F5F9]">Ridge Baseline</td>
                      <td className="py-2">{tempRidge.mae}°C</td>
                      <td className="py-2">{tempRidge.rmse}°C</td>
                      <td className="py-2">{tempRidge.r2}</td>
                    </tr>
                  )}
                  {spatXgb && (
                    <tr>
                      <td className="py-2 text-[#94A3B8]">Spatial (20% Unseen)</td>
                      <td className="py-2 font-semibold text-[#38BDF8]">XGBoost</td>
                      <td className="py-2">{spatXgb.mae}°C</td>
                      <td className="py-2">{spatXgb.rmse}°C</td>
                      <td className="py-2 font-semibold">{spatXgb.r2}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Zone Forecast Table + Limitations */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 ts-card rounded-2xl p-5">
          <h3 className="font-display font-semibold text-lg mb-3">
            Neighborhood Forecast &amp; Prediction Intervals ({data?.target_date})
          </h3>
          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-xs text-left">
              <thead className="sticky top-0 bg-[#14232D] text-[#94A3B8] border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Neighborhood</th>
                  <th className="py-2 px-2">2025 LST</th>
                  <th className="py-2 px-2">Predicted LST</th>
                  <th className="py-2 px-2">80% Interval</th>
                  <th className="py-2 px-2">2m Air Est.</th>
                  <th className="py-2 pl-2">Risk Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {(data?.zone_predictions || []).map((z: any) => (
                  <tr key={z.zone_id} className="hover:bg-slate-800/30">
                    <td className="py-2 pr-3 font-medium text-[#F1F5F9]">
                      {z.name}
                      <span className="block text-[10px] text-[#94A3B8]">{z.land_use}</span>
                    </td>
                    <td className="py-2 px-2 text-[#94A3B8]">{z.baseline_2025_lst_c}°C</td>
                    <td className="py-2 px-2 font-semibold text-orange-400">
                      {z.predicted_lst_c}°C
                    </td>
                    <td className="py-2 px-2 text-[#2DD4BF]">
                      [{z.lst_lower_80_c}° – {z.lst_upper_80_c}°]
                    </td>
                    <td className="py-2 px-2 text-[#38BDF8]">{z.predicted_air_temp_c}°C</td>
                    <td className="py-2 pl-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getRiskBadgeClasses(
                          z.risk_tier
                        )}`}
                      >
                        {z.risk_tier}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4 ts-card rounded-2xl p-5 border-amber-500/25">
          <div className="flex items-center gap-2 text-amber-300 font-display font-semibold text-base mb-3">
            <AlertTriangle className="w-4 h-4" />
            Model Limitations &amp; Caveats
          </div>
          <ul className="space-y-2.5 text-xs text-[#94A3B8] leading-relaxed">
            {(data?.model_info?.limitations || []).map((lim: string, i: number) => (
              <li key={i} className="flex gap-2">
                <span className="text-amber-400 font-bold">•</span>
                <span>{lim}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
