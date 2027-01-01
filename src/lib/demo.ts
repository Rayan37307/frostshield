import { estimateGrade } from './ctcae.ts';
import type { BodyZone, Impact, SeverityInput, SymptomLog, Wore } from './ctcae.ts';
import type { Settings } from './storage.ts';
import { LONDON } from './weather.ts';

export function dateInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Made-up patient: cycle 4, day 9, more sensitive than the default, and helped by covering up. */
export function demoData(now: Date = new Date()): { settings: Settings; logs: SymptomLog[] } {
  const ago = (days: number, hour = 12) => {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    d.setHours(hour, 10, 0, 0);
    return d;
  };
  const TODAY_DAY = 9;
  const settings: Settings = {
    infusionDate: dateInput(ago(TODAY_DAY - 1)),
    cycleNumber: 4,
    place: LONDON,
    unit: 'C',
    initials: 'M.R.',
    carePhone: '',
  };
  type Row = [
    cyclesBack: number, day: number, feltTemp: number | null, wore: Wore | null, severity: SeverityInput,
    zones?: BodyZone[], impact?: Impact, hours?: number, trigger?: SymptomLog['trigger'],
  ];
  const rows: Row[] = [
    [2, 2, 2, 'neither', 'mild', ['hands'], 'none', 1],
    [2, 4, 2, 'both', 'none'],
    [2, 6, 13, 'gloves', 'mild', ['face'], 'none', 1],
    [2, 8, 14, 'neither', 'mild', ['hands'], 'none', 1],
    [2, 10, 10, 'neither', 'none'],
    [2, 12, 8, 'neither', 'mild', ['hands'], 'none', 1],
    [2, 13, 7, 'neither', 'none'],
    [1, 2, 3, 'neither', 'severe', ['throat', 'hands'], 'tasks', 24],
    [1, 3, null, null, 'mild', ['throat'], 'none', 1, 'swallow'],
    [1, 5, 4, 'both', 'none'],
    [1, 7, 1, 'both', 'none'],
    [1, 9, 1, 'scarf', 'mild', ['hands'], 'none', 6],
    [1, 11, 11, 'neither', 'none'],
    [1, 13, 1, 'scarf', 'none'],
    [0, 2, 0, 'both', 'mild', ['hands', 'face'], 'none', 6],
    [0, 4, null, null, 'mild', ['hands'], 'none', 1, 'touch'],
    [0, 6, -1, 'both', 'none'],
    [0, 8, 0, 'gloves', 'severe', ['face', 'jaw'], 'tasks', 24],
  ];
  const logs = rows.map(([back, day, feltTemp, wore, severity, zones = [], impact = 'none', hours = 0, trigger], i) => ({
    id: `demo-${i}`,
    timestamp: ago(back * 14 + TODAY_DAY - day).toISOString(),
    cycleNumber: settings.cycleNumber - back,
    cycleDay: day,
    severity,
    zones,
    durationHours: hours,
    impact,
    trigger: severity === 'none' ? null : trigger ?? 'air',
    feltTemp,
    wore,
    grade: estimateGrade(severity, impact),
  }));
  return { settings, logs: logs.reverse() };
}
