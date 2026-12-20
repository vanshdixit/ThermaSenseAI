import React from 'react';
import { FlaskConical, Satellite } from 'lucide-react';

interface DemoModeBannerProps {
  isDemo: boolean;
  label?: string;
  disclaimer?: string;
  compact?: boolean;
}

export const DemoModeBanner: React.FC<DemoModeBannerProps> = ({
  isDemo,
  label,
  disclaimer,
  compact = false,
}) => {
  if (!isDemo) {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium">
        <Satellite className="w-3.5 h-3.5" />
        <span>{label || 'Live Satellite Mode (Google Earth Engine)'}</span>
      </div>
    );
  }

  if (compact) {
    return (
      <div
        title={
          disclaimer ||
          'Demo Mode uses city-calibrated synthetic benchmark data because GEE credentials are not configured.'
        }
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/12 border border-amber-400/35 text-amber-300 text-[11px] font-medium"
      >
        <FlaskConical className="w-3.5 h-3.5 shrink-0" />
        <span>Demo Mode · Synthetic Benchmark</span>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 px-4 py-2.5 flex items-start gap-3 text-xs text-amber-200/90">
      <FlaskConical className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
      <div>
        <span className="font-semibold text-amber-300">
          {label || 'Demo Mode (City-Calibrated Synthetic Benchmark)'}:
        </span>{' '}
        {disclaimer ||
          'Google Earth Engine credentials are not configured. Displayed LST, NDVI, and climate series use documented synthetic benchmarks—not live satellite observations.'}
      </div>
    </div>
  );
};
