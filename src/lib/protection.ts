import type { SymptomLog } from './ctcae.ts';
import { coldLine, outingsFrom } from './risk.ts';
import type { Learned } from './risk.ts';

export interface Tally {
  fine: number;
  total: number;
}

export interface CoverRecord {
  /** Trips in both a scarf and gloves. */
  both: Tally;
  /** Trips with only one of them, or neither. */
  less: Tally;
}

/** How far below the cold line a trip was, on that day of that cycle. */
export const depthOf = (l: SymptomLog, learned: Learned) =>
  coldLine(l.cycleDay, l.cycleNumber, learned) - (l.feltTemp as number);

/** Trips below the line by at least `minDepth`, where we know what was worn. */
export function coldTrips(logs: SymptomLog[], learned: Learned, minDepth = 0): SymptomLog[] {
  return outingsFrom(logs).filter((l) => {
    const depth = depthOf(l, learned);
    return l.wore !== null && depth > 0 && depth >= minDepth;
  });
}

/**
 * Plain counts from the patient's own trips. Depth below the line is used
 * instead of raw temperature, so a day 12 trip is not mistaken for day 3.
 */
export function coverRecord(logs: SymptomLog[], learned: Learned, minDepth = 0): CoverRecord {
  const record: CoverRecord = { both: { fine: 0, total: 0 }, less: { fine: 0, total: 0 } };
  for (const l of coldTrips(logs, learned, minDepth)) {
    const tally = l.wore === 'both' ? record.both : record.less;
    tally.total += 1;
    if (l.severity === 'none') tally.fine += 1;
  }
  return record;
}

const MIN_TRIPS = 3;
/** Trips up to 3 degrees milder than now still count as "this cold". */
const SIMILAR = 3;

export const recordForNow = (logs: SymptomLog[], learned: Learned, line: number, feels: number) =>
  coverRecord(logs, learned, Math.max(0, line - feels - SIMILAR));

/** Only say covering up works after 3 or more such trips, at least three quarters fine. */
export const coverWorks = ({ both }: CoverRecord) =>
  both.total >= MIN_TRIPS && both.fine / both.total >= 0.75;

export function describeRecord({ both, less }: CoverRecord): string {
  if (!both.total) return `you were fine on ${less.fine} of ${less.total} without both a scarf and gloves`;
  const first = `you were fine on ${both.fine} of ${both.total} in a scarf and gloves`;
  return less.total ? `${first}, and ${less.fine} of ${less.total} without both` : first;
}
