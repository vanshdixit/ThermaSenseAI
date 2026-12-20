import React, { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Cpu,
  IndianRupee,
  Play,
  ShieldAlert,
  Thermometer,
  Users,
} from 'lucide-react';
import { useCity } from '../context/CityContext';
import { api } from '../services/api';
import { ZoneData } from '../types/api';
import { StatCard } from '../components/ui/StatCard';
import { DemoModeBanner } from '../components/ui/DemoModeBanner';
import { PlotlyChart } from '../components/charts/PlotlyChart';
import { formatINR, formatPopulation, getRiskBadgeClasses } from '../utils/formatters';

type ObjectiveKey = 'balanced' | 'max_cooling' | 'max_population' | 'max_equity';

const BUDGET_PRESETS = [
  { label: '₹2 Cr', value: 20_000_000 },
  { label: '₹5 Cr', value: 50_000_000 },
  { label: '₹10 Cr', value: 100_000_000 },
  { label: '₹25 Cr', value: 250_000_000 },
];

const OBJECTIVES: Array<{ id: ObjectiveKey; title: string; desc: string }> = [
  {
    id: 'balanced',
    title: 'Balanced Multi-Objective',
    desc: '35% cooling + 25% population + 25% vulnerability equity + 15% feasibility',
  },
  {
    id: 'max_cooling',
    title: 'Maximum Surface Cooling',
    desc: 'Prioritizes highest cumulative °C Land Surface Temperature reduction',
  },
  {
    id: 'max_equity',
    title: 'Vulnerable Communities First',
    desc: 'Prioritizes Critical & High Heat Vulnerability Index neighborhoods',
  },
  {
    id: 'max_population',
    title: 'Maximum Population Reach',
    desc: 'Maximizes total urban residents directly benefiting from interventions',
  },
];

export const BudgetOptimizerPage: React.FC = () => {
  const { selectedCityId, selectedDate } = useCity();
  const [budgetInr, setBudgetInr] = useState<number>(50_000_000);
  const [objective, setObjective] = useState<ObjectiveKey>('balanced');
  const [minFeasibility, setMinFeasibility] = useState<number>(55);
  const [zones, setZones] = useState<ZoneData[]>([]);
  const [selectedZones, setSelectedZones] = useState<string[]>([]);
  const [result, setResult] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [solving, setSolving] = useState(false);

  // Load city zones when city changes
  useEffect(() => {
    setSelectedZones([]);
    api.getHeatmap(selectedCityId, selectedDate).then((snap) => {
      setZones(snap.zones || []);
    });
  }, [selectedCityId, selectedDate]);

  const executeOptimization = (
    b = budgetInr,
    obj = objective,
    feas = minFeasibility,
    zIds = selectedZones
  ) => {
    setSolving(true);
    api
      .runOptimization({
        city_id: selectedCityId,
        budget_inr: b,
        objective: obj,
        min_feasibility: feas,
        target_zone_ids: zIds.length > 0 ? zIds : null,
        date: selectedDate,
      })
      .then((res) => {
        setResult(res);
      })
      .finally(() => {
        setLoading(false);
        setSolving(false);
      });
  };

  useEffect(() => {
    executeOptimization(budgetInr, objective, minFeasibility, selectedZones);
  }, [selectedCityId, selectedDate]);

  const toggleZone = (zid: string) => {
    setSelectedZones((prev) =>
      prev.includes(zid) ? prev.filter((id) => id !== zid) : [...prev, zid]
    );
  };

  const portfolio = result?.portfolio;
  const allocByType = portfolio?.allocation_by_type || [];
  const sensitivity = result?.budget_sensitivity || [];
  const alternatives = result?.alternative_strategies || [];

  return (
    <div className="space-y-6 ts-page-enter">
      {/* Page Title */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2DD4BF] uppercase tracking-wider mb-1">
            <Cpu className="w-3.5 h-3.5" /> Primary Differentiator · Google OR-Tools CBC MILP Solver
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            Budget-Based Cooling Optimizer
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-1">
            Enter your municipal cooling budget in INR to compute the mathematically optimal portfolio of interventions
          </p>
        </div>
      </div>

      {result && (
        <DemoModeBanner
          isDemo={result.provenance.is_demo}
          label={result.provenance.label}
          disclaimer={result.provenance.disclaimer}
        />
      )}

      {/* Interactive Configuration Panel */}
      <div className="ts-card rounded-2xl p-5 border-[#2DD4BF]/25 space-y-5">
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Budget Input + Slider */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                Available Cooling Budget (INR)
              </label>
              <span className="font-display text-lg font-bold text-[#2DD4BF]">
                {formatINR(budgetInr)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <IndianRupee className="w-4 h-4 text-[#2DD4BF] absolute left-3 top-2.5" />
                <input
                  type="number"
                  min={1_000_000}
                  max={5_000_000_000}
                  step={5_000_000}
                  value={budgetInr}
                  onChange={(e) => setBudgetInr(Math.max(1_000_000, Number(e.target.value)))}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#080F14] border border-slate-700 text-sm font-semibold text-[#F1F5F9] focus:outline-none focus:border-[#2DD4BF]"
                />
              </div>
              <button
                onClick={() => executeOptimization()}
                disabled={solving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#2DD4BF] to-[#38BDF8] text-[#080F14] hover:opacity-95 disabled:opacity-60 transition-opacity shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {solving ? 'Solving...' : 'Run OR-Tools'}
              </button>
            </div>

            <input
              type="range"
              min={10_000_000}
              max={300_000_000}
              step={5_000_000}
              value={Math.min(300_000_000, budgetInr)}
              onChange={(e) => setBudgetInr(Number(e.target.value))}
              className="w-full ts-slider"
            />

            <div className="flex flex-wrap gap-2">
              {BUDGET_PRESETS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => {
                    setBudgetInr(p.value);
                    executeOptimization(p.value, objective, minFeasibility, selectedZones);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                    budgetInr === p.value
                      ? 'bg-[#2DD4BF]/15 border-[#2DD4BF] text-[#2DD4BF]'
                      : 'bg-[#080F14] border-slate-800 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="pt-2">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#94A3B8]">Minimum Feasibility Threshold</span>
                <span className="font-semibold text-[#38BDF8]">{minFeasibility}%</span>
              </div>
              <input
                type="range"
                min={40}
                max={85}
                step={5}
                value={minFeasibility}
                onChange={(e) => setMinFeasibility(Number(e.target.value))}
                className="w-full ts-slider"
              />
            </div>
          </div>

          {/* Objective Selector */}
          <div className="lg:col-span-4 space-y-2.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
              Optimization Objective
            </label>
            <div className="space-y-2">
              {OBJECTIVES.map((obj) => (
                <button
                  key={obj.id}
                  onClick={() => {
                    setObjective(obj.id);
                    executeOptimization(budgetInr, obj.id, minFeasibility, selectedZones);
                  }}
                  className={`w-full text-left p-2.5 rounded-xl border transition-all ${
                    objective === obj.id
                      ? 'bg-[#2DD4BF]/12 border-[#2DD4BF]/60 text-[#F1F5F9]'
                      : 'bg-[#080F14]/70 border-slate-800 text-[#94A3B8] hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-semibold">{obj.title}</div>
                  <div className="text-[11px] text-[#94A3B8] mt-0.5">{obj.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Target Region Filter */}
          <div className="lg:col-span-3 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                Target Region ({selectedZones.length === 0 ? 'Entire City' : `${selectedZones.length} Zones`})
              </label>
              {selectedZones.length > 0 && (
                <button
                  onClick={() => {
                    setSelectedZones([]);
                    executeOptimization(budgetInr, objective, minFeasibility, []);
                  }}
                  className="text-[11px] text-[#2DD4BF] hover:underline"
                >
                  Reset All
                </button>
              )}
            </div>
            <div className="max-h-52 overflow-y-auto space-y-1 pr-1 bg-[#080F14]/70 rounded-xl p-2 border border-slate-800">
              {zones.map((z) => {
                const checked = selectedZones.includes(z.zone_id);
                return (
                  <button
                    key={z.zone_id}
                    onClick={() => toggleZone(z.zone_id)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between transition-colors ${
                      checked
                        ? 'bg-[#38BDF8]/20 text-[#38BDF8] font-semibold'
                        : 'text-[#94A3B8] hover:bg-slate-800/70'
                    }`}
                  >
                    <span className="truncate pr-2">{z.name}</span>
                    <span className="shrink-0 text-orange-400">{z.lst_c.toFixed(1)}°C</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* KPI Output Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Optimal Target-Zone Cooling"
          value={portfolio?.estimated_target_zone_cooling_c ?? 0}
          prefix="-"
          suffix="°C"
          decimals={2}
          icon={Thermometer}
          accent="teal"
          loading={loading}
          subtext={
            portfolio
              ? `City-wide avg cooling: -${portfolio.estimated_city_cooling_c}°C across ${portfolio.zones_covered} zones`
              : undefined
          }
        />
        <StatCard
          label="Population Benefiting"
          value={portfolio?.population_benefiting ?? 0}
          formatter={(v) => formatPopulation(Math.round(v))}
          icon={Users}
          accent="sky"
          loading={loading}
          subtext={
            portfolio
              ? `Cost per resident cooled: ₹${portfolio.inr_per_resident_cooled}`
              : undefined
          }
        />
        <StatCard
          label="Budget Utilized"
          value={portfolio?.spent_inr ?? 0}
          formatter={(v) => formatINR(v)}
          icon={IndianRupee}
          accent="emerald"
          loading={loading}
          subtext={
            portfolio
              ? `${portfolio.budget_utilization_pct}% utilized · Remaining: ${formatINR(
                  portfolio.remaining_budget_inr
                )}`
              : undefined
          }
        />
        <StatCard
          label="Cost-Effectiveness Score"
          value={portfolio?.cost_effectiveness_score ?? 0}
          suffix="/100"
          decimals={1}
          icon={Award}
          accent="orange"
          loading={loading}
          subtext={
            portfolio
              ? `${portfolio.interventions_count} optimal projects · Status: ${portfolio.solver_status}`
              : undefined
          }
        />
      </div>

      {/* Charts Row: Budget Allocation Donut + Budget Sensitivity Curve */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 ts-card rounded-2xl p-5">
          <h2 className="font-display font-semibold text-base">
            Recommended Budget Allocation by Intervention
          </h2>
          <p className="text-xs text-[#94A3B8] mb-2">
            Optimal INR capital distribution computed by Google OR-Tools
          </p>
          <PlotlyChart
            height={300}
            data={[
              {
                type: 'pie',
                hole: 0.56,
                labels: allocByType.map((a: any) => a.intervention_name.split(' (')[0]),
                values: allocByType.map((a: any) => +(a.budget_inr / 10_000_000).toFixed(2)),
                marker: {
                  colors: ['#2DD4BF', '#38BDF8', '#22C55E', '#F97316', '#EAB308', '#A855F7'],
                },
                textinfo: 'percent',
                hovertemplate: '%{label}: ₹%{value} Cr (%{percent})<extra></extra>',
              },
            ]}
            layout={{
              margin: { t: 16, r: 16, b: 56, l: 16 },
              showlegend: true,
            }}
          />
        </div>

        <div className="lg:col-span-7 ts-card rounded-2xl p-5">
          <h2 className="font-display font-semibold text-base">
            Budget Sensitivity Analysis (50% – 200% Capital Scaling)
          </h2>
          <p className="text-xs text-[#94A3B8] mb-2">
            Compare diminishing cooling returns and resident reach across alternative municipal budgets
          </p>
          <PlotlyChart
            height={300}
            data={[
              {
                type: 'bar',
                name: 'Population Benefiting (Lakhs)',
                x: sensitivity.map((s: any) => `₹${s.budget_crores} Cr`),
                y: sensitivity.map((s: any) => +(s.population_benefiting / 100_000).toFixed(2)),
                marker: { color: 'rgba(56, 189, 248, 0.55)' },
              },
              {
                type: 'scatter',
                mode: 'lines+markers',
                name: 'City-Wide Cooling (°C)',
                yaxis: 'y2',
                x: sensitivity.map((s: any) => `₹${s.budget_crores} Cr`),
                y: sensitivity.map((s: any) => s.estimated_city_cooling_c),
                line: { color: '#2DD4BF', width: 3 },
                marker: { size: 8 },
              },
            ]}
            layout={{
              margin: { t: 16, r: 48, b: 48, l: 48 },
              yaxis: { title: 'Population (Lakhs)' },
              yaxis2: {
                title: 'City Cooling (°C)',
                overlaying: 'y',
                side: 'right',
                gridcolor: 'transparent',
              },
            }}
          />
        </div>
      </div>

      {/* Alternative Strategies Comparison */}
      <div className="ts-card rounded-2xl p-5 space-y-3">
        <div>
          <h2 className="font-display font-semibold text-lg">
            Alternative Intervention Strategies (Same {formatINR(budgetInr)} Budget)
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Side-by-side comparison of OR-Tools optimal portfolios under competing municipal objectives
          </p>
        </div>
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {alternatives.map((alt: any) => (
            <div
              key={alt.objective}
              className="rounded-xl bg-[#0D1820] border border-slate-800 hover:border-[#38BDF8]/45 p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="font-display font-semibold text-sm text-[#38BDF8]">
                  {alt.strategy_name}
                </div>
                <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
                  <div>
                    <div className="text-[10px] text-[#94A3B8]">Target Cooling</div>
                    <div className="font-bold text-emerald-400">
                      -{alt.estimated_target_zone_cooling_c}°C
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#94A3B8]">Pop. Reached</div>
                    <div className="font-bold text-[#F1F5F9]">
                      {formatPopulation(alt.population_benefiting)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#94A3B8]">Projects</div>
                    <div className="font-semibold">{alt.interventions_count} ({alt.zones_covered} zones)</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#94A3B8]">CE Score</div>
                    <div className="font-semibold text-[#2DD4BF]">{alt.cost_effectiveness_score}/100</div>
                  </div>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-800 text-[10px] text-[#94A3B8]">
                Top Mix: {alt.top_mix.join(' · ') || 'None'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Selected Optimal Portfolio Table */}
      <div className="ts-card rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-display font-semibold text-lg">
              Recommended Optimal Intervention Portfolio ({portfolio?.interventions_count || 0} Projects)
            </h2>
            <p className="text-xs text-[#94A3B8]">
              {result?.assumptions_note}
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-[#94A3B8] border-b border-slate-800">
              <tr>
                <th className="py-2.5 pr-3">Neighborhood</th>
                <th className="py-2.5 px-3">Intervention</th>
                <th className="py-2.5 px-3">Scale</th>
                <th className="py-2.5 px-3">Allocated Cost</th>
                <th className="py-2.5 px-3">Est. Cooling</th>
                <th className="py-2.5 px-3">Benefiting Pop.</th>
                <th className="py-2.5 px-3">Feasibility</th>
                <th className="py-2.5 pl-3">Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {(portfolio?.selected || []).map((item: any) => (
                <tr key={item.recommendation_id} className="hover:bg-slate-800/30">
                  <td className="py-2.5 pr-3 font-medium text-[#F1F5F9]">
                    {item.zone_name}
                    <span className="block text-[10px] text-[#94A3B8]">
                      LST {item.zone_lst_c}°C · HVI {item.hvi_score}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-[#2DD4BF] font-medium">
                    {item.intervention_name}
                  </td>
                  <td className="py-2.5 px-3 text-[#94A3B8]">
                    {item.scale_units.toLocaleString('en-IN')} {item.unit_label}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#F1F5F9]">
                    {formatINR(item.estimated_cost_inr)}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-emerald-400">
                    -{item.cooling_potential_c}°C
                  </td>
                  <td className="py-2.5 px-3">{formatPopulation(item.population_benefiting)}</td>
                  <td className="py-2.5 px-3">
                    <span className="inline-flex items-center gap-1 text-[#38BDF8]">
                      <CheckCircle2 className="w-3 h-3" /> {item.feasibility_score}%
                    </span>
                  </td>
                  <td className="py-2.5 pl-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getRiskBadgeClasses(
                        item.priority_level
                      )}`}
                    >
                      {item.priority_level}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {portfolio && portfolio.selected.length === 0 && (
            <div className="py-8 text-center text-xs text-[#94A3B8] flex flex-col items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-400" />
              No intervention projects fit within the selected budget and feasibility threshold. Try increasing the budget or lowering minimum feasibility.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
