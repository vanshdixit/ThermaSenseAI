import React, { useEffect, useState } from 'react';
import { BookOpen, Brain, Cpu, Database, KeyRound, Satellite, ShieldAlert } from 'lucide-react';
import { api } from '../services/api';
import { DemoModeBanner } from '../components/ui/DemoModeBanner';

export const MethodologyPage: React.FC = () => {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getMethodology()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return <div className="ts-card rounded-2xl p-8 h-96 animate-pulse" />;
  }

  const ml = data.ml_pipeline;
  const sat = data.satellite_processing;
  const opt = data.optimization_engine;

  return (
    <div className="space-y-6 ts-page-enter">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold">
          Methodology, Data Sources &amp; Scientific Integrity
        </h1>
        <p className="text-xs sm:text-sm text-[#94A3B8] mt-1">
          Transparent documentation of satellite thermal derivation, leak-free XGBoost modeling, Google OR-Tools optimization, empirical cooling assumptions, and limitations
        </p>
      </div>

      <DemoModeBanner
        isDemo={data.current_data_mode.is_demo}
        label={data.current_data_mode.label}
        disclaimer={data.current_data_mode.disclaimer}
      />

      {/* 1. Satellite Processing */}
      <div className="ts-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#2DD4BF] font-display text-lg font-bold">
          <Satellite className="w-5 h-5" /> 1. Satellite Imagery &amp; Geospatial Processing
        </div>
        <div className="grid md:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#080F14] border border-slate-800">
            <div className="text-[#94A3B8] mb-1">Landsat 8/9 Collection 2 Level 2 LST</div>
            <div className="font-mono text-[#2DD4BF]">{sat.landsat_lst_formula}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#080F14] border border-slate-800">
            <div className="text-[#94A3B8] mb-1">Urban Heat Island (UHI) Intensity</div>
            <div className="font-mono text-orange-400">{sat.uhi_formula}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#080F14] border border-slate-800">
            <div className="text-[#94A3B8] mb-1">Sentinel-2 Vegetation Index (NDVI)</div>
            <div className="font-mono text-emerald-400">{sat.sentinel_ndvi_formula}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#080F14] border border-slate-800">
            <div className="text-[#94A3B8] mb-1">Sentinel-2 Built-up Index (NDBI)</div>
            <div className="font-mono text-[#38BDF8]">{sat.sentinel_ndbi_formula}</div>
          </div>
        </div>
        <p className="text-xs text-[#CBD5E1] leading-relaxed bg-[#0D1820] p-3.5 rounded-xl border border-slate-800">
          <b className="text-[#38BDF8]">Surface Temperature vs. Air Temperature:</b>{' '}
          {sat.surface_vs_air_distinction}
        </p>
      </div>

      {/* 2. ML Pipeline & Measured Metrics */}
      <div className="ts-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#38BDF8] font-display text-lg font-bold">
          <Brain className="w-5 h-5" /> 2. Machine Learning Architecture &amp; Leak-Free Validation
        </div>
        <div className="grid md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-[#080F14]/80 border border-slate-800">
            <div className="text-[#94A3B8]">Primary &amp; Baseline Models</div>
            <div className="font-semibold text-[#F1F5F9] mt-1">{ml.primary_model}</div>
            <div className="text-[#94A3B8] mt-1">Compared vs: {ml.baseline_model}</div>
            <div className="text-[#2DD4BF] mt-1">{ml.uncertainty_method}</div>
          </div>
          <div className="p-4 rounded-xl bg-[#080F14]/80 border border-slate-800">
            <div className="text-[#94A3B8]">Temporal Holdout ({ml.splits.temporal_test_years})</div>
            <div className="font-display text-lg font-bold text-[#2DD4BF] mt-1">
              MAE {ml.metrics.temporal_holdout.xgboost.mae}°C · R² {ml.metrics.temporal_holdout.xgboost.r2}
            </div>
            <div className="text-[#94A3B8] mt-1">
              RMSE: {ml.metrics.temporal_holdout.xgboost.rmse}°C · 80% PI Coverage:{' '}
              {(ml.metrics.temporal_holdout.interval_80_empirical_coverage * 100).toFixed(1)}%
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[#080F14]/80 border border-slate-800">
            <div className="text-[#94A3B8]">Spatial Holdout ({ml.splits.spatial_holdout_zones} Unseen Zones)</div>
            <div className="font-display text-lg font-bold text-[#38BDF8] mt-1">
              MAE {ml.metrics.spatial_holdout.xgboost.mae}°C · R² {ml.metrics.spatial_holdout.xgboost.r2}
            </div>
            <div className="text-[#94A3B8] mt-1">
              Ridge Baseline MAE: {ml.metrics.spatial_holdout.baseline_ridge.mae}°C
            </div>
          </div>
        </div>
      </div>

      {/* 3. Optimization Engine */}
      <div className="ts-card rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-[#2DD4BF] font-display text-lg font-bold">
          <Cpu className="w-5 h-5" /> 3. Budget Optimization Algorithm ({opt.solver})
        </div>
        <p className="text-xs text-[#CBD5E1]">{opt.decision_variables}</p>
        <ul className="grid md:grid-cols-2 gap-2 text-xs text-[#94A3B8]">
          {opt.constraints.map((c: string, i: number) => (
            <li key={i} className="p-2.5 rounded-xl bg-[#080F14]/70 border border-slate-800">
              • {c}
            </li>
          ))}
        </ul>
      </div>

      {/* 4. Datasets Table */}
      <div className="ts-card rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-[#38BDF8] font-display text-lg font-bold">
          <Database className="w-5 h-5" /> 4. Public Datasets &amp; Provenance
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-[#94A3B8] border-b border-slate-800">
              <tr>
                <th className="py-2 pr-4">Dataset</th>
                <th className="py-2 px-4">Role in ThermaSense AI</th>
                <th className="py-2 pl-4">Access Channel</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {data.datasets.map((ds: any) => (
                <tr key={ds.name}>
                  <td className="py-2.5 pr-4 font-semibold text-[#F1F5F9]">{ds.name}</td>
                  <td className="py-2.5 px-4 text-[#94A3B8]">{ds.role}</td>
                  <td className="py-2.5 pl-4 text-[#2DD4BF]">{ds.access}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Live GEE Credentials Setup & Limitations */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="ts-card rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#2DD4BF] font-display text-base font-bold">
            <KeyRound className="w-4 h-4" /> Enabling Live Google Earth Engine Mode
          </div>
          <ol className="space-y-2 text-xs text-[#94A3B8] list-decimal pl-4 leading-relaxed">
            <li>Register a free non-commercial Google Earth Engine project in Google Cloud Console and enable the Earth Engine API.</li>
            <li>Create a Service Account with Earth Engine Resource Viewer permissions and download its JSON key locally (never commit it to Git).</li>
            <li>Copy <code className="text-[#2DD4BF]">.env.example</code> to <code className="text-[#2DD4BF]">.env</code> and set <code className="text-[#2DD4BF]">GEE_PROJECT_ID</code>, <code className="text-[#2DD4BF]">GEE_SERVICE_ACCOUNT</code>, and <code className="text-[#2DD4BF]">GEE_PRIVATE_KEY_PATH</code>.</li>
            <li>Restart the FastAPI backend; ThermaSense AI automatically transitions from Demo Mode to Live Satellite Mode.</li>
          </ol>
        </div>

        <div className="ts-card rounded-2xl p-6 border-amber-500/25 space-y-3">
          <div className="flex items-center gap-2 text-amber-300 font-display text-base font-bold">
            <ShieldAlert className="w-4 h-4" /> Academic Limitations &amp; Scope
          </div>
          <ul className="space-y-2 text-xs text-[#94A3B8] leading-relaxed">
            {ml.limitations.map((lim: string, i: number) => (
              <li key={i}>• {lim}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* 6. References */}
      <div className="ts-card rounded-2xl p-6 space-y-2.5">
        <div className="flex items-center gap-2 text-[#F1F5F9] font-display text-base font-bold">
          <BookOpen className="w-4 h-4 text-[#2DD4BF]" /> Scientific References
        </div>
        <ul className="space-y-1.5 text-xs text-[#94A3B8]">
          {data.references.map((ref: string, i: number) => (
            <li key={i}>
              [{i + 1}] {ref}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
