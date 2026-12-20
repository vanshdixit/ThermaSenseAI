import React, { useEffect, useState } from 'react';
import { Filter, Leaf, MapPin, Sparkles, CheckCircle2 } from 'lucide-react';
import { useCity } from '../context/CityContext';
import { api } from '../services/api';
import { HeatmapSnapshot, RecommendationItem } from '../types/api';
import { UrbanHeatMap } from '../components/maps/UrbanHeatMap';
import { PlotlyChart } from '../components/charts/PlotlyChart';
import { DemoModeBanner } from '../components/ui/DemoModeBanner';
import { formatINR, formatPopulation, getRiskBadgeClasses } from '../utils/formatters';

const INTERVENTION_FILTERS = [
  { id: 'all', label: 'All Interventions' },
  { id: 'reflective_cool_roof', label: 'Reflective / Cool Roofs' },
  { id: 'tree_plantation', label: 'Tree Plantation' },
  { id: 'green_roof', label: 'Green Roofs' },
  { id: 'cool_pavement', label: 'Cool Pavements' },
  { id: 'urban_green_space', label: 'Urban Green Spaces' },
  { id: 'shade_infrastructure', label: 'Shade Infrastructure' },
];

export const RecommendationsPage: React.FC = () => {
  const { selectedCityId, selectedDate } = useCity();
  const [interventionType, setInterventionType] = useState('all');
  const [priorityLevel, setPriorityLevel] = useState('all');
  const [sortBy, setSortBy] = useState('priority_score');
  const [recData, setRecData] = useState<any | null>(null);
  const [snapshot, setSnapshot] = useState<HeatmapSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.getRecommendations(selectedCityId, {
        date: selectedDate,
        intervention_type: interventionType,
        priority_level: priorityLevel,
        sort_by: sortBy,
      }),
      api.getHeatmap(selectedCityId, selectedDate),
    ])
      .then(([recs, snap]) => {
        if (!active) return;
        setRecData(recs);
        setSnapshot(snap);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedCityId, selectedDate, interventionType, priorityLevel, sortBy]);

  const recs: RecommendationItem[] = recData?.recommendations || [];
  const catSummary = recData?.category_summary || [];

  return (
    <div className="space-y-6 ts-page-enter">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold">
          Intelligent Cooling Recommendations
        </h1>
        <p className="text-xs sm:text-sm text-[#94A3B8] mt-1">
          Deterministic, evidence-grounded cooling strategies matched to each hotspot&apos;s land-use, roof inventory, vegetation deficit, and vulnerability
        </p>
      </div>

      {recData && (
        <DemoModeBanner
          isDemo={recData.provenance.is_demo}
          label={recData.provenance.label}
          disclaimer={recData.provenance.disclaimer}
        />
      )}

      {/* Filter & Sort Controls */}
      <div className="ts-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#94A3B8] flex items-center gap-1.5 mr-1">
            <Filter className="w-3.5 h-3.5 text-[#2DD4BF]" /> Filter:
          </span>
          <select
            value={interventionType}
            onChange={(e) => setInterventionType(e.target.value)}
            aria-label="Filter by intervention type"
            className="px-3 py-1.5 rounded-xl bg-[#080F14] border border-slate-700 text-xs text-[#F1F5F9]"
          >
            {INTERVENTION_FILTERS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>

          <select
            value={priorityLevel}
            onChange={(e) => setPriorityLevel(e.target.value)}
            aria-label="Filter by priority"
            className="px-3 py-1.5 rounded-xl bg-[#080F14] border border-slate-700 text-xs text-[#F1F5F9]"
          >
            <option value="all">All Priorities</option>
            <option value="Critical">Critical Priority</option>
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
          </select>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="text-[#94A3B8]">
            Showing <b className="text-[#F1F5F9]">{recs.length}</b> recommendations
          </span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort recommendations"
            className="px-3 py-1.5 rounded-xl bg-[#080F14] border border-slate-700 text-xs text-[#F1F5F9]"
          >
            <option value="priority_score">Sort: Priority Rank</option>
            <option value="cooling_potential_c">Sort: Highest Cooling (°C)</option>
            <option value="cost_effectiveness">Sort: Best Cost-Effectiveness</option>
            <option value="estimated_cost_inr">Sort: Lowest Cost (INR)</option>
            <option value="feasibility_score">Sort: Highest Feasibility</option>
          </select>
        </div>
      </div>

      {/* Map + Cost vs Cooling Comparison Chart */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 ts-card rounded-2xl p-4 space-y-2.5">
          <div>
            <h2 className="font-display font-semibold text-base">
              Spatial Intervention Site Map
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Pins indicate priority cooling intervention sites overlaid on city thermal intensity
            </p>
          </div>
          {loading || !snapshot ? (
            <div className="h-[360px] rounded-xl bg-[#101C24] animate-pulse" />
          ) : (
            <UrbanHeatMap
              center={[snapshot.city.center_lat, snapshot.city.center_lon]}
              zoom={snapshot.city.default_zoom}
              geojson={snapshot.geojson}
              markers={recs}
              activeLayer="heat"
              basemap="dark"
              heightClass="h-[360px]"
            />
          )}
        </div>

        <div className="lg:col-span-5 ts-card rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <h2 className="font-display font-semibold text-base">
              Cost vs. Cooling Potential by Category
            </h2>
            <p className="text-xs text-[#94A3B8] mb-2">
              Average project cooling (°C LST) vs. feasibility across intervention types
            </p>
          </div>
          <PlotlyChart
            height={320}
            data={[
              {
                type: 'bar',
                name: 'Avg Cooling (°C)',
                x: catSummary.map((c: any) => c.intervention_name.split(' (')[0]),
                y: catSummary.map((c: any) => c.avg_cooling_c),
                marker: { color: '#2DD4BF' },
              },
              {
                type: 'scatter',
                mode: 'lines+markers',
                name: 'Avg Feasibility (%)',
                yaxis: 'y2',
                x: catSummary.map((c: any) => c.intervention_name.split(' (')[0]),
                y: catSummary.map((c: any) => c.avg_feasibility),
                line: { color: '#38BDF8', width: 2 },
                marker: { size: 7 },
              },
            ]}
            layout={{
              margin: { t: 14, r: 44, b: 82, l: 42 },
              xaxis: { tickangle: -22 },
              yaxis: { title: 'Cooling (°C)' },
              yaxis2: {
                title: 'Feasibility (%)',
                overlaying: 'y',
                side: 'right',
                range: [0, 100],
                gridcolor: 'transparent',
              },
            }}
          />
        </div>
      </div>

      {/* Detailed Recommendation Cards */}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {loading
          ? Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="ts-card rounded-2xl p-5 h-64 animate-pulse" />
            ))
          : recs.map((rec) => (
              <div
                key={rec.recommendation_id}
                className="ts-card ts-card-hover rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#2DD4BF]">
                        {rec.category}
                      </span>
                      <h3 className="font-display font-bold text-base text-[#F1F5F9] mt-0.5">
                        {rec.intervention_name}
                      </h3>
                      <div className="flex items-center gap-1.5 text-xs text-[#38BDF8] mt-1">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {rec.zone_name} ({rec.land_use})
                        </span>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] px-2.5 py-0.5 rounded-full font-semibold shrink-0 ${getRiskBadgeClasses(
                        rec.priority_level
                      )}`}
                    >
                      {rec.priority_level}
                    </span>
                  </div>

                  {/* Key Metrics Strip */}
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-[#080F14]/80 border border-slate-800">
                      <div className="text-[10px] text-[#94A3B8]">Est. Cost</div>
                      <div className="font-display font-bold text-sm text-[#F1F5F9]">
                        {formatINR(rec.estimated_cost_inr)}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#080F14]/80 border border-slate-800">
                      <div className="text-[10px] text-[#94A3B8]">Est. Cooling</div>
                      <div className="font-display font-bold text-sm text-emerald-400">
                        -{rec.cooling_potential_c}°C
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#080F14]/80 border border-slate-800">
                      <div className="text-[10px] text-[#94A3B8]">Feasibility</div>
                      <div className="font-display font-bold text-sm text-[#38BDF8]">
                        {rec.feasibility_score}%
                      </div>
                    </div>
                  </div>

                  {/* Grounded Environmental Explanation */}
                  <div className="rounded-xl bg-[#0D1820] border border-slate-800/80 p-3 text-xs text-[#CBD5E1] leading-relaxed">
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#2DD4BF] mb-1">
                      <Sparkles className="w-3 h-3" /> Why Recommended
                    </div>
                    {rec.explanation}
                  </div>
                </div>

                {/* Co-benefits Footer */}
                <div className="pt-3 border-t border-slate-800/80 space-y-1.5 text-[11px] text-[#94A3B8]">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Leaf className="w-3.5 h-3.5 text-emerald-400" />
                      Scale: <b className="text-[#F1F5F9]">{rec.scale_units.toLocaleString('en-IN')} {rec.unit_label}</b>
                    </span>
                    <span>
                      Reach: <b className="text-[#F1F5F9]">{formatPopulation(rec.population_benefiting)}</b>
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                      CO₂: {rec.environmental_benefits.co2_reduction_tons_yr} t/yr · Energy: {rec.environmental_benefits.energy_savings_mwh_yr} MWh/yr
                    </span>
                  </div>
                </div>
              </div>
            ))}
      </div>
    </div>
  );
};
