import React, { useEffect, useState } from 'react';
import {
  Flame,
  GitCompare,
  Layers,
  Leaf,
  Map as MapIcon,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useCity } from '../context/CityContext';
import { api } from '../services/api';
import { HeatmapSnapshot, ZoneData } from '../types/api';
import { BasemapType, MapLayerType, UrbanHeatMap } from '../components/maps/UrbanHeatMap';
import { DemoModeBanner } from '../components/ui/DemoModeBanner';
import { AVAILABLE_DATES, formatPopulation, getRiskBadgeClasses } from '../utils/formatters';

export const HeatmapExplorerPage: React.FC = () => {
  const { selectedCityId, selectedDate, setSelectedDate } = useCity();
  const [snapshot, setSnapshot] = useState<HeatmapSnapshot | null>(null);
  const [activeLayer, setActiveLayer] = useState<MapLayerType>('heat');
  const [basemap, setBasemap] = useState<BasemapType>('dark');
  const [selectedZone, setSelectedZone] = useState<ZoneData | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [baselineDate, setBaselineDate] = useState('2020-05');
  const [comparison, setComparison] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getHeatmap(selectedCityId, selectedDate)
      .then((snap) => {
        if (!active) return;
        setSnapshot(snap);
        setSelectedZone((prev) => {
          if (prev) {
            const match = snap.zones.find((z: ZoneData) => z.zone_id === prev.zone_id);
            if (match) return match;
          }
          return [...snap.zones].sort((a: ZoneData, b: ZoneData) => b.lst_c - a.lst_c)[0] || null;
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedCityId, selectedDate]);

  useEffect(() => {
    if (!compareMode) {
      setComparison(null);
      return;
    }
    api
      .compareHeatmaps(selectedCityId, baselineDate, selectedDate)
      .then(setComparison)
      .catch((e) => console.error('Comparison error:', e));
  }, [compareMode, selectedCityId, baselineDate, selectedDate]);

  const layerOptions: Array<{ id: MapLayerType; label: string; icon: any }> = [
    { id: 'heat', label: 'Heat Intensity', icon: Flame },
    { id: 'vegetation', label: 'Vegetation (NDVI)', icon: Leaf },
    { id: 'population', label: 'Population Density', icon: Users },
    { id: 'vulnerability', label: 'Vulnerability (HVI)', icon: ShieldAlert },
  ];

  return (
    <div className="space-y-5 ts-page-enter">
      {/* Header & Controls Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            Urban Heatmap Explorer
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-1">
            Multi-layer geospatial inspection of thermal hotspots, vegetation cover, population density, and historical shifts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Basemap Switcher */}
          <div className="inline-flex rounded-xl bg-[#101C24] border border-slate-700/70 p-1">
            {(['dark', 'street', 'satellite'] as BasemapType[]).map((bm) => (
              <button
                key={bm}
                onClick={() => setBasemap(bm)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                  basemap === bm
                    ? 'bg-[#2DD4BF] text-[#080F14] font-semibold'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {bm}
              </button>
            ))}
          </div>

          {/* Historical Compare Toggle */}
          <button
            onClick={() => setCompareMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              compareMode
                ? 'bg-[#38BDF8]/15 border-[#38BDF8]/50 text-[#38BDF8]'
                : 'bg-[#101C24] border-slate-700/70 text-[#94A3B8] hover:text-white'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            Historical Comparison
          </button>
        </div>
      </div>

      {snapshot && (
        <DemoModeBanner
          isDemo={snapshot.provenance.is_demo}
          label={snapshot.provenance.label}
          disclaimer={snapshot.provenance.disclaimer}
        />
      )}

      {/* Layer Tabs + Date Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#94A3B8] flex items-center gap-1.5 mr-1">
            <Layers className="w-3.5 h-3.5 text-[#2DD4BF]" /> Active Layer:
          </span>
          {layerOptions.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.id}
                onClick={() => setActiveLayer(opt.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
                  activeLayer === opt.id
                    ? 'bg-[#2DD4BF]/15 border-[#2DD4BF]/50 text-[#2DD4BF] shadow-glow'
                    : 'bg-[#101C24] border-slate-800 text-[#94A3B8] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs">
          {compareMode && (
            <>
              <span className="text-[#94A3B8]">Compare Baseline:</span>
              <select
                value={baselineDate}
                onChange={(e) => setBaselineDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[#101C24] border border-slate-700 text-[#F1F5F9]"
              >
                {AVAILABLE_DATES.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
              <span className="text-[#94A3B8]">vs</span>
            </>
          )}
          <select
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-[#101C24] border border-slate-700 text-[#F1F5F9]"
          >
            {AVAILABLE_DATES.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Large Map + Region Analytics Panel */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 ts-card rounded-2xl p-3">
          {loading || !snapshot ? (
            <div className="h-[580px] rounded-xl bg-[#101C24] animate-pulse" />
          ) : (
            <UrbanHeatMap
              center={[snapshot.city.center_lat, snapshot.city.center_lon]}
              zoom={snapshot.city.default_zoom}
              geojson={snapshot.geojson}
              heatGrid={snapshot.heat_grid}
              activeLayer={activeLayer}
              basemap={basemap}
              selectedZoneId={selectedZone?.zone_id}
              onSelectZone={setSelectedZone}
              heightClass="h-[580px]"
            />
          )}
        </div>

        {/* Region-Specific Analytics Side Panel */}
        <div className="lg:col-span-4 space-y-4">
          <div className="ts-card rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#2DD4BF] font-semibold flex items-center gap-1.5">
                  <MapIcon className="w-3.5 h-3.5" /> Region Analytics
                </div>
                <h2 className="font-display text-xl font-bold mt-1">
                  {selectedZone ? selectedZone.name : 'Click a zone'}
                </h2>
                {selectedZone && (
                  <div className="text-xs text-[#94A3B8] mt-0.5">
                    {selectedZone.land_use} · {selectedZone.area_km2} km² · Elev {selectedZone.elevation_m}m
                  </div>
                )}
              </div>
              {selectedZone && (
                <span
                  className={`text-[11px] px-2.5 py-1 rounded-full font-semibold shrink-0 ${getRiskBadgeClasses(
                    selectedZone.hotspot_category
                  )}`}
                >
                  {selectedZone.hotspot_category}
                </span>
              )}
            </div>

            {selectedZone && (
              <>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#080F14]/80 border border-slate-800">
                    <div className="text-[#94A3B8]">Land Surface Temp (LST)</div>
                    <div className="font-display text-2xl font-bold text-orange-400 mt-0.5">
                      {selectedZone.lst_c}°C
                    </div>
                    <div className="text-[10px] text-[#94A3B8] mt-0.5">
                      UHI +{selectedZone.uhi_intensity_c}°C vs rural
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#080F14]/80 border border-slate-800">
                    <div className="text-[#94A3B8]">2m Air Temperature</div>
                    <div className="font-display text-2xl font-bold text-[#38BDF8] mt-0.5">
                      {selectedZone.air_temp_c}°C
                    </div>
                    <div className="text-[10px] text-[#94A3B8] mt-0.5">
                      Humidity {selectedZone.humidity_pct}% · Wind {selectedZone.wind_speed_ms} m/s
                    </div>
                  </div>
                </div>

                {/* Environmental Indicator Bars */}
                <div className="space-y-3 text-xs">
                  {[
                    {
                      label: 'Vegetation Cover (NDVI ' + selectedZone.ndvi.toFixed(2) + ')',
                      val: selectedZone.vegetation_pct,
                      color: 'bg-emerald-400',
                    },
                    {
                      label: 'Built-Up Impervious Surface (NDBI ' + selectedZone.ndbi.toFixed(2) + ')',
                      val: selectedZone.built_up_pct,
                      color: 'bg-orange-400',
                    },
                    {
                      label: 'Rooftop Area Share',
                      val: selectedZone.roof_area_pct,
                      color: 'bg-[#38BDF8]',
                    },
                    {
                      label: 'Paved Road Share',
                      val: selectedZone.road_area_pct,
                      color: 'bg-amber-400',
                    },
                    {
                      label: 'Available Open / Plantable Land',
                      val: selectedZone.open_land_pct,
                      color: 'bg-[#2DD4BF]',
                    },
                  ].map((bar) => (
                    <div key={bar.label}>
                      <div className="flex justify-between mb-1">
                        <span className="text-[#94A3B8]">{bar.label}</span>
                        <span className="font-semibold text-[#F1F5F9]">{bar.val}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${bar.color}`}
                          style={{ width: `${Math.min(100, bar.val)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                  <div>
                    <div className="text-[#94A3B8]">Est. Population</div>
                    <div className="font-display font-bold text-base">
                      {formatPopulation(selectedZone.population_est)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[#94A3B8]">Vulnerability Index (HVI)</div>
                    <div className="font-display font-bold text-base text-[#2DD4BF]">
                      {selectedZone.hvi_score.toFixed(2)} · Rank #{selectedZone.vulnerability_rank}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Quick Zone Selector List */}
          {snapshot && (
            <div className="ts-card rounded-2xl p-4">
              <div className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-2.5">
                All Zones Ranked by Surface Heat ({snapshot.zones.length})
              </div>
              <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
                {[...snapshot.zones]
                  .sort((a, b) => b.lst_c - a.lst_c)
                  .map((z) => (
                    <button
                      key={z.zone_id}
                      onClick={() => setSelectedZone(z)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between transition-colors ${
                        selectedZone?.zone_id === z.zone_id
                          ? 'bg-[#2DD4BF]/15 border border-[#2DD4BF]/40 text-[#F1F5F9]'
                          : 'hover:bg-slate-800/60 text-[#94A3B8]'
                      }`}
                    >
                      <span className="truncate pr-2 font-medium">{z.name}</span>
                      <span className="font-semibold text-orange-400 shrink-0">
                        {z.lst_c.toFixed(1)}°C
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Historical Comparison Table when Enabled */}
      {compareMode && comparison && (
        <div className="ts-card rounded-2xl p-5 space-y-4 border-[#38BDF8]/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-semibold text-lg text-[#38BDF8]">
                Historical Shift: {comparison.baseline_date} → {comparison.comparison_date}
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Comparing urban surface warming, hotspot expansion, and vegetation change across zones
              </p>
            </div>
            <div className="flex flex-wrap gap-3 text-xs">
              <span className="px-3 py-1.5 rounded-xl bg-orange-500/15 text-orange-300 font-semibold">
                Avg LST Δ: {comparison.summary_delta.avg_lst_delta_c >= 0 ? '+' : ''}
                {comparison.summary_delta.avg_lst_delta_c}°C
              </span>
              <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-300 font-semibold">
                Veg Δ: {comparison.summary_delta.vegetation_delta_pct >= 0 ? '+' : ''}
                {comparison.summary_delta.vegetation_delta_pct}%
              </span>
              <span className="px-3 py-1.5 rounded-xl bg-red-500/15 text-red-300 font-semibold">
                Hotspots Δ: {comparison.summary_delta.hotspot_count_delta >= 0 ? '+' : ''}
                {comparison.summary_delta.hotspot_count_delta}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[#94A3B8] border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-4">Zone</th>
                  <th className="py-2 px-3">{comparison.baseline_date} LST</th>
                  <th className="py-2 px-3">{comparison.comparison_date} LST</th>
                  <th className="py-2 px-3">Δ LST</th>
                  <th className="py-2 px-3">Δ Vegetation</th>
                  <th className="py-2 pl-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {comparison.zone_deltas.slice(0, 10).map((d: any) => (
                  <tr key={d.zone_id} className="hover:bg-slate-800/30">
                    <td className="py-2 pr-4 font-medium text-[#F1F5F9]">{d.name}</td>
                    <td className="py-2 px-3 text-[#94A3B8]">{d.baseline_lst_c}°C</td>
                    <td className="py-2 px-3 font-semibold text-orange-400">
                      {d.comparison_lst_c}°C
                    </td>
                    <td
                      className={`py-2 px-3 font-semibold ${
                        d.delta_lst_c > 0 ? 'text-red-400' : 'text-emerald-400'
                      }`}
                    >
                      {d.delta_lst_c > 0 ? '+' : ''}
                      {d.delta_lst_c}°C
                    </td>
                    <td className="py-2 px-3 text-[#94A3B8]">
                      {d.delta_vegetation_pct > 0 ? '+' : ''}
                      {d.delta_vegetation_pct}%
                    </td>
                    <td className="py-2 pl-3">
                      {d.newly_hotspot ? (
                        <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 text-[10px] font-semibold">
                          Newly Emerged Hotspot
                        </span>
                      ) : (
                        <span className="text-[#94A3B8]">Tracked</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
