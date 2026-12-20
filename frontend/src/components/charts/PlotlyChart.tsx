import React, { useEffect, useRef } from 'react';
// @ts-ignore - plotly.js-dist-min ships UMD bundle
import Plotly from 'plotly.js-dist-min';

interface PlotlyChartProps {
  data: any[];
  layout?: Record<string, any>;
  config?: Record<string, any>;
  className?: string;
  height?: number;
}

export const PlotlyChart: React.FC<PlotlyChartProps> = ({
  data,
  layout = {},
  config = {},
  className = '',
  height = 310,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const mergedLayout = {
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(8,15,20,0.35)',
      font: {
        family: 'Inter, system-ui, sans-serif',
        color: '#94A3B8',
        size: 11,
      },
      margin: { t: 28, r: 18, b: 42, l: 48 },
      height,
      xaxis: {
        gridcolor: 'rgba(148, 163, 184, 0.1)',
        zerolinecolor: 'rgba(148, 163, 184, 0.16)',
        tickfont: { color: '#94A3B8', size: 11 },
        ...(layout.xaxis || {}),
      },
      yaxis: {
        gridcolor: 'rgba(148, 163, 184, 0.1)',
        zerolinecolor: 'rgba(148, 163, 184, 0.16)',
        tickfont: { color: '#94A3B8', size: 11 },
        ...(layout.yaxis || {}),
      },
      legend: {
        orientation: 'h',
        y: -0.22,
        x: 0,
        font: { color: '#CBD5E1', size: 11 },
        ...(layout.legend || {}),
      },
      hoverlabel: {
        bgcolor: '#101C24',
        bordercolor: '#2DD4BF',
        font: { color: '#F1F5F9', family: 'Inter, sans-serif', size: 12 },
      },
      ...layout,
    };

    const mergedConfig = {
      responsive: true,
      displaylogo: false,
      modeBarButtonsToRemove: ['lasso2d', 'select2d', 'autoScale2d'],
      ...config,
    };

    Plotly.react(el, data, mergedLayout, mergedConfig);

    const observer = new ResizeObserver(() => {
      if (containerRef.current) {
        Plotly.Plots.resize(containerRef.current);
      }
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
    };
  }, [data, layout, config, height]);

  useEffect(() => {
    return () => {
      if (containerRef.current) {
        Plotly.purge(containerRef.current);
      }
    };
  }, []);

  return <div ref={containerRef} className={`w-full ${className}`} style={{ minHeight: height }} />;
};
