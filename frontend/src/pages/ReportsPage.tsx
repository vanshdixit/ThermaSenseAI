import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText, RefreshCw } from 'lucide-react';
import { useCity } from '../context/CityContext';
import { api } from '../services/api';
import { DemoModeBanner } from '../components/ui/DemoModeBanner';
import { formatINR, formatPopulation, getRiskBadgeClasses } from '../utils/formatters';

export const ReportsPage: React.FC = () => {
  const { selectedCityId, selectedDate } = useCity();
  const [budgetInr, setBudgetInr] = useState(50_000_000);
  const [objective, setObjective] = useState<'balanced' | 'max_cooling' | 'max_population' | 'max_equity'>('balanced');
  const [includeSimulation, setIncludeSimulation] = useState(true);
  const [preview, setPreview] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<'pdf' | 'csv' | null>(null);

  const payload = {
    city_id: selectedCityId,
    date: selectedDate,
    budget_inr: budgetInr,
    objective,
    include_simulation: includeSimulation,
    trees_planted: 35_000,
    vegetation_increase_pct: 10.0,
    green_roof_pct: 18.0,
    reflective_roof_pct: 35.0,
    cool_pavement_pct: 20.0,
  };

  const loadPreview = () => {
    setLoading(true);
    api
      .previewReport(payload)
      .then(setPreview)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadPreview();
  }, [selectedCityId, selectedDate, budgetInr, objective, includeSimulation]);

  const handleDownload = async (format: 'pdf' | 'csv') => {
    setDownloading(format);
    try {
      await api.downloadReport(format, payload);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-6 ts-page-enter">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            Reports &amp; Analytics Export
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-1">
            Generate, preview, and download executive PDF briefings and structured CSV datasets for municipal heat action plans
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => handleDownload('pdf')}
            disabled={downloading !== null}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-[#2DD4BF] to-[#38BDF8] text-[#080F14] shadow-glow hover:opacity-95 disabled:opacity-60"
          >
            <FileText className="w-4 h-4" />
            {downloading === 'pdf' ? 'Generating PDF...' : 'Download PDF Report'}
          </button>
          <button
            onClick={() => handleDownload('csv')}
            disabled={downloading !== null}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#14232D] border border-slate-700 hover:border-[#2DD4BF]/50 text-[#F1F5F9] disabled:opacity-60"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            {downloading === 'csv' ? 'Exporting CSV...' : 'Download CSV Data'}
          </button>
        </div>
      </div>

      {/* Report Configuration Controls */}
      <div className="ts-card rounded-2xl p-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end text-xs">
        <div>
          <label className="block text-[#94A3B8] font-semibold mb-1.5">
            Optimization Budget (INR)
          </label>
          <select
            value={budgetInr}
            onChange={(e) => setBudgetInr(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-xl bg-[#080F14] border border-slate-700 text-[#F1F5F9]"
          >
            <option value={20_000_000}>₹2.0 Crore</option>
            <option value={50_000_000}>₹5.0 Crore</option>
            <option value={100_000_000}>₹10.0 Crore</option>
            <option value={250_000_000}>₹25.0 Crore</option>
          </select>
        </div>

        <div>
          <label className="block text-[#94A3B8] font-semibold mb-1.5">
            OR-Tools Objective
          </label>
          <select
            value={objective}
            onChange={(e) => setObjective(e.target.value as any)}
            className="w-full px-3 py-2 rounded-xl bg-[#080F14] border border-slate-700 text-[#F1F5F9]"
          >
            <option value="balanced">Balanced Multi-Objective</option>
            <option value="max_cooling">Maximum Surface Cooling</option>
            <option value="max_equity">Vulnerable Communities First</option>
            <option value="max_population">Maximum Population Reach</option>
          </select>
        </div>

        <label className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#080F14] border border-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={includeSimulation}
            onChange={(e) => setIncludeSimulation(e.target.checked)}
            className="accent-[#2DD4BF]"
          />
          <span className="text-[#F1F5F9]">Include Simulator Estimates</span>
        </label>

        <button
          onClick={loadPreview}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#101C24] border border-slate-700 hover:border-[#38BDF8] text-[#38BDF8] font-semibold"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Preview
        </button>
      </div>

      {/* Live Document Preview */}
      {loading || !preview ? (
        <div className="ts-card rounded-2xl p-8 h-96 animate-pulse" />
      ) : (
        <div className="ts-card rounded-2xl p-6 sm:p-8 space-y-6 border-slate-700/80">
          {/* Document Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-800">
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-[#2DD4BF]">
                ThermaSense AI · Executive Report Preview
              </div>
              <h2 className="font-display text-2xl font-bold mt-1">
                {preview.city.name}, {preview.city.state} — Urban Heat Action Briefing
              </h2>
              <div className="text-xs text-[#94A3B8] mt-1">
                Reference Month: {preview.date} · Generated: {preview.generated_at_utc}
              </div>
            </div>
            <Download className="w-6 h-6 text-[#2DD4BF] hidden sm:block" />
          </div>

          <DemoModeBanner
            isDemo={preview.provenance.is_demo}
            label={preview.provenance.label}
            disclaimer={preview.provenance.disclaimer}
          />

          {/* Summary Grid */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[#080F14]/80 border border-slate-800">
              <div className="text-[#94A3B8]">Avg LST / 2m Air</div>
              <div className="font-display text-lg font-bold text-orange-400 mt-1">
                {preview.summary.avg_lst_c}°C / {preview.summary.avg_air_temp_c}°C
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#080F14]/80 border border-slate-800">
              <div className="text-[#94A3B8]">Hotspots / Critical HVI</div>
              <div className="font-display text-lg font-bold text-red-400 mt-1">
                {preview.summary.hotspot_count} / {preview.summary.critical_vulnerability_zones} zones
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#080F14]/80 border border-slate-800">
              <div className="text-[#94A3B8]">OR-Tools Allocated</div>
              <div className="font-display text-lg font-bold text-[#2DD4BF] mt-1">
                {formatINR(preview.optimization.portfolio.spent_inr)} ({preview.optimization.portfolio.interventions_count} projects)
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#080F14]/80 border border-slate-800">
              <div className="text-[#94A3B8]">Benefiting Residents</div>
              <div className="font-display text-lg font-bold text-[#38BDF8] mt-1">
                {formatPopulation(preview.optimization.portfolio.population_benefiting)}
              </div>
            </div>
          </div>

          {/* Priority Hotspots & Optimized Allocation Side-by-Side */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div>
              <h3 className="font-display font-semibold text-base mb-2.5 text-[#F1F5F9]">
                Top Vulnerable Hotspots
              </h3>
              <div className="space-y-2 text-xs">
                {preview.top_vulnerable_zones.slice(0, 6).map((z: any) => (
                  <div
                    key={z.zone_id}
                    className="p-2.5 rounded-xl bg-[#080F14]/70 border border-slate-800 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-medium text-[#F1F5F9]">{z.name}</div>
                      <div className="text-[11px] text-[#94A3B8]">
                        LST {z.lst_c}°C · NDVI {z.ndvi} · Pop {formatPopulation(z.population_est)}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getRiskBadgeClasses(
                        z.vulnerability_category
                      )}`}
                    >
                      HVI {z.hvi_score}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-display font-semibold text-base mb-2.5 text-[#F1F5F9]">
                Optimized Cooling Portfolio ({formatINR(budgetInr)})
              </h3>
              <div className="space-y-2 text-xs">
                {preview.optimization.portfolio.selected.slice(0, 6).map((item: any) => (
                  <div
                    key={item.recommendation_id}
                    className="p-2.5 rounded-xl bg-[#080F14]/70 border border-slate-800 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-medium text-[#2DD4BF]">{item.intervention_name}</div>
                      <div className="text-[11px] text-[#94A3B8]">
                        {item.zone_name} · Est. -{item.cooling_potential_c}°C
                      </div>
                    </div>
                    <div className="font-semibold text-[#F1F5F9]">
                      {formatINR(item.estimated_cost_inr)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {preview.simulation && (
            <div className="p-4 rounded-xl bg-[#0D1820] border border-slate-800 text-xs">
              <div className="font-display font-semibold text-sm text-[#38BDF8] mb-1">
                Included Simulation Scenario Estimate (±25% Uncertainty)
              </div>
              <p className="text-[#CBD5E1]">
                Simulated average city LST drops from{' '}
                <b>{preview.simulation.summary.before_avg_lst_c}°C</b> to{' '}
                <b>{preview.simulation.summary.after_avg_lst_c}°C</b> (estimated{' '}
                <b className="text-[#2DD4BF]">
                  -{preview.simulation.summary.estimated_lst_reduction_c}°C
                </b>
                ), reducing hotspots from {preview.simulation.summary.hotspots_before} to{' '}
                {preview.simulation.summary.hotspots_after} zones at an estimated capital cost of{' '}
                {formatINR(preview.simulation.summary.estimated_total_cost_inr)}.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
