import type { HourPoint } from './risk.ts';

export interface Place {
  name: string;
  latitude: number;
  longitude: number;
}

export interface Weather {
  /** Local time at the place, "YYYY-MM-DDTHH:mm". */
  now: string;
  feels: number;
  temp: number;
  wind: number;
  hours: HourPoint[];
  utcOffset: number;
  fetchedAt: number;
}

export const BOSTON: Place = { name: 'Boston', latitude: 42.36, longitude: -71.06 };

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** About 1 km. Precise enough for weather, and avoids sharing an exact address. */
const coarse = (v: number) => Math.round(v * 100) / 100;

export function parseForecast(data: any): Weather {
  const c = data?.current;
  const h = data?.hourly;
  if (
    !isNumber(c?.apparent_temperature) ||
    !isNumber(c?.temperature_2m) ||
    !isNumber(c?.wind_speed_10m) ||
    typeof c?.time !== 'string' ||
    !Array.isArray(h?.time) ||
    !Array.isArray(h?.apparent_temperature) ||
    !Array.isArray(h?.temperature_2m)
  ) {
    throw new Error('The forecast came back incomplete.');
  }
  const hours: HourPoint[] = h.time
    .map((time: string, i: number) => ({
      time,
      feels: h.apparent_temperature[i],
      temp: h.temperature_2m[i],
    }))
    .filter((p: HourPoint) => isNumber(p.feels) && isNumber(p.temp));
  return {
    now: c.time,
    feels: c.apparent_temperature,
    temp: c.temperature_2m,
    wind: c.wind_speed_10m,
    hours,
    utcOffset: isNumber(data.utc_offset_seconds) ? data.utc_offset_seconds : 0,
    fetchedAt: Date.now(),
  };
}

export async function fetchWeather(place: Place, signal?: AbortSignal): Promise<Weather> {
  const params = new URLSearchParams({
    latitude: String(coarse(place.latitude)),
    longitude: String(coarse(place.longitude)),
    current: 'temperature_2m,apparent_temperature,wind_speed_10m',
    hourly: 'temperature_2m,apparent_temperature',
    forecast_days: '2',
    timezone: 'auto',
  });
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal });
  if (!res.ok) throw new Error('The weather service did not respond.');
  return parseForecast(await res.json());
}

/** Current local time at the forecast location, in the API's own format. */
export function localNow(w: Weather, at: number = Date.now()): string {
  return new Date(at + w.utcOffset * 1000).toISOString().slice(0, 16);
}

/** Forecast for the present hour, so an older saved forecast still moves with the clock. */
export function presentConditions(w: Weather, at: number = Date.now()) {
  const now = localNow(w, at);
  const fresh = at - w.fetchedAt < 45 * 60_000;
  const hour = w.hours.find((h) => h.time === `${now.slice(0, 13)}:00`);
  if (fresh) return { now, feels: w.feels, temp: w.temp };
  return hour ? { now, feels: hour.feels, temp: hour.temp } : null;
}

export async function findPlace(query: string): Promise<Place | null> {
  const params = new URLSearchParams({ name: query, count: '1', language: 'en', format: 'json' });
  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`);
  if (!res.ok) throw new Error('City search did not respond.');
  const hit = (await res.json())?.results?.[0];
  return hit ? { name: hit.name, latitude: coarse(hit.latitude), longitude: coarse(hit.longitude) } : null;
}

export function myPosition(): Promise<Place> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Location is not available.'));
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          name: 'Your area',
          latitude: coarse(p.coords.latitude),
          longitude: coarse(p.coords.longitude),
        }),
      () => reject(new Error('Location was not shared. Type a city instead.')),
      { timeout: 10_000 }
    );
  });
}
