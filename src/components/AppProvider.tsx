'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { SymptomLog } from '@/lib/ctcae';
import { coldLine, cycleDayOn, learnShift, phaseFor } from '@/lib/risk';
import type { Learned, Phase } from '@/lib/risk';
import { demoData } from '@/lib/demo';
import * as storage from '@/lib/storage';
import type { Settings } from '@/lib/storage';
import { fetchWeather } from '@/lib/weather';
import type { Weather } from '@/lib/weather';

const DEMO_FLAG = 'frostshield.demo';

interface AppState {
  ready: boolean;
  demo: boolean;
  settings: Settings | null;
  logs: SymptomLog[];
  weather: Weather | null;
  weatherError: boolean;
  saveFailed: boolean;
  now: Date;
  day: number;
  phase: Phase;
  learned: Learned;
  line: number;
  updateSettings: (s: Settings) => void;
  addLog: (l: SymptomLog) => void;
  removeLog: (id: string) => void;
  startDemo: () => void;
  exitDemo: () => void;
  erase: () => void;
  refreshWeather: () => void;
}

const Context = createContext<AppState | null>(null);

export function useApp(): AppState {
  const value = useContext(Context);
  if (!value) throw new Error('useApp must be used inside AppProvider');
  return value;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [demo, setDemo] = useState(false);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [logs, setLogs] = useState<SymptomLog[]>([]);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [weatherError, setWeatherError] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [refresh, setRefresh] = useState(0);

  const loadOwn = useCallback(() => {
    setDemo(false);
    setSettings(storage.loadSettings());
    setLogs(storage.loadLogs());
  }, []);

  // The sample patient lives in memory only, so it can never overwrite real check-ins.
  const startDemo = useCallback(() => {
    const sample = demoData();
    try { sessionStorage.setItem(DEMO_FLAG, '1'); } catch { /* demo just ends on reload */ }
    setDemo(true);
    setSettings(sample.settings);
    setLogs(sample.logs);
  }, []);

  const exitDemo = useCallback(() => {
    try { sessionStorage.removeItem(DEMO_FLAG); } catch { /* nothing to clear */ }
    loadOwn();
  }, [loadOwn]);

  useEffect(() => {
    let wasDemo = false;
    try { wasDemo = sessionStorage.getItem(DEMO_FLAG) === '1'; } catch { /* treat as no */ }
    // A shared link ending in ?demo opens the sample patient. Drop it so leaving the demo sticks.
    if (new URLSearchParams(window.location.search).has('demo')) {
      wasDemo = true;
      window.history.replaceState(null, '', window.location.pathname);
    }
    if (wasDemo) startDemo();
    else loadOwn();
    setReady(true);
    const tick = setInterval(() => setNow(new Date()), 60_000);
    const weatherTick = setInterval(() => setRefresh((n) => n + 1), 30 * 60_000);
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      setNow(new Date());
      setRefresh((n) => n + 1);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(tick);
      clearInterval(weatherTick);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [loadOwn, startDemo]);

  const lat = settings?.place.latitude;
  const lon = settings?.place.longitude;
  useEffect(() => {
    if (lat === undefined || lon === undefined) return;
    const place = { name: '', latitude: lat, longitude: lon };
    const abort = new AbortController();
    setWeather(storage.loadWeather(place));
    setWeatherError(false);
    fetchWeather(place, abort.signal)
      .then((w) => {
        setWeather(w);
        setNow(new Date());
        storage.saveWeather(place, w);
      })
      .catch(() => {
        if (!abort.signal.aborted) setWeatherError(true);
      });
    return () => abort.abort();
  }, [lat, lon, refresh]);

  const updateSettings = useCallback((s: Settings) => {
    setSettings(s);
    if (!demo) setSaveFailed(!storage.saveSettings(s));
  }, [demo]);

  const putLogs = useCallback((next: SymptomLog[]) => {
    setLogs(next);
    if (!demo) setSaveFailed(!storage.saveLogs(next));
  }, [demo]);

  const learned = useMemo(() => learnShift(logs), [logs]);
  const day = settings ? cycleDayOn(settings.infusionDate, now) : 1;
  const cycle = settings?.cycleNumber ?? 1;

  const value: AppState = {
    ready, demo, settings, logs, weather, weatherError, saveFailed, now, day, learned,
    phase: phaseFor(day, cycle),
    line: coldLine(day, cycle, learned),
    updateSettings,
    addLog: (l) => putLogs([l, ...logs]),
    removeLog: (id) => putLogs(logs.filter((l) => l.id !== id)),
    startDemo,
    exitDemo,
    erase: () => {
      storage.eraseEverything();
      loadOwn();
    },
    refreshWeather: () => setRefresh((n) => n + 1),
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
