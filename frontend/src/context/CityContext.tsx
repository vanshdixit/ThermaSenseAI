import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import { CitySummary } from '../types/api';

interface CityContextValue {
  cities: CitySummary[];
  selectedCityId: string;
  selectedCity: CitySummary | null;
  setSelectedCityId: (id: string) => void;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  isDemoMode: boolean;
  dataModeLabel: string;
  loadingCities: boolean;
}

const CityContext = createContext<CityContextValue | null>(null);

export const CityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cities, setCities] = useState<CitySummary[]>([]);
  const [selectedCityId, setSelectedCityId] = useState<string>('indore');
  const [selectedDate, setSelectedDate] = useState<string>('2025-05');
  const [isDemoMode, setIsDemoMode] = useState<boolean>(true);
  const [dataModeLabel, setDataModeLabel] = useState<string>(
    'Demo Mode (City-Calibrated Synthetic Benchmark)'
  );
  const [loadingCities, setLoadingCities] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    Promise.all([api.getCities(), api.getHealth()])
      .then(([cityRes, healthRes]) => {
        if (!active) return;
        setCities(cityRes.cities || []);
        setIsDemoMode(Boolean(healthRes.is_demo_mode));
        setDataModeLabel(healthRes.data_mode_label || 'Demo Mode');
      })
      .catch((err) => {
        console.error('Failed loading initial cities/health:', err);
      })
      .finally(() => {
        if (active) setLoadingCities(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedCity =
    cities.find((c) => c.city_id === selectedCityId) || cities[0] || null;

  return (
    <CityContext.Provider
      value={{
        cities,
        selectedCityId,
        selectedCity,
        setSelectedCityId,
        selectedDate,
        setSelectedDate,
        isDemoMode,
        dataModeLabel,
        loadingCities,
      }}
    >
      {children}
    </CityContext.Provider>
  );
};

export function useCity(): CityContextValue {
  const ctx = useContext(CityContext);
  if (!ctx) throw new Error('useCity must be used inside CityProvider');
  return ctx;
}
