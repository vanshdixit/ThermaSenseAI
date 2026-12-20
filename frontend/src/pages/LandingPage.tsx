import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Brain,
  Compass,
  Cpu,
  Flame,
  IndianRupee,
  Layers,
  Leaf,
  Satellite,
  ShieldAlert,
  Sliders,
  Sparkles,
  Users,
} from 'lucide-react';
import { api } from '../services/api';
import { HeatmapSnapshot } from '../types/api';
import { UrbanHeatMap } from '../components/maps/UrbanHeatMap';
import { DemoModeBanner } from '../components/ui/DemoModeBanner';

const FEATURES = [
  {
    icon: Satellite,
    title: 'Satellite Heat Mapping',
    desc: 'Derive Land Surface Temperature (LST), NDVI vegetation, and NDBI built-up indicators from Landsat 8/9 & Sentinel-2 imagery.',
    to: '/explorer',
  },
  {
    icon: Brain,
    title: 'XGBoost Heat Prediction',
    desc: 'Spatiotemporal ML forecasting with quantile uncertainty bands (Q10–Q90) separating surface heat from 2m ambient air temperature.',
    to: '/predictions',
  },
  {
    icon: IndianRupee,
    title: 'OR-Tools Budget Optimization',
    desc: 'Mixed-Integer Linear Programming selects the exact portfolio of cooling interventions maximizing cooling & equity within your INR budget.',
    to: '/optimizer',
  },
  {
    icon: Sliders,
    title: 'Cooling Intervention Simulator',
    desc: 'Adjust trees, green roofs, cool roofs, and cool pavements with a live before-and-after heatmap slider and transparent uncertainty ranges.',
    to: '/simulator',
  },
  {
    icon: Sparkles,
    title: 'Deterministic Recommendations',
    desc: 'Evidence-backed neighborhood interventions grounded in roof area, road fraction, NDVI deficit, and land-use constraints.',
    to: '/recommendations',
  },
  {
    icon: ShieldAlert,
    title: 'Heat Vulnerability Analysis',
    desc: 'Composite Heat Vulnerability Index (HVI) pinpointing high-density, low-canopy neighborhoods requiring urgent equitable cooling.',
    to: '/vulnerability',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Ingest & Process Satellite Data',
    desc: 'Aggregate Landsat thermal bands, Sentinel-2 multispectral indices, ERA5 weather, and WorldPop density into spatial urban zones.',
  },
  {
    step: '02',
    title: 'Predict Emerging Heat Hotspots',
    desc: 'Run leak-free XGBoost models with quantile uncertainty estimation to identify wards heating fastest over the next 12–36 months.',
  },
  {
    step: '03',
    title: 'Optimize Within Municipal Budget',
    desc: 'Feed site-specific interventions into Google OR-Tools CBC MILP to allocate every Rupee for maximum cooling and resident protection.',
  },
  {
    step: '04',
    title: 'Simulate & Export Action Briefs',
    desc: 'Test cooling mixes interactively with before/after heatmaps and export decision-ready PDF & CSV briefings for city planners.',
  },
];

export const LandingPage: React.FC = () => {
  const [indoreSnap, setIndoreSnap] = useState<HeatmapSnapshot | null>(null);

  useEffect(() => {
    api
      .getHeatmap('indore', '2025-05')
      .then(setIndoreSnap)
      .catch((e) => console.error('Hero map load error:', e));
  }, []);

  return (
    <div className="min-h-screen bg-[#080F14] text-[#F1F5F9] overflow-x-hidden">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-[#080F14]/85 backdrop-blur-md border-b border-slate-800/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2DD4BF] to-[#38BDF8] flex items-center justify-center shadow-glow">
              <Flame className="w-5 h-5 text-[#080F14]" strokeWidth={2.4} />
            </div>
            <div>
              <div className="font-display font-bold text-lg leading-none">
                ThermaSense <span className="text-[#2DD4BF]">AI</span>
              </div>
              <div className="text-[10px] text-[#94A3B8] tracking-wide">
                Mapping Heat. Engineering Cooler Cities.
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm text-[#94A3B8]">
            <a href="#problem" className="hover:text-[#F1F5F9] transition-colors">
              Problem
            </a>
            <a href="#capabilities" className="hover:text-[#F1F5F9] transition-colors">
              Capabilities
            </a>
            <a href="#workflow" className="hover:text-[#F1F5F9] transition-colors">
              How It Works
            </a>
            <Link to="/methodology" className="hover:text-[#F1F5F9] transition-colors">
              Methodology
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to="/optimizer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#2DD4BF] border border-[#2DD4BF]/35 hover:bg-[#2DD4BF]/10 transition-colors"
            >
              Budget Optimizer
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-gradient-to-r from-[#2DD4BF] to-[#38BDF8] text-[#080F14] hover:opacity-95 transition-opacity shadow-glow"
            >
              Explore Dashboard
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-12 pb-16 lg:pt-16 lg:pb-24 bg-grid-pattern bg-grid-24">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#080F14]/65 to-[#080F14] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-10 items-center">
          {/* Left Copy */}
          <div className="lg:col-span-6 space-y-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2DD4BF]/12 border border-[#2DD4BF]/30 text-[#2DD4BF] text-xs font-semibold">
                <Cpu className="w-3.5 h-3.5" />
                Software-Only Urban Climate Intelligence
              </span>
              {indoreSnap && (
                <DemoModeBanner isDemo={indoreSnap.provenance.is_demo} compact />
              )}
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[1.08] tracking-tight">
              Mapping Heat.{' '}
              <span className="bg-gradient-to-r from-[#2DD4BF] via-[#38BDF8] to-teal-300 bg-clip-text text-transparent">
                Engineering Cooler Cities.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[#94A3B8] leading-relaxed max-w-xl">
              ThermaSense AI transforms satellite thermal intelligence, machine learning forecasts,
              and mathematical optimization into{' '}
              <span className="text-[#F1F5F9] font-medium">
                actionable, budget-optimized urban cooling strategies
              </span>{' '}
              for rapidly warming Indian cities — with zero hardware or IoT dependencies.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-[#2DD4BF] to-[#38BDF8] text-[#080F14] shadow-glow hover:scale-[1.01] transition-transform"
              >
                Explore Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/optimizer"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl font-semibold text-sm bg-[#14232D] border border-slate-700 hover:border-[#2DD4BF]/50 text-[#F1F5F9] transition-colors"
              >
                <IndianRupee className="w-4 h-4 text-[#2DD4BF]" />
                Optimize Cooling Budget
              </Link>
              <Link
                to="/simulator"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl font-semibold text-sm bg-transparent border border-slate-700/70 hover:border-[#38BDF8]/50 text-[#94A3B8] hover:text-[#F1F5F9] transition-colors"
              >
                <Sliders className="w-4 h-4 text-[#38BDF8]" />
                Run Simulator
              </Link>
            </div>

            {/* Key Quick Metrics */}
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-800/80">
              <div>
                <div className="font-display text-2xl font-bold text-[#2DD4BF]">7 Cities</div>
                <div className="text-xs text-[#94A3B8]">Indore validated + 6 Indian metros</div>
              </div>
              <div>
                <div className="font-display text-2xl font-bold text-[#38BDF8]">118 Zones</div>
                <div className="text-xs text-[#94A3B8]">Ward-level thermal &amp; HVI grids</div>
              </div>
              <div>
                <div className="font-display text-2xl font-bold text-orange-400">OR-Tools</div>
                <div className="text-xs text-[#94A3B8]">MILP budget cooling optimizer</div>
              </div>
            </div>
          </div>

          {/* Right Interactive Hero Urban Heatmap */}
          <div className="lg:col-span-6">
            <div className="ts-card rounded-3xl p-3.5 border border-[#2DD4BF]/20 relative">
              <div className="flex items-center justify-between px-2 pb-3">
                <div>
                  <div className="text-xs font-semibold text-[#2DD4BF] uppercase tracking-wider flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5" /> Live Interactive Preview · Indore, MP
                  </div>
                  <div className="text-xs text-[#94A3B8] mt-0.5">
                    Hover zones to inspect surface temperature (LST), NDVI &amp; vulnerability
                  </div>
                </div>
                {indoreSnap && (
                  <div className="text-right">
                    <div className="font-display text-lg font-bold text-orange-400">
                      {indoreSnap.summary.max_lst_c}°C Peak
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      +{indoreSnap.summary.avg_uhi_intensity_c}°C UHI
                    </div>
                  </div>
                )}
              </div>

              {indoreSnap ? (
                <UrbanHeatMap
                  center={[indoreSnap.city.center_lat, indoreSnap.city.center_lon]}
                  zoom={11}
                  geojson={indoreSnap.geojson}
                  heatGrid={indoreSnap.heat_grid}
                  activeLayer="heat"
                  basemap="dark"
                  heightClass="h-[390px]"
                  showLegend={true}
                />
              ) : (
                <div className="h-[390px] rounded-2xl bg-[#101C24] animate-pulse flex items-center justify-center text-sm text-[#94A3B8]">
                  Loading Indore thermal grid...
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Problem Statement & USP */}
      <section id="problem" className="py-16 border-t border-slate-800/70 bg-[#0B141B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid md:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <span className="text-xs font-semibold uppercase tracking-widest text-orange-400">
              The Urban Heat Challenge
            </span>
            <h2 className="font-display text-3xl font-bold">
              Indian Cities Are Heating Faster Than Traditional Plans Can Respond
            </h2>
            <p className="text-sm sm:text-base text-[#94A3B8] leading-relaxed">
              Dense asphalt corridors, dark industrial rooftops, and shrinking tree canopies push
              urban Land Surface Temperatures 5°C to 10°C above surrounding rural baselines. Yet
              municipal planners face constrained budgets and fragmented data—often planting trees
              or painting roofs without knowing which wards deliver the greatest cooling per Rupee.
            </p>
          </div>
          <div className="ts-card rounded-2xl p-6 space-y-4 border-[#2DD4BF]/25">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2DD4BF]">
              <Layers className="w-4 h-4" /> ThermaSense AI USP
            </div>
            <p className="font-display text-xl font-semibold leading-snug text-[#F1F5F9]">
              Transforming urban heat data into actionable, AI-driven, budget-optimized cooling
              strategies through predictive analytics and intervention simulations.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2 text-xs text-[#94A3B8]">
              <div className="p-3 rounded-xl bg-[#080F14]/80 border border-slate-800">
                <div className="font-semibold text-[#F1F5F9] mb-1">Zero IoT Hardware</div>
                Runs purely on satellite, climate, demographic, and open urban geospatial feeds.
              </div>
              <div className="p-3 rounded-xl bg-[#080F14]/80 border border-slate-800">
                <div className="font-semibold text-[#F1F5F9] mb-1">Scientific Honesty</div>
                Explicitly separates LST vs air temp, demo vs live GEE, and ML forecasts vs estimates.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="capabilities" className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <span className="text-xs font-semibold uppercase tracking-widest text-[#2DD4BF]">
              Platform Capabilities
            </span>
            <h2 className="font-display text-3xl font-bold mt-2">
              End-to-End Urban Heat Intelligence Suite
            </h2>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <Link
                  key={f.title}
                  to={f.to}
                  className="ts-card ts-card-hover rounded-2xl p-6 flex flex-col justify-between group"
                >
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-[#2DD4BF]/12 border border-[#2DD4BF]/25 flex items-center justify-center text-[#2DD4BF] mb-4">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#F1F5F9] group-hover:text-[#2DD4BF] transition-colors">
                      {f.title}
                    </h3>
                    <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">{f.desc}</p>
                  </div>
                  <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#38BDF8]">
                    Open Module <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="workflow" className="py-16 border-t border-slate-800/70 bg-[#0B141B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-semibold uppercase tracking-widest text-[#38BDF8]">
              Methodology Pipeline
            </span>
            <h2 className="font-display text-3xl font-bold mt-2">How ThermaSense AI Works</h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            {WORKFLOW_STEPS.map((w) => (
              <div key={w.step} className="ts-card rounded-2xl p-5 relative">
                <div className="font-display text-3xl font-bold text-[#2DD4BF]/30 mb-3">
                  {w.step}
                </div>
                <h3 className="font-display font-semibold text-base text-[#F1F5F9]">{w.title}</h3>
                <p className="text-xs text-[#94A3B8] mt-2 leading-relaxed">{w.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Environmental & Social Impact */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="rounded-3xl bg-gradient-to-br from-[#14232D] via-[#101C24] to-[#0B161E] border border-[#2DD4BF]/25 p-8 lg:p-12 grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2DD4BF]">
                <Leaf className="w-4 h-4" /> Environmental &amp; Social Impact
              </span>
              <h2 className="font-display text-3xl font-bold">
                Prioritizing Heat Equity Where Cooling Saves Lives
              </h2>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                By integrating population density, vegetation scarcity, and socioeconomic proxy
                vulnerability directly into Google OR-Tools optimization, ThermaSense AI prevents
                cooling budgets from overlooking dense informal settlements, transit workers, and
                high-exposure industrial wards.
              </p>
              <div className="pt-2">
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm bg-[#2DD4BF] text-[#080F14] hover:opacity-95 transition-opacity"
                >
                  Launch Urban Heat Dashboard
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
            <div className="lg:col-span-5 grid grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-[#080F14]/80 border border-slate-800">
                <Users className="w-5 h-5 text-[#38BDF8] mb-2" />
                <div className="font-display text-2xl font-bold text-[#F1F5F9]">Equity-First</div>
                <div className="text-xs text-[#94A3B8] mt-1">HVI-weighted intervention targeting</div>
              </div>
              <div className="p-4 rounded-2xl bg-[#080F14]/80 border border-slate-800">
                <Leaf className="w-5 h-5 text-emerald-400 mb-2" />
                <div className="font-display text-2xl font-bold text-[#F1F5F9]">Co-Benefits</div>
                <div className="text-xs text-[#94A3B8] mt-1">CO₂ capture, energy &amp; stormwater tracking</div>
              </div>
              <div className="p-4 rounded-2xl bg-[#080F14]/80 border border-slate-800 col-span-2">
                <div className="text-xs text-[#2DD4BF] font-semibold mb-1">
                  Supported Launch Cities (Global-Ready Architecture)
                </div>
                <div className="text-xs text-[#94A3B8]">
                  Indore (Primary Validated) · Bhopal · Delhi · Mumbai · Ahmedabad · Raipur · Jabalpur
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-800/80 py-8 text-center text-xs text-[#94A3B8]">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>© {new Date().getFullYear()} ThermaSense AI — Mapping Heat. Engineering Cooler Cities.</span>
          <div className="flex items-center gap-4">
            <Link to="/methodology" className="hover:text-[#2DD4BF]">Methodology</Link>
            <Link to="/reports" className="hover:text-[#2DD4BF]">Reports</Link>
            <Link to="/dashboard" className="hover:text-[#2DD4BF]">Dashboard</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
