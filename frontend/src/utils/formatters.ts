/** Formatting and thermal color utilities for ThermaSense AI. */

export function formatINR(amount: number, compact = true): string {
  if (!Number.isFinite(amount)) return '₹0';
  if (compact) {
    if (amount >= 10_000_000) {
      return `₹${(amount / 10_000_000).toFixed(2)} Cr`;
    }
    if (amount >= 100_000) {
      return `₹${(amount / 100_000).toFixed(1)} L`;
    }
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatPopulation(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString('en-IN');
}

/**
 * Sequential heatmap color scale:
 * Cool Blue (#0EA5E9) -> Green (#22C55E) -> Yellow (#EAB308) -> Orange (#F97316) -> Deep Red (#DC2626)
 */
export function getHeatColor(value: number, minVal = 35, maxVal = 49): string {
  const t = Math.max(0, Math.min(1, (value - minVal) / Math.max(0.1, maxVal - minVal)));
  const stops: Array<[number, [number, number, number]]> = [
    [0.0, [14, 165, 233]],   // #0EA5E9 Cool Blue
    [0.25, [34, 197, 94]],   // #22C55E Green
    [0.52, [234, 179, 8]],   // #EAB308 Yellow
    [0.76, [249, 115, 22]],  // #F97316 Orange
    [1.0, [220, 38, 38]],    // #DC2626 Deep Red
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [p0, c0] = stops[i];
    const [p1, c1] = stops[i + 1];
    if (t >= p0 && t <= p1) {
      const f = (t - p0) / (p1 - p0);
      const r = Math.round(c0[0] + f * (c1[0] - c0[0]));
      const g = Math.round(c0[1] + f * (c1[1] - c0[1]));
      const b = Math.round(c0[2] + f * (c1[2] - c0[2]));
      return `rgb(${r}, ${g}, ${b})`;
    }
  }
  return '#DC2626';
}

export function getVegetationColor(ndvi: number): string {
  const t = Math.max(0, Math.min(1, (ndvi - 0.04) / 0.55));
  if (t < 0.2) return '#B91C1C';
  if (t < 0.4) return '#D97706';
  if (t < 0.6) return '#84CC16';
  if (t < 0.8) return '#22C55E';
  return '#0D9488';
}

export function getPopulationColor(density: number): string {
  if (density >= 35000) return '#DC2626';
  if (density >= 25000) return '#F97316';
  if (density >= 16000) return '#EAB308';
  if (density >= 9000) return '#38BDF8';
  return '#0EA5E9';
}

export function getVulnerabilityColor(score: number): string {
  if (score >= 0.72) return '#DC2626';
  if (score >= 0.54) return '#F97316';
  if (score >= 0.36) return '#EAB308';
  return '#22C55E';
}

export function getRiskBadgeClasses(tier: string): string {
  switch (tier.toLowerCase()) {
    case 'critical':
    case 'critical hotspot':
    case 'critical future hotspot':
      return 'bg-red-500/15 text-red-400 border border-red-500/35';
    case 'high':
    case 'high heat hotspot':
    case 'emerging hotspot':
    case 'high heat risk':
      return 'bg-orange-500/15 text-orange-400 border border-orange-500/35';
    case 'moderate':
    case 'medium':
    case 'moderate heat zone':
      return 'bg-yellow-500/15 text-yellow-300 border border-yellow-500/35';
    default:
      return 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/35';
  }
}

export const AVAILABLE_DATES = [
  { value: '2025-05', label: 'May 2025 (Peak Summer)' },
  { value: '2025-03', label: 'Mar 2025 (Pre-Summer)' },
  { value: '2025-08', label: 'Aug 2025 (Monsoon)' },
  { value: '2025-01', label: 'Jan 2025 (Winter)' },
  { value: '2024-05', label: 'May 2024 (Heatwave Peak)' },
  { value: '2022-05', label: 'May 2022 (Historical)' },
  { value: '2020-05', label: 'May 2020 (Baseline)' },
];
