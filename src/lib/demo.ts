import { estimateGrade } from './ctcae.ts';
import type { BodyZone, Impact, SeverityInput, SymptomLog } from './ctcae.ts';
import type { Settings } from './storage.ts';
import { BOSTON } from './weather.ts';

export function dateInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Sample patient: cycle 4, day 9, more sensitive than the cautious default. */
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
    place: BOSTON,
    unit: 'C',
    initials: 'M.R.',
    carePhone: '',
  };
  type Row = [
    cyclesBack: number, day: number, feltTemp: number | null, severity: SeverityInput,
    zones?: BodyZone[], impact?: Impact, hours?: number, trigger?: SymptomLog['trigger'],
  ];
  const rows: Row[] = [
    [2, 2, 15, 'mild', ['hands'], 'none', 1],
    [2, 4, 19, 'mild', ['hands'], 'none', 1],
    [2, 7, 17, 'none'],
    [2, 9, 9, 'mild', ['hands', 'face'], 'none', 1],
    [2, 10, 7, 'none'],
    [2, 12, 10, 'none'],
    [1, 2, 12, 'severe', ['throat', 'hands'], 'tasks', 24],
    [1, 3, null, 'mild', ['throat'], 'none', 1, 'swallow'],
    [1, 5, 18, 'mild', ['hands', 'jaw'], 'tasks', 6],
    [1, 8, 14, 'mild', ['hands'], 'none', 1],
    [1, 11, 8, 'mild', ['hands'], 'none', 1],
    [1, 13, 11, 'none'],
    [0, 2, 9, 'severe', ['hands', 'face'], 'tasks', 24],
    [0, 4, null, 'mild', ['hands'], 'none', 1, 'touch'],
    [0, 6, 13, 'mild', ['hands', 'feet'], 'none', 6],
    [0, 8, 4, 'severe', ['hands', 'jaw'], 'tasks', 24],
  ];
  const logs = rows.map(([back, day, feltTemp, severity, zones = [], impact = 'none', hours = 0, trigger], i) => ({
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
    grade: estimateGrade(severity, impact),
  }));
  return { settings, logs: logs.reverse() };
}
