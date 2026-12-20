import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import {
  GeoJSONFeatureCollection,
  HeatGridPoint,
  RecommendationItem,
  ZoneData,
} from '../../types/api';
import {
  getHeatColor,
  getPopulationColor,
  getVegetationColor,
  getVulnerabilityColor,
} from '../../utils/formatters';

export type MapLayerType = 'heat' | 'vegetation' | 'population' | 'vulnerability';
export type BasemapType = 'dark' | 'street' | 'satellite';

interface UrbanHeatMapProps {
  center: [number, number];
  zoom?: number;
  geojson?: GeoJSONFeatureCollection;
  heatGrid?: HeatGridPoint[];
  activeLayer?: MapLayerType;
  basemap?: BasemapType;
  selectedZoneId?: string | null;
  onSelectZone?: (zone: ZoneData) => void;
  markers?: RecommendationItem[];
  predictionOverlay?: Array<{
    zone_id: string;
    name: string;
    lat: number;
    lon: number;
    predicted_lst_c: number;
    projected_delta_c: number;
    risk_tier: string;
  }>;
  heightClass?: string;
  showLegend?: boolean;
  interactive?: boolean;
}

const TILE_URLS: Record<BasemapType, { url: string; attribution: string }> = {
  dark: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  street: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Earthstar Geographics',
  },
};

export const UrbanHeatMap: React.FC<UrbanHeatMapProps> = ({
  center,
  zoom = 12,
  geojson,
  heatGrid,
  activeLayer = 'heat',
  basemap = 'dark',
  selectedZoneId,
  onSelectZone,
  markers,
  predictionOverlay,
  heightClass = 'h-[480px]',
  showLegend = true,
  interactive = true,
}) => {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, {
      center,
      zoom,
      zoomControl: interactive,
      scrollWheelZoom: interactive,
      dragging: interactive,
    });
    mapRef.current = map;
    overlayGroupRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      overlayGroupRef.current = null;
    };
  }, []);

  // Update center/zoom when city changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setView(center, zoom, { animate: true, duration: 0.6 });
  }, [center[0], center[1], zoom]);

  // Update basemap tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    const spec = TILE_URLS[basemap] || TILE_URLS.dark;
    tileRef.current = L.tileLayer(spec.url, {
      attribution: spec.attribution,
      maxZoom: 18,
    }).addTo(map);
  }, [basemap]);

  // Render thermal overlays, GeoJSON zones, markers, and prediction dots
  useEffect(() => {
    const group = overlayGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // Soft thermal interpolation glow layer when in heat mode
    if (activeLayer === 'heat' && heatGrid && heatGrid.length > 0) {
      heatGrid.forEach((pt) => {
        const color = getHeatColor(pt.lst_c, 35, 49);
        L.circle([pt.lat, pt.lon], {
          radius: 560,
          stroke: false,
          fillColor: color,
          fillOpacity: 0.14 + pt.intensity * 0.16,
          interactive: false,
        }).addTo(group);
      });
    }

    // GeoJSON interactive urban zones
    if (geojson && geojson.features.length > 0) {
      const geoLayer = L.geoJSON(geojson as any, {
        style: (feature: any) => {
          const z: ZoneData = feature.properties;
          const isSelected = selectedZoneId === z.zone_id;
          let fillColor = getHeatColor(z.lst_c, 35, 49);
          if (activeLayer === 'vegetation') fillColor = getVegetationColor(z.ndvi);
          if (activeLayer === 'population') fillColor = getPopulationColor(z.population_density);
          if (activeLayer === 'vulnerability') fillColor = getVulnerabilityColor(z.hvi_score);

          return {
            color: isSelected ? '#2DD4BF' : 'rgba(241, 245, 249, 0.32)',
            weight: isSelected ? 3 : 1.2,
            fillColor,
            fillOpacity: activeLayer === 'heat' ? 0.52 : 0.62,
          };
        },
        onEachFeature: (feature: any, layer: L.Layer) => {
          const z: ZoneData = feature.properties;
          layer.bindTooltip(
            `<div style="min-width:170px;font-size:12px;">
              <div style="font-weight:700;color:#F1F5F9;margin-bottom:3px;">${z.name}</div>
              <div style="color:#94A3B8;font-size:11px;margin-bottom:4px;">${z.land_use}</div>
              <div style="display:flex;justify-content:space-between;"><span>Surface Temp (LST):</span><b style="color:#F97316;">${z.lst_c.toFixed(1)}°C</b></div>
              <div style="display:flex;justify-content:space-between;"><span>2m Air Temp:</span><b style="color:#38BDF8;">${z.air_temp_c.toFixed(1)}°C</b></div>
              <div style="display:flex;justify-content:space-between;"><span>NDVI / Veg:</span><b style="color:#22C55E;">${z.ndvi.toFixed(2)} (${z.vegetation_pct}%)</b></div>
              <div style="display:flex;justify-content:space-between;"><span>Vulnerability (HVI):</span><b style="color:#2DD4BF;">${z.hvi_score.toFixed(2)} (${z.vulnerability_category})</b></div>
            </div>`,
            { sticky: true, direction: 'top', opacity: 0.96 }
          );

          layer.on({
            mouseover: (e: any) => {
              e.target.setStyle({ weight: 2.5, color: '#2DD4BF', fillOpacity: 0.72 });
            },
            mouseout: (e: any) => {
              geoLayer.resetStyle(e.target);
            },
            click: () => {
              if (onSelectZone) onSelectZone(z);
            },
          });
        },
      });
      geoLayer.addTo(group);
    }

    // Optional recommendation pins
    if (markers && markers.length > 0) {
      markers.slice(0, 25).forEach((m) => {
        const pinColor =
          m.priority_level === 'Critical'
            ? '#EF4444'
            : m.priority_level === 'High'
            ? '#F97316'
            : '#2DD4BF';
        L.circleMarker([m.lat, m.lon], {
          radius: 7,
          color: '#080F14',
          weight: 2,
          fillColor: pinColor,
          fillOpacity: 0.95,
        })
          .bindPopup(
            `<div style="min-width:190px;font-size:12px;">
              <div style="font-weight:700;color:#2DD4BF;">${m.intervention_name}</div>
              <div style="color:#F1F5F9;font-weight:600;margin-top:2px;">${m.zone_name}</div>
              <div style="color:#94A3B8;margin-top:4px;">Est. Cooling: <b style="color:#22C55E;">-${m.cooling_potential_c}°C</b></div>
              <div style="color:#94A3B8;">Priority: <b>${m.priority_level}</b> · Feasibility: <b>${m.feasibility_score}%</b></div>
            </div>`
          )
          .addTo(group);
      });
    }

    // Optional ML future hotspot circles
    if (predictionOverlay && predictionOverlay.length > 0) {
      predictionOverlay.forEach((p) => {
        const col = getHeatColor(p.predicted_lst_c, 36, 50);
        L.circle([p.lat, p.lon], {
          radius: 950,
          color: p.risk_tier.includes('Emerging') ? '#38BDF8' : col,
          weight: p.risk_tier.includes('Emerging') ? 2.5 : 1.5,
          fillColor: col,
          fillOpacity: 0.52,
        })
          .bindTooltip(
            `<div style="font-size:12px;">
              <div style="font-weight:700;color:#F1F5F9;">${p.name}</div>
              <div>Predicted LST: <b style="color:#F97316;">${p.predicted_lst_c.toFixed(1)}°C</b> (${p.projected_delta_c >= 0 ? '+' : ''}${p.projected_delta_c.toFixed(2)}°C vs 2025)</div>
              <div style="color:#38BDF8;">${p.risk_tier}</div>
            </div>`,
            { sticky: true }
          )
          .addTo(group);
      });
    }
  }, [geojson, heatGrid, activeLayer, selectedZoneId, markers, predictionOverlay]);

  const legendConfig: Record<MapLayerType, { title: string; gradient: string; min: string; max: string }> = {
    heat: {
      title: 'Land Surface Temp (LST)',
      gradient: 'linear-gradient(90deg, #0EA5E9, #22C55E, #EAB308, #F97316, #DC2626)',
      min: '35°C',
      max: '49°C+',
    },
    vegetation: {
      title: 'Vegetation Index (NDVI)',
      gradient: 'linear-gradient(90deg, #B91C1C, #D97706, #84CC16, #22C55E, #0D9488)',
      min: '0.05 (Bare)',
      max: '0.60 (Lush)',
    },
    population: {
      title: 'Population Density (/km²)',
      gradient: 'linear-gradient(90deg, #0EA5E9, #38BDF8, #EAB308, #F97316, #DC2626)',
      min: '<5K',
      max: '40K+',
    },
    vulnerability: {
      title: 'Heat Vulnerability (HVI)',
      gradient: 'linear-gradient(90deg, #22C55E, #EAB308, #F97316, #DC2626)',
      min: 'Low (0.2)',
      max: 'Critical (0.85+)',
    },
  };

  const leg = legendConfig[activeLayer];

  return (
    <div
      className={`relative w-full rounded-2xl overflow-hidden border border-slate-700/50 ${heightClass} ${
        basemap === 'dark' ? 'ts-map-dark-tiles' : ''
      }`}
    >
      <div ref={mapElRef} className="w-full h-full z-0" />
      {showLegend && (
        <div className="absolute bottom-3 left-3 z-[400] ts-glass rounded-xl px-3.5 py-2.5 w-56 pointer-events-none">
          <div className="text-[11px] font-semibold text-[#F1F5F9] mb-1.5">{leg.title}</div>
          <div className="h-2.5 rounded-full w-full" style={{ background: leg.gradient }} />
          <div className="flex justify-between text-[10px] text-[#94A3B8] mt-1 font-medium">
            <span>{leg.min}</span>
            <span>{leg.max}</span>
          </div>
        </div>
      )}
    </div>
  );
};
