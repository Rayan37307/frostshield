'use client';

import { useState } from 'react';
import type { SymptomLog } from '@/lib/ctcae';
import { degrees, shortDate, WORE_LABEL } from '@/lib/format';
import { coldLine, outingsFrom } from '@/lib/risk';
import type { Learned } from '@/lib/risk';
import { useWidth } from './useWidth';

const covered = (l: SymptomLog) => l.wore !== null && l.wore !== 'neither';
const H = 320;
const P = { top: 20, right: 12, bottom: 48, left: 44 };

/** Every outing by cycle day and temperature, with the line learned from them. */
export default function PatternChart({ logs, learned, cycleNumber, unit }: {
  logs: SymptomLog[];
  learned: Learned;
  cycleNumber: number;
  unit: 'C' | 'F';
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<string | null>(null);
  const points = outingsFrom(logs);
  const lastDay = Math.max(14, ...points.map((p) => p.cycleDay));
  const days = Array.from({ length: lastDay }, (_, i) => i + 1);
  const lines = days.map((d) => coldLine(d, cycleNumber, learned));
  const temps = [...points.map((p) => p.feltTemp as number), ...lines];
  const lo = Math.floor((Math.min(...temps) - 2) / 5) * 5;
  const hi = Math.ceil((Math.max(...temps) + 2) / 5) * 5;
  const col = (width - P.left - P.right) / lastDay;
  const x = (d: number) => P.left + (d - 0.5) * col;
  const y = (t: number) => P.top + ((hi - t) / (hi - lo)) * (H - P.top - P.bottom);
  const stepPath = lines.map((l, i) => `${i ? 'L' : 'M'}${P.left + i * col},${y(l)}H${P.left + (i + 1) * col}`).join('');
  const ticks = Array.from({ length: (hi - lo) / 5 + 1 }, (_, i) => lo + i * 5).filter((_, i, a) => a.length < 8 || i % 2 === 0);
  const tip = points.find((p) => p.id === active);

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-base text-slate">
        <span className="flex items-center gap-2"><svg width="14" height="14" aria-hidden><rect x="2.5" y="2.5" width="9" height="9" transform="rotate(45 7 7)" fill="#1F7FB5" /></svg>Had symptoms</span>
        <span className="flex items-center gap-2"><svg width="14" height="14" aria-hidden><circle cx="7" cy="7" r="5.5" fill="#D9702B" /></svg>Felt fine</span>
        <span className="flex items-center gap-2"><svg width="14" height="14" aria-hidden><circle cx="7" cy="7" r="5" fill="#fff" stroke="#D9702B" strokeWidth="2.5" /></svg>Fine, covered up</span>
        <span className="flex items-center gap-2"><svg width="26" height="6" aria-hidden><path d="M2 3h22" stroke="#11303F" strokeWidth="2.5" strokeDasharray="2 6" strokeLinecap="round" /></svg>Cold line</span>
      </div>
      <div ref={ref} className="relative" style={{ height: H }}>
        {width > 0 && (
          <svg width={width} height={H} role="img" aria-label={`${points.length} outings by cycle day and feels-like temperature, with the current cold line. The check-in table below lists each one.`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={P.left} x2={width - P.right} y1={y(t)} y2={y(t)} stroke="#E1EAEE" />
                <text x={P.left - 8} y={y(t) + 5} textAnchor="end" fontSize={14} fill="#48606C">{degrees(t, unit)}</text>
              </g>
            ))}
            {days.map((d) => (d % 2 === 1 || width > 560) && <text key={d} x={x(d)} y={H - 27} textAnchor="middle" fontSize={14} fill="#48606C">{d}</text>)}
            <text x={P.left + (width - P.left - P.right) / 2} y={H - 5} textAnchor="middle" fontSize={14} fill="#48606C">Day of cycle</text>
            <path d={stepPath} fill="none" stroke="#11303F" strokeWidth={2.5} strokeDasharray="2 6" strokeLinecap="round" />
            {points.map((p) => {
              const cx = x(p.cycleDay);
              const cy = y(p.feltTemp as number);
              return (
                <g key={p.id} onPointerEnter={() => setActive(p.id)} onPointerLeave={() => setActive(null)} onClick={() => setActive(p.id)}>
                  <circle cx={cx} cy={cy} r={18} fill="transparent" />
                  {p.severity === 'none'
                    ? <circle cx={cx} cy={cy} r={6} fill={covered(p) ? '#fff' : '#D9702B'} stroke="#D9702B" strokeWidth={2.5} />
                    : <rect x={cx - 6} y={cy - 6} width={12} height={12} transform={`rotate(45 ${cx} ${cy})`} fill="#1F7FB5" stroke="#fff" strokeWidth={2} />}
                </g>
              );
            })}
          </svg>
        )}
        {tip && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-xl bg-ink px-3 py-1.5 text-sm text-white"
            style={{ left: Math.min(Math.max(x(tip.cycleDay), 100), width - 100), top: y(tip.feltTemp as number) - 14 }}
          >
            {shortDate(tip.timestamp)}: {degrees(tip.feltTemp as number, unit)}, {tip.severity === 'none' ? 'felt fine' : tip.severity === 'mild' ? 'bothered a little' : 'bothered a lot'}{tip.wore ? `, ${WORE_LABEL[tip.wore].toLowerCase()}` : ''}
          </div>
        )}
      </div>
    </div>
  );
}
