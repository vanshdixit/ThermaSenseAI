/** REST API client for ThermaSense AI FastAPI backend. */

const API_BASE =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL ||
  '/api/v1';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      detail = errBody.detail || detail;
    } catch {
      // keep status text
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getHealth: () => request<any>('/health'),

  getCities: (q?: string) =>
    request<{ count: number; cities: any[] }>(
      q ? `/cities?q=${encodeURIComponent(q)}` : '/cities'
    ),

  getHeatmap: (cityId: string, date = '2025-05') =>
    request<any>(`/heatmap/${encodeURIComponent(cityId)}?date=${encodeURIComponent(date)}`),

  compareHeatmaps: (cityId: string, baselineDate: string, comparisonDate: string) =>
    request<any>(
      `/heatmap/${encodeURIComponent(cityId)}/compare?baseline_date=${encodeURIComponent(
        baselineDate
      )}&comparison_date=${encodeURIComponent(comparisonDate)}`
    ),

  getHistorical: (cityId: string, startYear = 2019, endYear = 2025) =>
    request<any>(
      `/historical/${encodeURIComponent(cityId)}?start_year=${startYear}&end_year=${endYear}`
    ),

  getPredictions: (
    cityId: string,
    horizonMonths = 24,
    targetYear = 2027,
    targetMonth = 5
  ) =>
    request<any>(
      `/predictions/${encodeURIComponent(
        cityId
      )}?horizon_months=${horizonMonths}&target_year=${targetYear}&target_month=${targetMonth}`
    ),

  getRecommendations: (
    cityId: string,
    params: {
      date?: string;
      intervention_type?: string;
      priority_level?: string;
      zone_id?: string;
      sort_by?: string;
    } = {}
  ) => {
    const qs = new URLSearchParams();
    if (params.date) qs.set('date', params.date);
    if (params.intervention_type && params.intervention_type !== 'all')
      qs.set('intervention_type', params.intervention_type);
    if (params.priority_level && params.priority_level !== 'all')
      qs.set('priority_level', params.priority_level);
    if (params.zone_id && params.zone_id !== 'all') qs.set('zone_id', params.zone_id);
    if (params.sort_by) qs.set('sort_by', params.sort_by);
    const query = qs.toString();
    return request<any>(`/recommendations/${encodeURIComponent(cityId)}${query ? `?${query}` : ''}`);
  },

  runOptimization: (payload: {
    city_id: string;
    budget_inr: number;
    objective: 'balanced' | 'max_cooling' | 'max_population' | 'max_equity';
    target_zone_ids?: string[] | null;
    min_feasibility?: number;
    date?: string;
  }) =>
    request<any>('/optimize', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  runSimulation: (payload: {
    city_id: string;
    date?: string;
    target_zone_ids?: string[] | null;
    trees_planted: number;
    vegetation_increase_pct: number;
    green_roof_pct: number;
    reflective_roof_pct: number;
    cool_pavement_pct: number;
  }) =>
    request<any>('/simulate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  saveScenario: (payload: any) =>
    request<any>('/simulate/scenarios', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listScenarios: (cityId?: string) =>
    request<{ scenarios: any[] }>(
      cityId ? `/simulate/scenarios?city_id=${encodeURIComponent(cityId)}` : '/simulate/scenarios'
    ),

  deleteScenario: (id: number) =>
    request<{ deleted: boolean }>(`/simulate/scenarios/${id}`, {
      method: 'DELETE',
    }),

  getVulnerability: (cityId: string, date = '2025-05') =>
    request<any>(
      `/vulnerability/${encodeURIComponent(cityId)}?date=${encodeURIComponent(date)}`
    ),

  previewReport: (payload: any) =>
    request<any>('/reports/preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  downloadReport: async (format: 'pdf' | 'csv', payload: any): Promise<void> => {
    const res = await fetch(`${API_BASE}/reports/export/${format}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`Failed to export ${format.toUpperCase()} report`);
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ThermaSenseAI_${payload.city_id}_${payload.date || '2025-05'}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },

  getMethodology: () => request<any>('/methodology'),
};
