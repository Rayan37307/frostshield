export type BodyZone = 'hands' | 'feet' | 'throat' | 'jaw' | 'face';
export type SeverityInput = 'none' | 'mild' | 'severe';
/** How much a symptom got in the way. Mirrors CTCAE's activities-of-daily-living wording. */
export type Impact = 'none' | 'tasks' | 'selfcare';
export type Trigger = 'air' | 'swallow' | 'touch' | 'unsure';
export type Wore = 'both' | 'scarf' | 'gloves' | 'neither';
export type Grade = 0 | 1 | 2 | 3;

export interface SymptomLog {
  id: string;
  /** When the check-in was saved (ISO). */
  timestamp: string;
  cycleNumber: number;
  /** Day since infusion; infusion day is day 1. */
  cycleDay: number;
  severity: SeverityInput;
  zones: BodyZone[];
  durationHours: number;
  impact: Impact;
  trigger: Trigger | null;
  /** Feels-like temperature the patient was actually out in. Null if they were not outside. */
  feltTemp: number | null;
  /** What covered them on that trip. Null if not outside or not answered. */
  wore: Wore | null;
  grade: Grade;
  /** They said it was hard to breathe or swallow. */
  breathing?: boolean;
}

export const LONG_EPISODE_HOURS = 72;
export const LATE_CYCLE_DAY = 10;

/**
 * Estimated CTCAE-style grade. CTCAE grades sensory symptoms by functional
 * impact (instrumental vs self-care activities), never by duration, so duration
 * is deliberately not an input. Only a clinician can assign a real grade.
 */
export function estimateGrade(severity: SeverityInput, impact: Impact): Grade {
  if (severity === 'none') return 0;
  if (impact === 'selfcare') return 3;
  if (impact === 'tasks' || severity === 'severe') return 2;
  return 1;
}

export type FlagId = 'breathing' | 'throat' | 'selfcare' | 'lasting' | 'worsening';

export interface CareFlag {
  id: FlagId;
  title: string;
  detail: string;
  /** 'today' = contact the team today; 'mention' = raise it before the next infusion. */
  urgency: 'today' | 'mention';
}

const DAY_MS = 86_400_000;

export function findCareFlags(logs: SymptomLog[], now: Date = new Date()): CareFlag[] {
  const recent = logs
    // No upper bound: a check-in saved a moment after `now` was read must still count.
    .filter((l) => Date.parse(l.timestamp) >= now.getTime() - 7 * DAY_MS)
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  const felt = recent.filter((l) => l.severity !== 'none');
  const flags: CareFlag[] = [];

  if (felt.some((l) => l.breathing)) {
    flags.push({
      id: 'breathing',
      title: 'Hard to breathe or swallow',
      detail: 'You logged this in the last 7 days. If it is happening now, get emergency help.',
      urgency: 'today',
    });
  } else if (felt.some((l) => l.severity === 'severe' && l.zones.includes('throat'))) {
    flags.push({
      id: 'throat',
      title: 'Strong throat symptoms',
      detail: 'You logged strong cold symptoms in your throat this week.',
      urgency: 'today',
    });
  }
  if (felt.some((l) => l.impact === 'selfcare')) {
    flags.push({
      id: 'selfcare',
      title: 'Hard to look after yourself',
      detail: 'Symptoms made dressing, washing or eating difficult.',
      urgency: 'today',
    });
  }
  if (felt.some((l) => l.durationHours >= LONG_EPISODE_HOURS || l.cycleDay >= LATE_CYCLE_DAY)) {
    flags.push({
      id: 'lasting',
      title: 'Symptoms are lasting',
      detail: 'They went on for 3 days or more, or were still there late in your cycle.',
      urgency: 'mention',
    });
  }
  const last = felt[felt.length - 1];
  const earlier = felt.slice(0, -1);
  if (last && last.grade >= 2 && earlier.some((l) => l.grade < last.grade)) {
    flags.push({
      id: 'worsening',
      title: 'Getting stronger',
      detail: 'Your latest symptoms were stronger than others in the last 7 days.',
      urgency: 'mention',
    });
  }
  return flags;
}
