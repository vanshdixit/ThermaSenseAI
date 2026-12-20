import React, { useState } from 'react';
import { MoveHorizontal } from 'lucide-react';
import { GeoJSONFeatureCollection, HeatGridPoint } from '../../types/api';
import { UrbanHeatMap } from './UrbanHeatMap';

interface CompareHeatMapProps {
  center: [number, number];
  zoom?: number;
  beforeGeojson?: GeoJSONFeatureCollection;
  afterGeojson?: GeoJSONFeatureCollection;
  beforeHeatGrid?: HeatGridPoint[];
  afterHeatGrid?: HeatGridPoint[];
  beforeLabel?: string;
  afterLabel?: string;
}

/**
 * Interactive Before-and-After Heatmap Comparison Slider.
 * Overlays two synchronized Leaflet maps with a smooth draggable clip-path divider.
 */
export const CompareHeatMap: React.FC<CompareHeatMapProps> = ({
  center,
  zoom = 12,
  beforeGeojson,
  afterGeojson,
  beforeHeatGrid,
  afterHeatGrid,
  beforeLabel = 'Before Interventions (Baseline LST)',
  afterLabel = 'After Simulated Cooling (Estimated LST)',
}) => {
  const [splitPct, setSplitPct] = useState<number>(50);

  return (
    <div className="relative w-full h-[440px] rounded-2xl overflow-hidden border border-slate-700/60 select-none">
      {/* Base Layer: AFTER (Right Side) */}
      <div className="absolute inset-0">
        <UrbanHeatMap
          center={center}
          zoom={zoom}
          geojson={afterGeojson}
          heatGrid={afterHeatGrid}
          activeLayer="heat"
          basemap="dark"
          heightClass="h-[440px]"
          showLegend={true}
          interactive={false}
        />
      </div>

      {/* Clipped Top Layer: BEFORE (Left Side) */}
      <div
        className="absolute inset-0"
        style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
      >
        <UrbanHeatMap
          center={center}
          zoom={zoom}
          geojson={beforeGeojson}
          heatGrid={beforeHeatGrid}
          activeLayer="heat"
          basemap="dark"
          heightClass="h-[440px]"
          showLegend={false}
          interactive={false}
        />
      </div>

      {/* Divider Line */}
      <div
        className="absolute top-0 bottom-0 w-0.5 bg-[#2DD4BF] shadow-[0_0_12px_rgba(45,212,191,0.9)] z-[450] pointer-events-none"
        style={{ left: `${splitPct}%` }}
      >
        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-[#080F14] border-2 border-[#2DD4BF] flex items-center justify-center shadow-lg">
          <MoveHorizontal className="w-4 h-4 text-[#2DD4BF]" />
        </div>
      </div>

      {/* Corner Labels */}
      <div className="absolute top-3 left-3 z-[460] ts-glass px-3 py-1.5 rounded-lg text-xs font-semibold text-orange-300 pointer-events-none">
        {beforeLabel}
      </div>
      <div className="absolute top-3 right-3 z-[460] ts-glass px-3 py-1.5 rounded-lg text-xs font-semibold text-[#2DD4BF] pointer-events-none">
        {afterLabel}
      </div>

      {/* Interactive Range Input Covering Overlay for Smooth Dragging */}
      <input
        type="range"
        min={5}
        max={95}
        value={splitPct}
        aria-label="Before and after heatmap comparison slider"
        onChange={(e) => setSplitPct(Number(e.target.value))}
        className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-[470]"
      />
    </div>
  );
};
