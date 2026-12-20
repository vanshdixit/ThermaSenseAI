/** Shared TypeScript interfaces matching ThermaSense AI FastAPI responses. */

export interface CitySummary {
  city_id: string;
  name: string;
  state: string;
  country: string;
  center_lat: number;
  center_lon: number;
  default_zoom: number;
  climate_zone: string;
  population_total: number;
  zone_count?: number;
  is_primary_validated: boolean;
}

export interface ProvenanceInfo {
  mode: string;
  label: string;
  is_demo: boolean;
  sources?: string[];
  disclaimer: string;
  geopandas_validated?: boolean;
  raster_cache_geotiff?: string | null;
}

export interface ZoneData {
  city_id: string;
  zone_id: string;
  name: string;
  lat: number;
  lon: number;
  area_km2: number;
  land_use: string;
  year: number;
  month: number;
  date: string;
  lst_c: number;
  air_temp_c: number;
  rural_baseline_lst_c: number;
  uhi_intensity_c: number;
  ndvi: number;
  ndbi: number;
  vegetation_pct: number;
  built_up_pct: number;
  impervious_pct: number;
  roof_area_pct: number;
  road_area_pct: number;
  open_land_pct: number;
  population_density: number;
  population_est: number;
  socioeconomic_vuln: number;
  elevation_m: number;
  humidity_pct: number;
  solar_radiation_wm2: number;
  wind_speed_ms: number;
  hotspot_z_score: number;
  hotspot_category: string;
  is_hotspot: boolean;
  hvi_score: number;
  vulnerability_category: 'Critical' | 'High' | 'Moderate' | 'Low';
  vulnerability_rank: number;
  hvi_components: {
    heat_intensity_norm: number;
    population_density_norm: number;
    vegetation_scarcity_norm: number;
    built_up_density_norm: number;
    socioeconomic_vuln_norm: number;
  };
  delta_lst_c?: number;
}

export interface HeatGridPoint {
  lat: number;
  lon: number;
  lst_c: number;
  intensity: number;
}

export interface GeoJSONFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    id: string;
    properties: ZoneData;
    geometry: {
      type: 'Polygon';
      coordinates: number[][][];
    };
  }>;
}

export interface HeatmapSnapshot {
  city: CitySummary;
  date: string;
  provenance: ProvenanceInfo;
  summary: {
    avg_lst_c: number;
    max_lst_c: number;
    min_lst_c: number;
    avg_air_temp_c: number;
    avg_uhi_intensity_c: number;
    hotspot_count: number;
    total_zones: number;
    vegetation_coverage_pct: number;
    built_up_coverage_pct: number;
    high_risk_population: number;
    analyzed_population: number;
    critical_vulnerability_zones: number;
    avg_hvi_score: number;
  };
  vulnerability_methodology: {
    formula: string;
    weights: Record<string, number>;
    thresholds: Record<string, string>;
    normalization: string;
    missing_data: Array<{ indicator: string; status: string; impact: string }>;
  };
  zones: ZoneData[];
  geojson: GeoJSONFeatureCollection;
  heat_grid: HeatGridPoint[];
}

export interface RecommendationItem {
  recommendation_id: string;
  zone_id: string;
  zone_name: string;
  lat: number;
  lon: number;
  land_use: string;
  intervention_type: string;
  intervention_name: string;
  category: string;
  scale_units: number;
  unit_label: string;
  estimated_cost_inr: number;
  cooling_potential_c: number;
  cooling_range_c: [number, number];
  population_benefiting: number;
  feasibility_score: number;
  priority_score: number;
  priority_level: string;
  hvi_score: number;
  zone_lst_c: number;
  zone_ndvi: number;
  environmental_benefits: Record<string, number | string>;
  explanation: string;
  evidence_citation: string;
  maintenance_note: string;
}

export interface SavedScenarioItem {
  id: number;
  name: string;
  city_id: string;
  trees_planted: number;
  vegetation_increase_pct: number;
  green_roof_pct: number;
  reflective_roof_pct: number;
  cool_pavement_pct: number;
  estimated_cooling_c: number;
  estimated_cost_inr: number;
  population_benefiting: number;
  hotspot_reduction: number;
  created_at: string;
}
