import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Flame,
  IndianRupee,
  Leaf,
  Thermometer,
  Users,
} from 'lucide-react';
import { useCity } from '../context/CityContext';
import { api } from '../services/api';
import { HeatmapSnapshot, RecommendationItem, ZoneData } from '../types/api';
import { StatCard } from '../components/ui/StatCard';
import { DemoModeBanner } from '../components/ui/DemoModeBanner';
import { UrbanHeatMap } from '../components/maps/UrbanHeatMap';
import { PlotlyChart } from '../components/charts/PlotlyChart';
import { formatINR, formatPopulation, getRiskBadgeClasses } from '../utils/formatters';

export const OverviewDashboardPage: React.FC = () => {
  const { selectedCityId, selectedDate } = useCity();
  const [snapshot, setSnapshot] = useState<HeatmapSnapshot | null>(null);
  const [historical, setHistorical] = useState<any[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [selectedZone, setSelectedZone] = useState<ZoneData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      api.getHeatmap(selectedCityId, selectedDate),
      api.getHistorical(selectedCityId, 2021, 2025),
      api.getRecommendations(selectedCityId, { date: selectedDate, sort_by: 'priority_score' }),
    ])
      .then(([snap, hist, recs]) => {
        if (!active) return;
        setSnapshot(snap);
        setHistorical(hist.series || []);
        setRecommendations((recs.recommendations || []).slice(0, 5));
        const hottest = [...(snap.zones || [])].sort((a, b) => b.lst_c - a.lst_c)[0] || null;
        setSelectedZone(hottest);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load city intelligence.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedCityId, selectedDate]);

  if (error) {
    return (
      <div className="ts-card rounded-2xl p-8 text-center border-red-500/30">
        <p className="text-red-400 font-semibold">Unable to load dashboard data</p>
        <p className="text-xs text-[#94A3B8] mt-1">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 ts-page-enter">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            {snapshot ? `${snapshot.city.name} Urban Heat Overview` : 'Urban Heat Overview'}
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-1">
            {snapshot
              ? `${snapshot.city.state}, ${snapshot.city.country} · ${snapshot.city.climate_zone} · Reference ${snapshot.date}`
              : 'Loading city thermal telemetry...'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/optimizer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#2DD4BF] text-[#080F14] hover:opacity-90 transition-opacity"
          >
            <IndianRupee className="w-3.5 h-3.5" />
            Optimize Cooling Budget
          </Link>
          <Link
            to="/explorer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#14232D] border border-slate-700 hover:border-[#38BDF8]/50 text-[#F1F5F9]"
          >
            Full Heatmap Explorer
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {snapshot && (
        <DemoModeBanner
          isDemo={snapshot.provenance.is_demo}
          label={snapshot.provenance.label}
          disclaimer={snapshot.provenance.disclaimer}
        />
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Avg Land Surface Temp (LST)"
          value={snapshot?.summary.avg_lst_c ?? 0}
          suffix="°C"
          decimals={1}
          icon={Thermometer}
          accent="orange"
          loading={loading}
          subtext={
            snapshot
              ? `2m Air Temp: ${snapshot.summary.avg_air_temp_c}°C · UHI +${snapshot.summary.avg_uhi_intensity_c}°C`
              : undefined
          }
        />
        <StatCard
          label="Identified Heat Hotspots"
          value={snapshot?.summary.hotspot_count ?? 0}
          decimals={0}
          suffix={snapshot ? ` / ${snapshot.summary.total_zones}` : ''}
          icon={Flame}
          accent="red"
          loading={loading}
          subtext={
            snapshot ? `Peak hotspot surface temp: ${snapshot.summary.max_lst_c}°C` : undefined
          }
        />
        <StatCard
          label="Vegetation Coverage"
          value={snapshot?.summary.vegetation_coverage_pct ?? 0}
          suffix="%"
          decimals={1}
          icon={Leaf}
          accent="emerald"
          loading={loading}
          subtext={
            snapshot
              ? `Built-up impervious cover: ${snapshot.summary.built_up_coverage_pct}%`
              : undefined
          }
        />
        <StatCard
          label="High-Risk Population"
          value={snapshot?.summary.high_risk_population ?? 0}
          formatter={(v) => formatPopulation(Math.round(v))}
          icon={Users}
          accent="sky"
          loading={loading}
          subtext={
            snapshot
              ? `${snapshot.summary.critical_vulnerability_zones} Critical HVI zones identified`
              : undefined
          }
        />
      </div>

      {/* Main Map + Selected Zone & Trend Row */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 ts-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-semibold text-base">Interactive City Heatmap</h2>
              <p className="text-xs text-[#94A3B8]">
                Click any urban zone to inspect thermal &amp; vulnerability metrics
              </p>
            </div>
            <Link
              to="/explorer"
              className="text-xs text-[#2DD4BF] hover:underline font-medium"
            >
              Layer Controls →
            </Link>
          </div>
          {loading || !snapshot ? (
            <div className="h-[400px] rounded-xl bg-[#101C24] animate-pulse" />
          ) : (
            <UrbanHeatMap
              center={[snapshot.city.center_lat, snapshot.city.center_lon]}
              zoom={snapshot.city.default_zoom}
              geojson={snapshot.geojson}
              heatGrid={snapshot.heat_grid}
              selectedZoneId={selectedZone?.zone_id}
              onSelectZone={setSelectedZone}
              activeLayer="heat"
              basemap="dark"
              heightClass="h-[400px]"
            />
          )}
        </div>

        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Selected Zone Quick Readout */}
          <div className="ts-card rounded-2xl p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#2DD4BF] font-semibold">
                  Selected Urban Zone
                </div>
                <h3 className="font-display text-lg font-bold mt-0.5">
                  {selectedZone ? selectedZone.name : 'Select a zone on map'}
                </h3>
              </div>
              {selectedZone && (
                <span
                  className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${getRiskBadgeClasses(
                    selectedZone.vulnerability_category
                  )}`}
                >
                  {selectedZone.vulnerability_category} HVI
                </span>
              )}
            </div>
            {selectedZone && (
              <div className="grid grid-cols-3 gap-3 mt-4 text-xs">
                <div className="p-2.5 rounded-xl bg-[#080F14]/80 border border-slate-800">
                  <div className="text-[#94A3B8]">Surface LST</div>
                  <div className="font-display text-lg font-bold text-orange-400">
                    {selectedZone.lst_c}°C
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#080F14]/80 border border-slate-800">
                  <div className="text-[#94A3B8]">2m Air Temp</div>
                  <div className="font-display text-lg font-bold text-[#38BDF8]">
                    {selectedZone.air_temp_c}°C
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#080F14]/80 border border-slate-800">
                  <div className="text-[#94A3B8]">NDVI / Veg</div>
                  <div className="font-display text-lg font-bold text-emerald-400">
                    {selectedZone.ndvi.toFixed(2)}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Historical Trend Chart */}
          <div className="ts-card rounded-2xl p-5 flex-1">
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-display font-semibold text-base">
                5-Year Temperature Trajectory (LST vs 2m Air)
              </h3>
              <Link to="/predictions" className="text-xs text-[#38BDF8] hover:underline">
                ML Forecast →
              </Link>
            </div>
            <PlotlyChart
              height={240}
              data={[
                {
                  x: historical.map((d) => d.date),
                  y: historical.map((d) => d.mean_lst_c),
                  type: 'scatter',
                  mode: 'lines',
                  name: 'Mean LST (°C)',
                  line: { color: '#F97316', width: 2.2 },
                },
                {
                  x: historical.map((d) => d.date),
                  y: historical.map((d) => d.mean_air_temp_c),
                  type: 'scatter',
                  mode: 'lines',
                  name: '2m Air Temp (°C)',
                  line: { color: '#38BDF8', width: 1.8, dash: 'dot' },
                },
              ]}
              layout={{
                yaxis: { title: '°C' },
                margin: { t: 10, r: 12, b: 36, l: 42 },
              }}
            />
          </div>
        </div>
      </div>

      {/* Priority Cooling Recommendations */}
      <div className="ts-card rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display font-semibold text-lg">
              Priority Cooling Intervention Recommendations
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Top environmentally matched interventions ranked by heat severity, vulnerability &amp; feasibility
            </p>
          </div>
          <Link
            to="/recommendations"
            className="text-xs font-semibold text-[#2DD4BF] hover:underline"
          >
            View All Recommendations →
          </Link>
        </div>

        <div className="grid md:grid-cols-2 xl:grid-cols-5 gap-3.5">
          {recommendations.map((rec) => (
            <div
              key={rec.recommendation_id}
              className="rounded-xl bg-[#0D1820] border border-slate-800 hover:border-[#2DD4BF]/40 p-4 flex flex-col justify-between transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${getRiskBadgeClasses(
                      rec.priority_level
                    )}`}
                  >
                    {rec.priority_level}
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-400">
                    -{rec.cooling_potential_c}°C
                  </span>
                </div>
                <div className="font-display font-semibold text-sm text-[#F1F5F9]">
                  {rec.intervention_name}
                </div>
                <div className="text-xs text-[#38BDF8] mt-0.5">{rec.zone_name}</div>
                <p className="text-[11px] text-[#94A3B8] mt-2 line-clamp-3 leading-relaxed">
                  {rec.explanation}
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                <span className="text-[#94A3B8]">Est. Cost</span>
                <span className="font-semibold text-[#F1F5F9]">
                  {formatINR(rec.estimated_cost_inr)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
