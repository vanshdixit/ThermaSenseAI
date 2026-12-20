import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  Flame,
  Home,
  IndianRupee,
  LayoutDashboard,
  MapPin,
  Menu,
  Search,
  ShieldAlert,
  Sliders,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { useCity } from '../../context/CityContext';
import { AVAILABLE_DATES } from '../../utils/formatters';
import { DemoModeBanner } from '../ui/DemoModeBanner';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview Dashboard', icon: LayoutDashboard },
  { to: '/explorer', label: 'Heatmap Explorer', icon: Compass },
  { to: '/predictions', label: 'Heat Prediction', icon: TrendingUp },
  { to: '/recommendations', label: 'Cooling Recommendations', icon: Sparkles },
  { to: '/optimizer', label: 'Budget Optimizer', icon: IndianRupee, badge: 'OR-Tools' },
  { to: '/simulator', label: 'Intervention Simulator', icon: Sliders },
  { to: '/vulnerability', label: 'Vulnerability Analysis', icon: ShieldAlert },
  { to: '/reports', label: 'Reports & Export', icon: FileText },
  { to: '/methodology', label: 'Methodology & Data', icon: BookOpen },
];

export const AppShell: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cityQuery, setCityQuery] = useState('');
  const [showCityDropdown, setShowCityDropdown] = useState(false);
  const navigate = useNavigate();

  const {
    cities,
    selectedCityId,
    selectedCity,
    setSelectedCityId,
    selectedDate,
    setSelectedDate,
    isDemoMode,
    dataModeLabel,
  } = useCity();

  const filteredCities = cities.filter((c) => {
    if (!cityQuery.trim()) return true;
    const q = cityQuery.toLowerCase();
    return c.name.toLowerCase().includes(q) || c.state.toLowerCase().includes(q);
  });

  return (
    <div className="min-h-screen bg-[#080F14] text-[#F1F5F9] flex">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 bg-[#0C161D] border-r border-slate-800/80 transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-[260px]'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/70">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 text-left group overflow-hidden"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2DD4BF] to-[#38BDF8] flex items-center justify-center shrink-0 shadow-glow">
              <Flame className="w-5 h-5 text-[#080F14]" strokeWidth={2.4} />
            </div>
            {!collapsed && (
              <div className="truncate">
                <div className="font-display font-bold text-base leading-tight text-[#F1F5F9] group-hover:text-[#2DD4BF] transition-colors">
                  ThermaSense <span className="text-[#2DD4BF]">AI</span>
                </div>
                <div className="text-[10px] text-[#94A3B8] tracking-wide">
                  Urban Heat Intelligence
                </div>
              </div>
            )}
          </button>
          <button
            onClick={() => setCollapsed((v) => !v)}
            aria-label="Toggle sidebar"
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-slate-800/70 transition-colors"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Nav Items */}
        <nav className="flex-1 py-4 px-2.5 space-y-1 overflow-y-auto">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-[#2DD4BF]/15 text-[#2DD4BF] border border-[#2DD4BF]/30'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-slate-800/50 border border-transparent'
              }`
            }
          >
            <Home className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="truncate">Landing Page</span>}
          </NavLink>

          <div className="pt-2 pb-1 px-3">
            {!collapsed && (
              <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                Intelligence Modules
              </span>
            )}
          </div>

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-[#2DD4BF]/15 to-[#38BDF8]/10 text-[#2DD4BF] border border-[#2DD4BF]/30 shadow-glow'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-slate-800/55 border border-transparent'
                  }`
                }
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && item.badge && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[#2DD4BF]/15 text-[#2DD4BF] font-semibold shrink-0">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom System Status */}
        {!collapsed && (
          <div className="p-3 border-t border-slate-800/70">
            <div className="rounded-xl bg-[#101C24] border border-slate-800 p-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[#2DD4BF]">
                <Activity className="w-3.5 h-3.5" />
                <span>Platform Ready</span>
              </div>
              <p className="mt-1 text-[11px] text-[#94A3B8] leading-relaxed">
                7 Indian cities loaded · Indore primary validated · XGBoost &amp; OR-Tools active.
              </p>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#0C161D] border-r border-slate-800 flex flex-col z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#2DD4BF] to-[#38BDF8] flex items-center justify-center">
                  <Flame className="w-4 h-4 text-[#080F14]" />
                </div>
                <span className="font-display font-bold text-base">ThermaSense AI</span>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                className="p-1.5 text-[#94A3B8] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              <NavLink
                to="/"
                end
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-[#94A3B8] hover:text-white hover:bg-slate-800/60"
              >
                <Home className="w-4 h-4" /> Landing Page
              </NavLink>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                        isActive
                          ? 'bg-[#2DD4BF]/15 text-[#2DD4BF] border border-[#2DD4BF]/30'
                          : 'text-[#94A3B8] hover:text-white hover:bg-slate-800/60'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-[260px]'
        }`}
      >
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 h-16 bg-[#080F14]/90 backdrop-blur-md border-b border-slate-800/80 px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-slate-800/70"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Searchable City Switcher */}
            <div className="relative">
              <button
                onClick={() => setShowCityDropdown((v) => !v)}
                className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#101C24] border border-slate-700/70 hover:border-[#2DD4BF]/50 text-sm transition-colors"
              >
                <MapPin className="w-4 h-4 text-[#2DD4BF] shrink-0" />
                <span className="font-medium text-[#F1F5F9]">
                  {selectedCity ? `${selectedCity.name}, ${selectedCity.state}` : 'Select City'}
                </span>
                {selectedCity?.is_primary_validated && (
                  <span className="hidden sm:inline-block text-[10px] px-1.5 py-0.5 rounded bg-[#2DD4BF]/15 text-[#2DD4BF] font-semibold">
                    Primary
                  </span>
                )}
              </button>

              {showCityDropdown && (
                <div className="absolute left-0 mt-2 w-72 rounded-2xl bg-[#101C24] border border-slate-700 shadow-2xl p-2 z-50">
                  <div className="relative mb-2">
                    <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={cityQuery}
                      onChange={(e) => setCityQuery(e.target.value)}
                      placeholder="Search Indian cities..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[#080F14] border border-slate-700 text-[#F1F5F9] placeholder-[#94A3B8] focus:outline-none focus:border-[#2DD4BF]"
                    />
                  </div>
                  <div className="max-h-60 overflow-y-auto space-y-1">
                    {filteredCities.map((c) => (
                      <button
                        key={c.city_id}
                        onClick={() => {
                          setSelectedCityId(c.city_id);
                          setShowCityDropdown(false);
                          setCityQuery('');
                        }}
                        className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between transition-colors ${
                          c.city_id === selectedCityId
                            ? 'bg-[#2DD4BF]/15 text-[#2DD4BF] font-semibold'
                            : 'text-[#F1F5F9] hover:bg-slate-800/70'
                        }`}
                      >
                        <div>
                          <div>{c.name}</div>
                          <div className="text-[10px] text-[#94A3B8]">{c.state} · {c.zone_count} zones</div>
                        </div>
                        {c.is_primary_validated && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#2DD4BF]/20 text-[#2DD4BF]">
                            Validated
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Reference Date Filter */}
            <select
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Select reference satellite date"
              className="hidden sm:block px-3 py-2 rounded-xl bg-[#101C24] border border-slate-700/70 text-xs text-[#F1F5F9] focus:outline-none focus:border-[#2DD4BF]"
            >
              {AVAILABLE_DATES.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3">
            <DemoModeBanner isDemo={isDemoMode} label={dataModeLabel} compact />
          </div>
        </header>

        {/* Page Outlet */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
