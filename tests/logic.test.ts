import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateGrade, findCareFlags } from '../src/lib/ctcae.ts';
import type { SymptomLog } from '../src/lib/ctcae.ts';
import { bestWindow, coldItems, coldLine, cycleDayOn, learnShift, levelFor, phaseFor, planningHours } from '../src/lib/risk.ts';
import { coverRecord, coverWorks, describeRecord, recordForNow } from '../src/lib/protection.ts';
import { demoData } from '../src/lib/demo.ts';
import { upgradeOldLog } from '../src/lib/storage.ts';
import { degrees, span } from '../src/lib/format.ts';
import { parseForecast, presentConditions } from '../src/lib/weather.ts';

const NOW = new Date(2027, 0, 5, 15, 0);
const log = (o: Partial<SymptomLog> = {}): SymptomLog => ({
  id: 'x', timestamp: new Date(NOW.getTime() - 3_600_000).toISOString(), cycleNumber: 2, cycleDay: 3,
  severity: 'mild', zones: ['hands'], durationHours: 1, impact: 'none', trigger: 'air', feltTemp: 5, wore: 'neither', grade: 1, ...o,
});
const day = (date: string, f: (h: number) => number) =>
  Array.from({ length: 24 }, (_, h) => ({ time: `${date}T${String(h).padStart(2, '0')}:00`, feels: f(h), temp: f(h) }));

test('infusion day is day 1 and phases follow the cycle', () => {
  assert.equal(cycleDayOn('2027-01-05', NOW), 1);
  assert.equal(cycleDayOn('2026-12-28', NOW), 9);
  assert.equal(cycleDayOn('2027-03-13', new Date(2027, 2, 15, 0, 30)), 3);
  assert.equal(phaseFor(3, 1).id, 'peak');
  assert.equal(phaseFor(5, 1).id, 'easing');
  assert.equal(phaseFor(5, 4).id, 'peak');
  assert.equal(phaseFor(12, 4).id, 'steadier');
});

test('the same weather gives different answers on day 3 and day 12', () => {
  const none = learnShift([]);
  assert.equal(levelFor(8, coldLine(3, 2, none)), 'cover');
  assert.equal(levelFor(8, coldLine(12, 2, none)), 'easy');
});

test('grade depends on function, not duration', () => {
  assert.equal(estimateGrade('none', 'none'), 0);
  assert.equal(estimateGrade('mild', 'none'), 1);
  assert.equal(estimateGrade('mild', 'tasks'), 2);
  assert.equal(estimateGrade('severe', 'none'), 2);
  assert.equal(estimateGrade('mild', 'selfcare'), 3);
});

test('learning waits for enough outings', () => {
  const l = learnShift([log(), log()]);
  assert.equal(l.ready, false);
  assert.equal(l.shift, 0);
});

test('learning raises the line for a more sensitive patient', () => {
  const logs = [20, 19, 18].map((t) => log({ feltTemp: t })).concat([22, 23].map((t) => log({ feltTemp: t, severity: 'none' })));
  const l = learnShift(logs);
  assert.equal(l.shift, 5);
  assert.equal(l.explained, 5);
});

test('learning never relaxes the line by more than 4 degrees', () => {
  const logs = [-5, 0, 2, 4, 6, 8].map((t) => log({ feltTemp: t, severity: 'none' })).concat([-9, -10].map((t) => log({ feltTemp: t })));
  assert.ok(learnShift(logs).shift >= -4);
});

test('cold drinks and indoor check-ins do not move the outdoor line', () => {
  const l = learnShift([log({ trigger: 'swallow' }), log({ trigger: 'touch' }), log({ feltTemp: null, severity: 'none' })]);
  assert.equal(l.outings, 0);
});

test('feeling fine while covered up never relaxes the line', () => {
  const sore = [-9, -10, 4].map((t) => log({ feltTemp: t }));
  const fine = (wore: SymptomLog['wore']) => [12, 13, 14, 15, 15].map((t) => log({ feltTemp: t, severity: 'none', wore }));
  assert.ok(learnShift([...sore, ...fine('neither')]).shift < 0);
  assert.equal(learnShift([...sore, ...fine('both')]).shift, 0);
  assert.equal(learnShift([...sore, ...fine(null)]).shift, 0);
});

test('protection record compares trips by how far below the line they were', () => {
  const none = learnShift([]);
  const fine = (o: Partial<SymptomLog>) => log({ severity: 'none', wore: 'both', ...o });
  const logs = [
    fine({ cycleDay: 3, feltTemp: 4 }), fine({ cycleDay: 3, feltTemp: 5 }), fine({ cycleDay: 12, feltTemp: -7 }),
    fine({ cycleDay: 12, feltTemp: 4 }), // only 1 below the day 12 line
    fine({ cycleDay: 12, feltTemp: 9 }), // above the line
    log({ cycleDay: 3, feltTemp: 4 }), log({ cycleDay: 3, feltTemp: 4, wore: null }),
  ];
  const now = recordForNow(logs, none, 16, 4);
  assert.deepEqual(now, { both: { fine: 3, total: 3 }, less: { fine: 0, total: 1 } });
  assert.equal(coverWorks(now), true);
  assert.equal(describeRecord({ both: { fine: 0, total: 0 }, less: { fine: 1, total: 3 } }), 'you were fine on 1 of 3 without both a scarf and gloves');
  assert.equal(describeRecord(now), 'you were fine on 3 of 3 in a scarf and gloves, and 0 of 1 without both');
  assert.equal(coverWorks(recordForNow(logs, none, 16, -10)), false, 'no claim for colder than they have tried');
  assert.equal(coverWorks({ both: { fine: 2, total: 2 }, less: { fine: 0, total: 9 } }), false);
  assert.equal(coverWorks({ both: { fine: 2, total: 4 }, less: { fine: 0, total: 0 } }), false);
});

test('best window finds the warmest stretch still ahead', () => {
  const hours = [...day('2027-01-05', (h) => 10 - Math.abs(h - 14) * 2), ...day('2027-01-06', () => 0)];
  const w = bestWindow(hours, '2027-01-05T09:20', 16)!;
  assert.equal(w.day, 'today');
  assert.ok(w.startHour <= 14 && w.endHour > 14);
  assert.equal(w.level, 'cover');
  assert.ok(bestWindow(hours, '2027-01-05T17:00', 16)!.startHour >= 17);
  assert.equal(bestWindow(hours, '2027-01-05T20:30', 16)!.day, 'tomorrow');
  assert.equal(planningHours(hours, '2027-01-05T05:00').hours[0].time, '2027-01-05T07:00');
});

test('care flags', () => {
  const ids = (l: SymptomLog[]) => findCareFlags(l, NOW).map((f) => f.id);
  assert.deepEqual(ids([log()]), []);
  assert.deepEqual(ids([log({ severity: 'severe', zones: ['throat'] })]), ['throat']);
  assert.deepEqual(ids([log({ zones: ['throat'], breathing: true })]), ['breathing']);
  const justAfter = new Date(NOW.getTime() + 40_000).toISOString();
  assert.deepEqual(ids([log({ severity: 'severe', zones: ['throat'], timestamp: justAfter })]), ['throat'], 'never delayed by a stale clock');
  assert.deepEqual(ids([log({ cycleDay: 11 })]), ['lasting']);
  assert.deepEqual(ids([log({ timestamp: '2026-12-01T12:00:00Z', impact: 'selfcare' })]), []);
  const earlier = new Date(NOW.getTime() - 2 * 86_400_000).toISOString();
  assert.deepEqual(ids([log({ grade: 2 }), log({ grade: 1, timestamp: earlier })]), ['worsening']);
  const between = new Date(NOW.getTime() - 86_400_000).toISOString();
  assert.deepEqual(ids([log({ grade: 2 }), log({ grade: 2, timestamp: between }), log({ grade: 1, timestamp: earlier })]), ['worsening'], 'stays up while still strong');
  assert.deepEqual(ids([log({ grade: 2 }), log({ grade: 2, timestamp: earlier })]), [], 'steady is not worsening');
  assert.deepEqual(ids([log({ grade: 1 }), log({ grade: 2, timestamp: earlier })]), [], 'improving is not worsening');
});

test('demo patient has a learned, raised line', () => {
  const { logs, settings } = demoData(NOW);
  const l = learnShift(logs);
  assert.equal(l.ready, true);
  assert.equal(l.shift, 4);
  assert.deepEqual(coverRecord(logs, l, 9), { both: { fine: 4, total: 5 }, less: { fine: 0, total: 4 } });
  assert.equal(cycleDayOn(settings.infusionDate, NOW), 9);
  assert.ok(logs.every((x) => Date.parse(x.timestamp) <= NOW.getTime()));
});

test('old check-ins are upgraded', () => {
  const u = upgradeOldLog({ id: 'a', timestamp: NOW.toISOString(), severity: 'moderate', zones: [], durationHours: 30, limitsDailyTasks: false, cycleDay: 3 }, 2);
  assert.equal(u.severity, 'severe');
  assert.equal(u.feltTemp, null);
});

test('formatting and cold items', () => {
  assert.equal(degrees(-0.3, 'C'), '0°');
  assert.equal(degrees(0, 'F'), '32°');
  assert.equal(span(11, 13), '11 am–1 pm');
  assert.equal(span(13, 15), '1–3 pm');
  const items = coldItems(-3, 11);
  assert.equal(items.find((i) => i.id === 'fridge')!.avoid, true);
  assert.equal(items.find((i) => i.id === 'room')!.avoid, false);
});

test('an old saved forecast follows the clock', () => {
  const w = parseForecast({
    current: { time: '2027-01-05T08:00', apparent_temperature: -9, temperature_2m: -5, wind_speed_10m: 3 },
    hourly: { time: ['2027-01-05T12:00'], apparent_temperature: [4], temperature_2m: [5] }, utc_offset_seconds: 0,
  });
  const at = Date.UTC(2027, 0, 5, 12, 10);
  assert.equal(presentConditions({ ...w, fetchedAt: at - 4 * 3_600_000 }, at)!.feels, 4);
  assert.equal(presentConditions({ ...w, fetchedAt: at - 60_000 }, at)!.feels, -9);
  assert.equal(presentConditions({ ...w, fetchedAt: 0 }, at + 90 * 86_400_000), null);
  assert.throws(() => parseForecast({}));
});
