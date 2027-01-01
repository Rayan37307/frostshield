'use client';

import { useId, useState } from 'react';
import { clock, degrees, span } from '@/lib/format';
import { hourOf, levelFor } from '@/lib/risk';
import type { HourPoint, OutWindow } from '@/lib/risk';
import { useWidth } from './useWidth';

const H = 270;
const PAD = { top: 44, bottom: 34, left: 8, right: 8 };
const WORD = { easy: 'above your line', cover: 'cover up', limit: 'keep it short' };

/** Feels-like temperature against the patient's own cold line. The shaded gap is the cold they would face. */
export default function DayCurve({ hours, line, best, now, unit }: {
  hours: HourPoint[];
  line: number;
  best: OutWindow | null;
  now: string | null;
  unit: 'C' | 'F';
}) {
  const id = useId();
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  if (hours.length < 2) return null;

  const temps = hours.map((h) => h.feels);
  const lo = Math.min(...temps, line) - 2;
  const hi = Math.max(...temps, line) + 2;
  const x = (i: number) => PAD.left + (i / (hours.length - 1)) * (width - PAD.left - PAD.right);
  const y = (t: number) => PAD.top + ((hi - t) / (hi - lo)) * (H - PAD.top - PAD.bottom);
  const lineY = y(line);
  const curve = hours.map((h, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(h.feels).toFixed(1)}`).join('');
  const gap = `${curve}L${x(hours.length - 1)},${lineY}L${x(0)},${lineY}Z`;

  const firstHour = hourOf(hours[0].time);
  const bestFrom = best ? best.startHour - firstHour : 0;
  const bestTo = best ? Math.min(best.endHour - firstHour, hours.length - 1) : 0;
  const nowAt = now && now.slice(0, 10) === hours[0].time.slice(0, 10)
    ? hourOf(now) + Number(now.slice(14, 16)) / 60 - firstHour : -1;

  const shown = active ?? null;
  const tipX = shown === null ? 0 : Math.min(Math.max(x(shown), 82), width - 82);
  const step = width < 520 ? 3 : 2;

  return (
    <div ref={ref} className="relative" style={{ height: H }}>
      {width > 0 && (
        <svg
          width={width}
          height={H}
          role="img"
          aria-label={`Feels-like temperature by hour, from ${degrees(Math.min(...temps), unit)} to ${degrees(Math.max(...temps), unit)}, compared with your cold line at ${degrees(line, unit)}. An hour by hour table follows.`}
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const at = ((e.clientX - box.left - PAD.left) / (width - PAD.left - PAD.right)) * (hours.length - 1);
            setActive(Math.min(hours.length - 1, Math.max(0, Math.round(at))));
          }}
          onPointerLeave={() => setActive(null)}
          className="touch-pan-y"
        >
          <defs>
            <clipPath id={`${id}a`}><rect x={0} y={0} width={width} height={lineY} /></clipPath>
            <clipPath id={`${id}b`}><rect x={0} y={lineY} width={width} height={H - lineY} /></clipPath>
          </defs>
          {best && (
            <g>
              <rect x={x(bestFrom)} y={PAD.top - 8} width={x(bestTo) - x(bestFrom)} height={H - PAD.top - PAD.bottom + 8} rx={10} fill="#FFC08A" opacity={0.2} />
            </g>
          )}
          <path d={gap} fill="#4FA3D1" opacity={0.3} clipPath={`url(#${id}b)`} />
          <path d={gap} fill="#D97F38" opacity={0.4} clipPath={`url(#${id}a)`} />
          <path d={curve} fill="none" stroke="#9AD2F0" strokeWidth={3} strokeLinejoin="round" clipPath={`url(#${id}b)`} />
          <path d={curve} fill="none" stroke="#FFC08A" strokeWidth={3} strokeLinejoin="round" clipPath={`url(#${id}a)`} />
          <line x1={0} x2={width} y1={lineY} y2={lineY} stroke="#FFC08A" strokeWidth={2} strokeDasharray="2 7" strokeLinecap="round" />
          <text x={0} y={lineY - 10} fill="#FFFFFF" fontSize={15} fontWeight={600}>Your cold line {degrees(line, unit)}</text>
          {hours.map((h, i) => i % step === 0 && (
            <text key={h.time} x={x(i)} y={H - 8} fill="#D5E6EE" fontSize={14} textAnchor={i === 0 ? 'start' : i === hours.length - 1 ? 'end' : 'middle'}>
              {clock(hourOf(h.time))}
            </text>
          ))}
          {nowAt >= 0 && nowAt <= hours.length - 1 && (() => {
            const i = Math.min(Math.floor(nowAt), hours.length - 2);
            const t = hours[i].feels + (hours[i + 1].feels - hours[i].feels) * (nowAt - i);
            return <circle cx={x(nowAt)} cy={y(t)} r={7} fill="#fff" stroke="#123A4E" strokeWidth={3} />;
          })()}
          {shown !== null && (
            <g pointerEvents="none">
              <line x1={x(shown)} x2={x(shown)} y1={PAD.top - 8} y2={H - PAD.bottom} stroke="#fff" opacity={0.5} />
              <circle cx={x(shown)} cy={y(hours[shown].feels)} r={5} fill="#fff" />
            </g>
          )}
        </svg>
      )}
      {shown !== null && hours[shown] && (
        <div className="pointer-events-none absolute top-0 -translate-x-1/2 whitespace-nowrap rounded-xl bg-white px-3 py-1 text-sm text-ink" style={{ left: tipX }}>
          <strong>{degrees(hours[shown].feels, unit)}</strong> at {clock(hourOf(hours[shown].time))}, {WORD[levelFor(hours[shown].feels, line)]}
        </div>
      )}
    </div>
  );
}

export function HourTable({ hours, line, unit }: { hours: HourPoint[]; line: number; unit: 'C' | 'F' }) {
  return (
    <details className="mt-2">
      <summary className="inline-flex min-h-[44px] cursor-pointer items-center font-semibold underline underline-offset-4">Hour by hour</summary>
      <table className="mt-1 w-full max-w-md text-left">
        <thead><tr className="text-[#D5E6EE]"><th className="py-1 font-medium">Time</th><th className="font-medium">Feels like</th><th className="font-medium">For you</th></tr></thead>
        <tbody>
          {hours.map((h) => (
            <tr key={h.time} className="border-t border-white/15">
              <td className="py-1.5">{span(hourOf(h.time), hourOf(h.time) + 1)}</td>
              <td>{degrees(h.feels, unit)}</td>
              <td className="first-letter:uppercase">{WORD[levelFor(h.feels, line)]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
