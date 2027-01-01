import type { BodyZone, SymptomLog, Wore } from './ctcae.ts';
import type { Settings } from './storage.ts';

export const degrees = (c: number, unit: Settings['unit']) => {
  const v = Math.round(unit === 'F' ? (c * 9) / 5 + 32 : c);
  return `${v === 0 ? 0 : v}°`.replace('-', '\u2212');
};

export const clock = (hour: number) =>
  `${hour % 12 === 0 ? 12 : hour % 12} ${hour % 24 < 12 ? 'am' : 'pm'}`;

export const span = (from: number, to: number) => {
  const a = clock(from);
  const b = clock(to);
  return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)}\u2013${b}` : `${a}\u2013${b}`;
};

export const ZONE_LABEL: Record<BodyZone, string> = {
  hands: 'Hands',
  feet: 'Feet',
  throat: 'Throat',
  jaw: 'Jaw',
  face: 'Face',
};

export const TRIGGER_LABEL: Record<NonNullable<SymptomLog['trigger']>, string> = {
  air: 'Cold air',
  swallow: 'Cold food or drink',
  touch: 'Touching something cold',
  unsure: 'Not sure',
};

export const WORE_LABEL: Record<Wore, string> = {
  both: 'Scarf and gloves',
  scarf: 'Only a scarf',
  gloves: 'Only gloves',
  neither: 'Neither',
};

export const DURATIONS = [
  { label: 'Minutes', hours: 1 },
  { label: 'A few hours', hours: 6 },
  { label: 'A day or two', hours: 24 },
  { label: '3 days or more', hours: 72 },
];

export const durationLabel = (h: number) =>
  h >= 72 ? '3+ days' : h >= 24 ? '1\u20132 days' : h > 1 ? 'Hours' : h > 0 ? 'Minutes' : '\u2013';

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
