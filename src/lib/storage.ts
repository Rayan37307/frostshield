import { estimateGrade } from './ctcae.ts';
import type { SymptomLog } from './ctcae.ts';
import type { Place, Weather } from './weather.ts';

export interface Settings {
  /** "YYYY-MM-DD" of the latest infusion. */
  infusionDate: string;
  cycleNumber: number;
  place: Place;
  unit: 'C' | 'F';
  initials: string;
  carePhone: string;
}

const LOGS = 'frostshield.logs.v2';
const SETTINGS = 'frostshield.settings.v2';
const WEATHER = 'frostshield.weather.v2';
const OLD_LOGS = 'frostshield.logs.v1';
const OLD_SETTINGS = 'frostshield.settings.v1';
const MAX_LOGS = 500;

function read(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Returns false when the browser refused to save, so the UI can say so. */
function write(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function isLog(v: any): v is SymptomLog {
  return (
    v &&
    typeof v.id === 'string' &&
    Number.isFinite(Date.parse(v.timestamp)) &&
    ['none', 'mild', 'severe'].includes(v.severity) &&
    ['none', 'tasks', 'selfcare'].includes(v.impact) &&
    Array.isArray(v.zones) &&
    Number.isFinite(v.cycleDay) &&
    Number.isFinite(v.cycleNumber) &&
    Number.isFinite(v.durationHours) &&
    (v.feltTemp === null || Number.isFinite(v.feltTemp))
  );
}

/** Bring version 1 check-ins forward. They never recorded an outdoor temperature. */
export function upgradeOldLog(v: any, cycleNumber: number): SymptomLog {
  const severity = v.severity === 'none' ? 'none' : v.severity === 'mild' ? 'mild' : 'severe';
  const impact = v.limitsDailyTasks ? 'tasks' : 'none';
  return {
    id: v.id,
    timestamp: v.timestamp,
    cycleNumber,
    cycleDay: v.cycleDay,
    severity,
    zones: v.zones,
    durationHours: v.durationHours,
    impact,
    trigger: severity === 'none' ? null : 'unsure',
    feltTemp: null,
    wore: null,
    grade: estimateGrade(severity, impact),
  };
}

export function loadLogs(): SymptomLog[] {
  const saved = read(LOGS);
  if (Array.isArray(saved)) return saved.filter(isLog).map((l) => ({ ...l, wore: l.wore ?? null }));
  const old = read(OLD_LOGS);
  if (!Array.isArray(old)) return [];
  const cycle = Number((read(OLD_SETTINGS) as any)?.cycleNumber) || 1;
  return old
    .filter((v: any) => v && Array.isArray(v.zones))
    .map((v: any) => upgradeOldLog(v, cycle))
    .filter(isLog);
}

export const saveLogs = (logs: SymptomLog[]) => write(LOGS, logs.slice(0, MAX_LOGS));

export function loadSettings(): Settings | null {
  const s = read(SETTINGS) as any;
  if (
    !s ||
    !/^\d{4}-\d{2}-\d{2}$/.test(s.infusionDate) ||
    !Number.isFinite(s.cycleNumber) ||
    !Number.isFinite(s.place?.latitude) ||
    !Number.isFinite(s.place?.longitude)
  ) {
    return null;
  }
  return {
    infusionDate: s.infusionDate,
    cycleNumber: s.cycleNumber,
    place: { name: String(s.place.name), latitude: s.place.latitude, longitude: s.place.longitude },
    unit: s.unit === 'F' ? 'F' : 'C',
    initials: typeof s.initials === 'string' ? s.initials : '',
    carePhone: typeof s.carePhone === 'string' ? s.carePhone : '',
  };
}

export const saveSettings = (s: Settings) => write(SETTINGS, s);

const placeKey = (p: Place) => `${p.latitude},${p.longitude}`;

export function loadWeather(place: Place): Weather | null {
  const saved = read(WEATHER) as any;
  return saved?.key === placeKey(place) && Array.isArray(saved.weather?.hours) ? saved.weather : null;
}

export const saveWeather = (place: Place, weather: Weather) =>
  write(WEATHER, { key: placeKey(place), weather });

export function eraseEverything(): void {
  try {
    [LOGS, SETTINGS, WEATHER, OLD_LOGS, OLD_SETTINGS].forEach((k) => window.localStorage.removeItem(k));
  } catch {
    /* storage is unavailable, so nothing was saved */
  }
}

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `log-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
