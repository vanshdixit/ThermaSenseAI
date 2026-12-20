import React from 'react';
import { LucideIcon } from 'lucide-react';
import { AnimatedNumber } from './AnimatedNumber';

interface StatCardProps {
  label: string;
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  formatter?: (val: number) => string;
  subtext?: string;
  icon: LucideIcon;
  accent?: 'teal' | 'sky' | 'orange' | 'red' | 'emerald';
  loading?: boolean;
}

const ACCENT_MAP = {
  teal: 'text-[#2DD4BF] bg-[#2DD4BF]/10 border-[#2DD4BF]/25',
  sky: 'text-[#38BDF8] bg-[#38BDF8]/10 border-[#38BDF8]/25',
  orange: 'text-orange-400 bg-orange-500/10 border-orange-500/25',
  red: 'text-red-400 bg-red-500/10 border-red-500/25',
  emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  decimals = 1,
  prefix = '',
  suffix = '',
  formatter,
  subtext,
  icon: Icon,
  accent = 'teal',
  loading = false,
}) => {
  if (loading) {
    return (
      <div className="ts-card rounded-2xl p-5 animate-pulse">
        <div className="flex items-center justify-between mb-3">
          <div className="h-3.5 w-28 bg-slate-700/60 rounded" />
          <div className="h-9 w-9 bg-slate-700/60 rounded-xl" />
        </div>
        <div className="h-8 w-24 bg-slate-700/70 rounded mb-2" />
        <div className="h-3 w-36 bg-slate-800 rounded" />
      </div>
    );
  }

  return (
    <div className="ts-card ts-card-hover rounded-2xl p-5 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
          {label}
        </span>
        <div className={`p-2 rounded-xl border ${ACCENT_MAP[accent]}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <div className="mt-3">
        <div className="font-display text-2xl sm:text-3xl font-bold text-[#F1F5F9] tracking-tight">
          <AnimatedNumber
            value={value}
            decimals={decimals}
            prefix={prefix}
            suffix={suffix}
            formatter={formatter}
          />
        </div>
        {subtext && (
          <p className="mt-1.5 text-xs text-[#94A3B8] leading-snug">{subtext}</p>
        )}
      </div>
    </div>
  );
};
