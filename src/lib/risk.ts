import type { SymptomLog } from './ctcae.ts';

/**
 * The "cold line": the feels-like temperature below which this patient is
 * asked to cover up. It starts from a cautious default for where they are in
 * their cycle, then shifts to fit their own check-ins.
 *
 * All numbers here are product defaults, NOT clinically validated cut-offs.
 * What the evidence supports is the shape: in Pachman et al. 2015 (PMC4606060)
 * acute symptoms peaked at day 3, then improved, and were about twice as
 * severe in later cycles as in cycle 1.
 */
export type PhaseId = 'peak' | 'easing' | 'steadier';

export interface Phase {
  id: PhaseId;
  label: string;
  note: string;
  defaultLine: number;
}

export const PHASES: Record<PhaseId, Phase> = {
  peak: {
    id: 'peak',
    label: 'Most sensitive',
    note: 'Cold symptoms tend to be strongest in the first days, around day 3.',
    defaultLine: 16,
  },
  easing: {
    id: 'easing',
    label: 'Easing',
    note: 'Symptoms usually start to settle now, though everyone is different.',
    defaultLine: 11,
  },
  steadier: {
    id: 'steadier',
    label: 'Steadier',
    note: 'Many people handle cold better now. Some still feel it, and that is worth logging.',
    defaultLine: 5,
  },
};

const MS_DAY = 86_400_000;

/** Calendar-day difference, so daylight saving changes cannot shift the day. */
export function cycleDayOn(infusionDate: string, on: Date): number {
  const [y, m, d] = infusionDate.split('-').map(Number);
  const start = Date.UTC(y, m - 1, d);
  const day = Date.UTC(on.getFullYear(), on.getMonth(), on.getDate());
  return Math.max(1, Math.round((day - start) / MS_DAY) + 1);
}

export function phaseFor(cycleDay: number, cycleNumber: number): Phase {
  const extra = cycleNumber >= 2 ? 1 : 0; // later cycles tend to be stronger
  if (cycleDay <= 4 + extra) return PHASES.peak;
  if (cycleDay <= 8 + extra) return PHASES.easing;
  return PHASES.steadier;
}

export const MIN_OUTINGS = 5;
export const MIN_SYMPTOM_OUTINGS = 2;
const MIN_SHIFT = -4; // be slow to relax
const MAX_SHIFT = 8; // be quicker to protect

export interface Learned {
  ready: boolean;
  outings: number;
  symptomatic: number;
  /** Degrees added to the default line. Positive = more sensitive than default. */
  shift: number;
  /** Outings the fitted line explains, out of `outings`. */
  explained: number;
}

/** Check-ins that say something about outdoor air. */
export function outingsFrom(logs: SymptomLog[]): SymptomLog[] {
  return logs.filter(
    (l) => l.feltTemp !== null && (l.severity === 'none' || l.trigger === 'air')
  );
}

/**
 * Outings that can move the line. Feeling fine only counts when nothing was
 * covering them: being fine in a scarf and gloves shows that covering up works,
 * not that the cold is safe. Symptoms always count.
 */
const teaches = (l: SymptomLog) => l.severity !== 'none' || l.wore === 'neither';

/**
 * One-parameter fit: find the shift that best separates "felt fine" outings
 * from "had symptoms" outings. Missing a symptom costs twice a false warning;
 * ties go to the smallest change, then to the more cautious direction.
 */
export function learnShift(logs: SymptomLog[]): Learned {
  const outings = outingsFrom(logs).filter(teaches);
  const symptomatic = outings.filter((l) => l.severity !== 'none').length;
  const miss = (shift: number) => {
    let cost = 0;
    let wrong = 0;
    for (const l of outings) {
      const line = phaseFor(l.cycleDay, l.cycleNumber).defaultLine + shift;
      const predicted = (l.feltTemp as number) < line;
      const actual = l.severity !== 'none';
      if (predicted === actual) continue;
      wrong += 1;
      cost += actual ? 2 : 1;
    }
    return { cost, wrong };
  };

  const ready = outings.length >= MIN_OUTINGS && symptomatic >= MIN_SYMPTOM_OUTINGS;
  let shift = 0;
  if (ready) {
    let best = miss(0).cost;
    for (let size = 1; size <= MAX_SHIFT; size += 1) {
      for (const candidate of [size, -size]) {
        if (candidate < MIN_SHIFT) continue;
        const { cost } = miss(candidate);
        if (cost < best) {
          best = cost;
          shift = candidate;
        }
      }
    }
  }
  return {
    ready,
    outings: outings.length,
    symptomatic,
    shift,
    explained: outings.length - miss(shift).wrong,
  };
}

export function coldLine(cycleDay: number, cycleNumber: number, learned: Learned): number {
  return phaseFor(cycleDay, cycleNumber).defaultLine + learned.shift;
}

export type Level = 'easy' | 'cover' | 'limit';

/** Within 10 degrees under the line: cover up. Further below: keep it short. */
export function levelFor(feltTemp: number, line: number): Level {
  if (feltTemp >= line) return 'easy';
  return feltTemp >= line - 10 ? 'cover' : 'limit';
}

export interface HourPoint {
  /** Local time at the forecast location, "YYYY-MM-DDTHH:00". */
  time: string;
  feels: number;
  temp: number;
}

export interface OutWindow {
  hours: HourPoint[];
  startHour: number;
  /** Exclusive. */
  endHour: number;
  level: Level;
  day: 'today' | 'tomorrow';
}

const FIRST_HOUR = 7;
const LAST_HOUR = 21;
const WINDOW = 2;

export const hourOf = (time: string): number => Number(time.slice(11, 13));

/**
 * The hours to plan around: from now until 9pm, or tomorrow once today has
 * less than a full window left.
 */
export function planningHours(hours: HourPoint[], now: string) {
  const today = now.slice(0, 10);
  const nowHour = `${now.slice(0, 13)}:00`;
  const daytime = hours.filter((h) => hourOf(h.time) >= FIRST_HOUR && hourOf(h.time) < LAST_HOUR);
  const left = daytime.filter((h) => h.time.startsWith(today) && h.time >= nowHour);
  if (left.length >= WINDOW) return { day: 'today' as const, hours: left };
  return { day: 'tomorrow' as const, hours: daytime.filter((h) => h.time.slice(0, 10) > today) };
}

/** Warmest two-hour stretch, widened while neighbours are nearly as mild. */
export function bestWindow(hours: HourPoint[], now: string, line: number): OutWindow | null {
  const plan = planningHours(hours, now);
  const list = plan.hours;
  if (list.length < WINDOW) return null;
  let start = 0;
  let best = -Infinity;
  for (let i = 0; i + WINDOW <= list.length; i += 1) {
    const coldest = Math.min(...list.slice(i, i + WINDOW).map((h) => h.feels));
    if (coldest > best) {
      best = coldest;
      start = i;
    }
  }
  let end = start + WINDOW;
  const level = levelFor(best, line);
  const fits = (h: HourPoint) => h.feels >= best - 0.5 && levelFor(h.feels, line) === level;
  while (start > 0 && end - start < 4 && fits(list[start - 1])) start -= 1;
  while (end < list.length && end - start < 4 && fits(list[end])) end += 1;
  const picked = list.slice(start, end);
  return {
    hours: picked,
    startHour: hourOf(picked[0].time),
    endHour: hourOf(picked[picked.length - 1].time) + 1,
    level,
    day: plan.day,
  };
}

export interface ColdItem {
  id: string;
  label: string;
  temp: number;
  tip: string;
  avoid: boolean;
}

/** Touch and swallowing get a stricter line than air. */
const CONTACT_MARGIN = 4;

export function coldItems(outdoorTemp: number, line: number): ColdItem[] {
  const limit = line + CONTACT_MARGIN;
  return [
    { id: 'wheel', label: 'Steering wheel, door handles', temp: outdoorTemp, tip: 'Put gloves on before you reach for them.' },
    { id: 'freezer', label: 'Freezer', temp: -18, tip: 'Keep oven mitts next to it, or ask someone.' },
    { id: 'fridge', label: 'Fridge food and drinks', temp: 4, tip: 'Let it reach room temperature first.' },
    { id: 'tap', label: 'Cold tap', temp: 10, tip: 'Run it warm before your hands go in.' },
    { id: 'room', label: 'Room-temperature drink', temp: 21, tip: 'A good default right now.' },
  ].map((i) => ({ ...i, avoid: i.temp < limit }));
}
