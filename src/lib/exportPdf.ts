import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import type { CareFlag, SymptomLog } from './ctcae.ts';
import { durationLabel, TRIGGER_LABEL, ZONE_LABEL } from './format.ts';
import { coldTrips, coverRecord, describeRecord } from './protection.ts';
import { coldLine, outingsFrom } from './risk.ts';
import type { Learned } from './risk.ts';
import type { Settings } from './storage.ts';

export interface ReportInput {
  settings: Settings;
  logs: SymptomLog[];
  learned: Learned;
  flags: CareFlag[];
  day: number;
  line: number;
  range: 'cycle' | 'all';
}

const M = 14;
const W = 210;
const INK = [17, 48, 63] as const;
const GREY = [72, 96, 108] as const;
const FROST = [31, 127, 181] as const;
const EMBER = [217, 112, 43] as const;
const MAX_ROWS = 14;

const IMPACT = { none: 'No', tasks: 'Daily tasks', selfcare: 'Self-care' };

/** jsPDF's built-in fonts only cover Latin-1, so keep to plain characters. */
const plain = (s: string) => s.replace(/[\u2013\u2014]/g, '-').replace(/\u2212/g, '-').replace(/[\u2018\u2019]/g, "'");
const temp = (c: number, unit: 'C' | 'F') => `${Math.round(unit === 'F' ? c * 1.8 + 32 : c) || 0} ${unit}`;
const isoDay = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function buildReport(data: ReportInput): jsPDF {
  const { settings, logs, learned, flags, day, line, range } = data;
  const { unit, cycleNumber } = settings;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const text = (s: string, x: number, y: number, size = 9.5, color: readonly [number, number, number] = INK, style = 'normal', align: 'left' | 'center' | 'right' = 'left') => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
    doc.text(plain(s), x, y, { align });
  };

  const felt = logs.filter((l) => l.severity !== 'none');
  text('Cold sensitivity summary', M, 20, 19, INK, 'bold');
  text('Patient-reported, for oncology review', M, 26, 10, GREY);
  text(settings.initials || 'No initials given', W - M, 18, 11, INK, 'bold', 'right');
  text(`Oxaliplatin cycle ${cycleNumber}, day ${day}`, W - M, 23, 9.5, GREY, 'normal', 'right');
  text(`Created ${isoDay(new Date().toISOString())}`, W - M, 28, 9.5, GREY, 'normal', 'right');

  const stats: [string, string][] = [
    [`${felt.length} of ${logs.length}`, 'check-ins with symptoms'],
    [String(Math.max(0, ...logs.map((l) => l.grade))), 'highest estimated grade'],
    [String(felt.filter((l) => l.zones.includes('throat')).length), 'with throat symptoms'],
    [temp(line, unit), 'cold line today'],
  ];
  stats.forEach(([value, label], i) => {
    const x = M + i * 46;
    text(value, x, 41, 17, INK, 'bold');
    text(label, x, 46, 8.5, GREY);
  });

  let y = 56;
  text('To discuss', M, y, 11, INK, 'bold');
  if (!flags.length) text('- Last 7 days: no flags raised.', M, (y += 5.5));
  flags.forEach((f) => text(`- Last 7 days: ${f.title}. ${f.detail}`, M, (y += 5.5)));

  if (coldTrips(logs, learned).length) {
    const line = describeRecord(coverRecord(logs, learned)).replace('you were fine', 'felt fine');
    text(`- Covering up: on trips below the cold line, ${line}.`, M, (y += 5.5));
  }

  y += 11;
  text('Outings by cycle day and feels-like temperature', M, y, 11, INK, 'bold');
  const points = outingsFrom(logs);
  const box = { x: M + 12, y: y + 9, w: W - 2 * M - 12, h: 52 };
  const lastDay = Math.max(14, ...points.map((p) => p.cycleDay));
  const lines = Array.from({ length: lastDay }, (_, i) => coldLine(i + 1, cycleNumber, learned));
  const temps = [...points.map((p) => p.feltTemp as number), ...lines];
  const lo = Math.floor((Math.min(...temps) - 2) / 5) * 5;
  const hi = Math.ceil((Math.max(...temps) + 2) / 5) * 5;
  const col = box.w / lastDay;
  const py = (t: number) => box.y + ((hi - t) / (hi - lo)) * box.h;

  doc.setFillColor(FROST[0], FROST[1], FROST[2]);
  doc.rect(M + 12, y + 2.8, 2.4, 2.4, 'F');
  text('had symptoms', M + 16, y + 5, 8.5, GREY);
  doc.setFillColor(EMBER[0], EMBER[1], EMBER[2]);
  doc.circle(M + 43, y + 4, 1.3, 'F');
  text('felt fine (hollow: covered up)', M + 46, y + 5, 8.5, GREY);
  text(learned.ready ? `dashed: cold line, fitted to ${learned.outings} outings` : 'dashed: cautious starting line', M + 92, y + 5, 8.5, GREY);

  doc.setLineWidth(0.15);
  doc.setDrawColor(211, 223, 228);
  const every = hi - lo > 35 ? 10 : 5;
  for (let t = lo; t <= hi; t += every) {
    doc.line(box.x, py(t), box.x + box.w, py(t));
    text(temp(t, unit), box.x - 2, py(t) + 1, 8, GREY, 'normal', 'right');
  }
  const skip = lastDay > 24 ? 3 : 1;
  for (let d = 1; d <= lastDay; d += skip) text(String(d), box.x + (d - 0.5) * col, box.y + box.h + 4.5, 8, GREY, 'normal', 'center');
  text('Day of cycle', box.x + box.w / 2, box.y + box.h + 9, 8, GREY, 'normal', 'center');
  doc.setDrawColor(INK[0], INK[1], INK[2]);
  doc.setLineWidth(0.5);
  doc.setLineDashPattern([1.5, 1.2], 0);
  lines.forEach((l, i) => {
    doc.line(box.x + i * col, py(l), box.x + (i + 1) * col, py(l));
    if (i && lines[i - 1] !== l) doc.line(box.x + i * col, py(lines[i - 1]), box.x + i * col, py(l));
  });
  doc.setLineDashPattern([], 0);
  points.forEach((p) => {
    const cx = box.x + (p.cycleDay - 0.5) * col;
    const cy = py(p.feltTemp as number);
    const c = p.severity === 'none' ? EMBER : FROST;
    doc.setFillColor(c[0], c[1], c[2]);
    if (p.severity === 'none') {
      const open = p.wore !== null && p.wore !== 'neither';
      doc.setDrawColor(c[0], c[1], c[2]);
      if (open) doc.setFillColor(255, 255, 255);
      doc.circle(cx, cy, 1.3, 'FD');
    }
    else doc.rect(cx - 1.3, cy - 1.3, 2.6, 2.6, 'F');
  });

  const rows = felt.slice(0, MAX_ROWS);
  const tableY = box.y + box.h + 18;
  text(
    felt.length > rows.length ? `Symptom check-ins (latest ${rows.length} of ${felt.length})` : `Symptom check-ins (${range === 'all' ? 'all cycles' : `cycle ${cycleNumber}`})`,
    M, tableY, 11, INK, 'bold'
  );
  autoTable(doc, {
    startY: tableY + 3,
    margin: { left: M, right: M, bottom: 20 },
    head: [['Date', 'Cycle/day', 'Where', 'Trigger', 'Felt like', 'Wore', 'Lasted', 'Limited', 'Est. grade']],
    body: rows.length
      ? rows.map((l) => [
          isoDay(l.timestamp),
          `${l.cycleNumber} / ${l.cycleDay}`,
          l.zones.map((z) => ZONE_LABEL[z]).join(', '),
          l.trigger ? TRIGGER_LABEL[l.trigger] : '-',
          l.feltTemp === null ? '-' : temp(l.feltTemp, unit),
          l.wore ? { both: 'Both', scarf: 'Scarf', gloves: 'Gloves', neither: 'Neither' }[l.wore] : '-',
          plain(durationLabel(l.durationHours)),
          IMPACT[l.impact],
          String(l.grade),
        ])
      : [[{ content: 'No symptoms logged.', colSpan: 9 }]],
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 8, cellPadding: { top: 1.3, bottom: 1.3, left: 0, right: 2 }, textColor: [...INK], lineColor: [211, 223, 228], lineWidth: { bottom: 0.15 } },
    headStyles: { textColor: [...GREY], fontStyle: 'bold' },
  });

  text('Grades are estimated from functional impact (none / daily tasks / self-care) in the style of CTCAE. They are not clinician-assigned.', M, 285, 8, GREY);
  text('The cold line is a self-tracking aid, not a validated clinical threshold. Made with FrostShield on the patient\'s own device.', M, 289, 8, GREY);
  return doc;
}

export function downloadReport(data: ReportInput): void {
  buildReport(data).save('frostshield-summary.pdf');
}
