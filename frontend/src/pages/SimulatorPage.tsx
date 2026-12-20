import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Flame,
  IndianRupee,
  RotateCcw,
  Thermometer,
  Trash2,
  Users,
} from 'lucide-react';
import { useCity } from '../context/CityContext';
import { api } from '../services/api';
import { SavedScenarioItem } from '../types/api';
import { StatCard } from '../components/ui/StatCard';
import { DemoModeBanner } from '../components/ui/DemoModeBanner';
import { CompareHeatMap } from '../components/maps/CompareHeatMap';
import { PlotlyChart } from '../components/charts/PlotlyChart';
import { formatINR, formatPopulation } from '../utils/formatters';

export const SimulatorPage: React.FC = () => {
  const { selectedCityId, selectedDate } = useCity();

  const [treesPlanted, setTreesPlanted] = useState(35_000);
  const [vegIncreasePct, setVegIncreasePct] = useState(10);
  const [greenRoofPct, setGreenRoofPct] = useState(18);
  const [reflectiveRoofPct, setReflectiveRoofPct] = useState(35);
  const [coolPavementPct, setCoolPavementPct] = useState(20);

  const [simResult, setSimResult] = useState<any | null>(null);
  const [savedScenarios, setSavedScenarios] = useState<SavedScenarioItem[]>([]);
  const [scenarioName, setScenarioName] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshSaved = () => {
    api
      .listScenarios(selectedCityId)
      .then((res) => setSavedScenarios(res.scenarios || []))
      .catch(() => {});
  };

  useEffect(() => {
    refreshSaved();
  }, [selectedCityId]);

  // Debounced live empirical simulation call
  useEffect(() => {
    const timer = setTimeout(() => {
      api
        .runSimulation({
          city_id: selectedCityId,
          date: selectedDate,
          trees_planted: treesPlanted,
          vegetation_increase_pct: vegIncreasePct,
          green_roof_pct: greenRoofPct,
          reflective_roof_pct: reflectiveRoofPct,
          cool_pavement_pct: coolPavementPct,
        })
        .then((res) => setSimResult(res))
        .finally(() => setLoading(false));
    }, 180);

    return () => clearTimeout(timer);
  }, [
    selectedCityId,
    selectedDate,
    treesPlanted,
    vegIncreasePct,
    greenRoofPct,
    reflectiveRoofPct,
    coolPavementPct,
  ]);

  const handleSaveScenario = () => {
    const label = scenarioName.trim() || `${selectedCityId.toUpperCase()} Scenario ${savedScenarios.length + 1}`;
    setSaving(true);
    api
      .saveScenario({
        name: label,
        city_id: selectedCityId,
        date: selectedDate,
        trees_planted: treesPlanted,
        vegetation_increase_pct: vegIncreasePct,
        green_roof_pct: greenRoofPct,
        reflective_roof_pct: reflectiveRoofPct,
        cool_pavement_pct: coolPavementPct,
      })
      .then(() => {
        setScenarioName('');
        refreshSaved();
      })
      .finally(() => setSaving(false));
  };

  const handleDeleteScenario = (id: number) => {
    api.deleteScenario(id).then(refreshSaved);
  };

  const handleLoadScenario = (sc: SavedScenarioItem) => {
    setTreesPlanted(sc.trees_planted);
    setVegIncreasePct(sc.vegetation_increase_pct);
    setGreenRoofPct(sc.green_roof_pct);
    setReflectiveRoofPct(sc.reflective_roof_pct);
    setCoolPavementPct(sc.cool_pavement_pct);
  };

  const resetDefaults = () => {
    setTreesPlanted(25_000);
    setVegIncreasePct(8);
    setGreenRoofPct(15);
    setReflectiveRoofPct(30);
    setCoolPavementPct(15);
  };

  const summary = simResult?.summary;
  const comparisons = simResult?.zone_comparisons || [];
  const costBreakdown = simResult?.cost_breakdown || [];

  return (
    <div className="space-y-6 ts-page-enter">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            Cooling Intervention Simulator
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-1">
            Interactive empirical scenario sandbox — adjust sustainability levers and drag the map slider to preview estimated cooling impact
          </p>
        </div>
        <button
          onClick={resetDefaults}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#101C24] border border-slate-700 hover:border-[#2DD4BF]/50 text-[#94A3B8] hover:text-white self-start"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset Baseline Sliders
        </button>
      </div>

      {/* Explicit Estimate & Uncertainty Notice */}
      <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 px-4 py-3 flex items-start gap-3 text-xs text-amber-100">
        <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-amber-300">
            Transparent Empirical Estimates (±25% Uncertainty):
          </span>{' '}
          Outputs below are modeled statistical estimates using documented urban climatology
          response curves with saturation limits—not scientifically guaranteed physical outcomes.
        </div>
      </div>

      {simResult && (
        <DemoModeBanner
          isDemo={simResult.provenance.is_demo}
          label={simResult.provenance.label}
          disclaimer={simResult.provenance.disclaimer}
        />
      )}

      {/* KPI Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Estimated LST Reduction"
          value={summary?.estimated_lst_reduction_c ?? 0}
          prefix="-"
          suffix="°C"
          decimals={2}
          icon={Thermometer}
          accent="teal"
          loading={loading}
          subtext={
            summary
              ? `±25% Range: -${summary.uncertainty_range_c[0]}° to -${summary.uncertainty_range_c[1]}°C · Air Est: -${summary.estimated_air_temp_relief_c}°C`
              : undefined
          }
        />
        <StatCard
          label="Hotspot Reduction"
          value={summary?.hotspot_reduction_count ?? 0}
          decimals={0}
          suffix=" zones"
          icon={Flame}
          accent="emerald"
          loading={loading}
          subtext={
            summary
              ? `Hotspots: ${summary.hotspots_before} → ${summary.hotspots_after} (${summary.hotspot_coverage_before_pct}% → ${summary.hotspot_coverage_after_pct}%)`
              : undefined
          }
        />
        <StatCard
          label="Estimated Scenario Cost"
          value={summary?.estimated_total_cost_inr ?? 0}
          formatter={(v) => formatINR(v)}
          icon={IndianRupee}
          accent="orange"
          loading={loading}
          subtext={
            summary ? `CO₂ Sequestration Est: ${summary.co2_sequestration_tons_yr} t/yr` : undefined
          }
        />
        <StatCard
          label="Population Benefiting"
          value={summary?.population_benefiting ?? 0}
          formatter={(v) => formatPopulation(Math.round(v))}
          icon={Users}
          accent="sky"
          loading={loading}
          subtext={
            summary
              ? `Before: ${summary.before_avg_lst_c}°C → After: ${summary.after_avg_lst_c}°C`
              : undefined
          }
        />
      </div>

      {/* Main Controls + Interactive Before/After Comparison Map */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Left Sliders */}
        <div className="lg:col-span-4 ts-card rounded-2xl p-5 space-y-5">
          <div>
            <h2 className="font-display font-semibold text-base">Intervention Levers</h2>
            <p className="text-xs text-[#94A3B8]">
              Adjust coverage levels to simulate city-wide thermal impact
            </p>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <div className="flex justify-between mb-1.5">
                <span className="text-[#CBD5E1] font-medium">Trees Planted (Native Canopy)</span>
                <span className="font-display font-bold text-[#2DD4BF]">
                  {treesPlanted.toLocaleString('en-IN')}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={200_000}
                step={5_000}
                value={treesPlanted}
                onChange={(e) => setTreesPlanted(Number(e.target.value))}
                className="w-full ts-slider"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1.5">
                <span className="text-[#CBD5E1] font-medium">Urban Vegetation Increase</span>
                <span className="font-display font-bold text-emerald-400">+{vegIncreasePct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={35}
                step={1}
                value={vegIncreasePct}
                onChange={(e) => setVegIncreasePct(Number(e.target.value))}
                className="w-full ts-slider"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1.5">
                <span className="text-[#CBD5E1] font-medium">Green Roof Coverage</span>
                <span className="font-display font-bold text-emerald-300">{greenRoofPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                step={2}
                value={greenRoofPct}
                onChange={(e) => setGreenRoofPct(Number(e.target.value))}
                className="w-full ts-slider"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1.5">
                <span className="text-[#CBD5E1] font-medium">Reflective / Cool Roof Coverage</span>
                <span className="font-display font-bold text-[#38BDF8]">{reflectiveRoofPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={80}
                step={2}
                value={reflectiveRoofPct}
                onChange={(e) => setReflectiveRoofPct(Number(e.target.value))}
                className="w-full ts-slider"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1.5">
                <span className="text-[#CBD5E1] font-medium">Cool Pavement Coverage</span>
                <span className="font-display font-bold text-amber-300">{coolPavementPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                step={2}
                value={coolPavementPct}
                onChange={(e) => setCoolPavementPct(Number(e.target.value))}
                className="w-full ts-slider"
              />
            </div>
          </div>

          {/* Save Scenario Form */}
          <div className="pt-4 border-t border-slate-800 space-y-2.5">
            <label className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider">
              Save Scenario for Comparison
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                placeholder="e.g., Indore Cool Roofs 2027"
                className="flex-1 px-3 py-2 rounded-xl bg-[#080F14] border border-slate-700 text-xs text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#2DD4BF]"
              />
              <button
                onClick={handleSaveScenario}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#2DD4BF] text-[#080F14] hover:opacity-90 disabled:opacity-60"
              >
                <Bookmark className="w-3.5 h-3.5" />
                {saving ? 'Saving' : 'Save'}
              </button>
            </div>
          </div>
        </div>

        {/* Right Interactive Before/After Map Slider */}
        <div className="lg:col-span-8 ts-card rounded-2xl p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <div>
              <h2 className="font-display font-semibold text-base">
                Before-and-After Thermal Map Comparison Slider
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Drag the vertical teal handle left or right to visually compare baseline vs. simulated cooling
              </p>
            </div>
            {summary && (
              <span className="text-xs font-semibold text-[#2DD4BF]">
                Max Zone Relief: -{summary.max_zone_reduction_c}°C
              </span>
            )}
          </div>
          {loading || !simResult ? (
            <div className="h-[440px] rounded-xl bg-[#101C24] animate-pulse" />
          ) : (
            <CompareHeatMap
              center={[simResult.city.center_lat, simResult.city.center_lon]}
              zoom={simResult.city.default_zoom}
              beforeGeojson={simResult.before_geojson}
              afterGeojson={simResult.after_geojson}
              beforeHeatGrid={simResult.before_heat_grid}
              afterHeatGrid={simResult.after_heat_grid}
              beforeLabel={`Before: ${summary.before_avg_lst_c}°C Avg LST`}
              afterLabel={`After Est.: ${summary.after_avg_lst_c}°C Avg LST (-${summary.estimated_lst_reduction_c}°C)`}
            />
          )}
        </div>
      </div>

      {/* Comparative Charts */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 ts-card rounded-2xl p-5">
          <h3 className="font-display font-semibold text-base mb-1">
            Before vs. After Surface Temperature by Top Cooled Zones
          </h3>
          <PlotlyChart
            height={300}
            data={[
              {
                type: 'bar',
                name: 'Before LST (°C)',
                x: comparisons.slice(0, 10).map((z: any) => z.name.split(' ')[0] + ' ' + (z.name.split(' ')[1] || '')),
                y: comparisons.slice(0, 10).map((z: any) => z.before_lst_c),
                marker: { color: '#F97316' },
              },
              {
                type: 'bar',
                name: 'After Simulated LST (°C)',
                x: comparisons.slice(0, 10).map((z: any) => z.name.split(' ')[0] + ' ' + (z.name.split(' ')[1] || '')),
                y: comparisons.slice(0, 10).map((z: any) => z.after_lst_c),
                marker: { color: '#2DD4BF' },
              },
            ]}
            layout={{
              barmode: 'group',
              margin: { t: 12, r: 16, b: 68, l: 44 },
              xaxis: { tickangle: -20 },
              yaxis: { title: 'LST (°C)', range: [32, 52] },
            }}
          />
        </div>

        <div className="lg:col-span-5 ts-card rounded-2xl p-5">
          <h3 className="font-display font-semibold text-base mb-1">
            Estimated Cost Breakdown by Lever (₹ Crore)
          </h3>
          <PlotlyChart
            height={300}
            data={[
              {
                type: 'bar',
                orientation: 'h',
                x: costBreakdown.map((c: any) => +(c.cost_inr / 10_000_000).toFixed(2)),
                y: costBreakdown.map((c: any) => c.lever),
                marker: { color: '#38BDF8' },
                hovertemplate: '%{y}: ₹%{x} Cr<extra></extra>',
              },
            ]}
            layout={{
              margin: { t: 12, r: 20, b: 40, l: 155 },
              xaxis: { title: 'Est. Cost (₹ Crore)' },
            }}
          />
        </div>
      </div>

      {/* Saved Scenarios Comparison + Assumptions */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 ts-card rounded-2xl p-5">
          <h3 className="font-display font-semibold text-base mb-3">
            Saved Scenarios ({savedScenarios.length})
          </h3>
          {savedScenarios.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#94A3B8] border border-dashed border-slate-800 rounded-xl">
              No saved scenarios yet for this city. Adjust the sliders and click &quot;Save&quot; to compare strategies side-by-side.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[#94A3B8] border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-2">Scenario</th>
                    <th className="py-2 px-2">Cooling Est.</th>
                    <th className="py-2 px-2">Hotspots Cut</th>
                    <th className="py-2 px-2">Cost Est.</th>
                    <th className="py-2 pl-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {savedScenarios.map((sc) => (
                    <tr key={sc.id} className="hover:bg-slate-800/30">
                      <td className="py-2 pr-2 font-medium text-[#F1F5F9]">
                        {sc.name}
                        <span className="block text-[10px] text-[#94A3B8]">
                          {sc.trees_planted.toLocaleString('en-IN')} trees · {sc.reflective_roof_pct}% cool roof
                        </span>
                      </td>
                      <td className="py-2 px-2 font-semibold text-[#2DD4BF]">
                        -{sc.estimated_cooling_c}°C
                      </td>
                      <td className="py-2 px-2 text-emerald-400">-{sc.hotspot_reduction}</td>
                      <td className="py-2 px-2">{formatINR(sc.estimated_cost_inr)}</td>
                      <td className="py-2 pl-2 text-right space-x-2">
                        <button
                          onClick={() => handleLoadScenario(sc)}
                          className="text-[#38BDF8] hover:underline font-medium"
                        >
                          Load
                        </button>
                        <button
                          onClick={() => handleDeleteScenario(sc.id)}
                          aria-label="Delete scenario"
                          className="text-red-400 hover:text-red-300 inline-flex align-middle"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 ts-card rounded-2xl p-5">
          <h3 className="font-display font-semibold text-base mb-3">
            Empirical Model Assumptions
          </h3>
          <ul className="space-y-2 text-xs text-[#94A3B8] leading-relaxed">
            {(simResult?.assumptions || []).map((a: string, i: number) => (
              <li key={i} className="flex gap-2">
                <span className="text-[#2DD4BF] font-bold">•</span>
                <span>{a}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
