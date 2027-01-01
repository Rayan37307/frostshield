'use client';

import { RefreshCw } from 'lucide-react';
import { clock, degrees, shortDate, span } from '@/lib/format';
import { bestWindow, hourOf, levelFor, planningHours } from '@/lib/risk';
import type { Level } from '@/lib/risk';
import { findCareFlags } from '@/lib/ctcae';
import { coverWorks, describeRecord, recordForNow } from '@/lib/protection';
import { presentConditions } from '@/lib/weather';
import { useApp } from './AppProvider';
import DayCurve, { HourTable } from './DayCurve';
import ShieldView, { warmthFrom } from './ShieldView';

const HEADLINE: Record<Level, string> = {
  easy: 'Gentle enough to go out.',
  cover: 'Cover up before you go out.',
  limit: 'Too cold to linger outside.',
};
const GLOW: Record<Level, number> = { easy: 0.5, cover: 0.34, limit: 0.16 };

export default function Forecast() {
  const { settings, logs, weather, weatherError, refreshWeather, now, day, phase, learned, line } = useApp();
  if (!settings) return null;
  const { unit, place, cycleNumber } = settings;
  const present = weather && presentConditions(weather, now.getTime());

  if (!weather || !present) {
    return (
      <section className="sky on-night text-white">
        <div className="mx-auto min-h-[440px] max-w-[1120px] px-4 py-16 sm:px-6" role="status">
          {weatherError ? (
            <>
              <h1 className="text-4xl font-semibold">We could not get the weather.</h1>
              <p className="mt-3 max-w-[50ch] text-lg text-[#D5E6EE]">
                Check your connection. Until then, cover up below {degrees(line, unit)}. That is your cold line today.
              </p>
              <button type="button" onClick={refreshWeather} className="btn mt-6 bg-ember-glow text-night hover:bg-white">
                <RefreshCw className="h-5 w-5" aria-hidden /> Try again
              </button>
            </>
          ) : (
            <p className="text-2xl">Getting the weather for {place.name}&hellip;</p>
          )}
        </div>
      </section>
    );
  }

  const level = levelFor(present.feels, line);
  const record = recordForNow(logs, learned, line, present.feels);
  // Past trips never outweigh a reason to call the care team today.
  const proven = level !== 'easy' && coverWorks(record) && !findCareFlags(logs, now).some((f) => f.urgency === 'today');
  const plan = planningHours(weather.hours, present.now);
  const best = bestWindow(weather.hours, present.now, line);
  const low = best && Math.min(...best.hours.map((h) => h.feels));
  const date = plan.hours[0]?.time.slice(0, 10);
  // Today's chart keeps one earlier hour so "now" sits on the curve.
  const chart = weather.hours.filter((h) => {
    const hour = hourOf(h.time);
    const from = plan.day === 'today' ? Math.min(Math.max(hourOf(present.now) - 1, 6), 15) : 7;
    return h.time.startsWith(date ?? '-') && hour >= from && hour <= 21;
  });
  const diff = Math.abs(Math.round((present.feels - line) * (unit === 'F' ? 1.8 : 1)));

  return (
    <section className="sky on-night text-white" style={{ ['--glow' as string]: GLOW[level] }}>
      <div className="mx-auto max-w-[1120px] px-4 pb-24 pt-7 sm:px-6 sm:pt-10">
        <div className="grid gap-x-8 lg:grid-cols-[1.08fr_1fr] lg:grid-rows-[auto_1fr]">
          <div>
            <p className="text-lg text-[#D5E6EE]">
              {place.name}, cycle {cycleNumber}, day {day}
              <span className="ml-3 inline-block rounded-full bg-white/15 px-3 py-0.5 text-base font-semibold text-white">{phase.label}</span>
            </p>
            <h1 className="mt-4 text-[46px] font-semibold leading-[1] sm:text-[72px]">{proven ? 'Scarf and gloves on, then go.' : HEADLINE[level]}</h1>
          </div>
          <ShieldView
            className="-mx-4 h-[320px] sm:mx-0 sm:h-[420px] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:-mr-10 lg:-mt-6 lg:h-auto lg:min-h-[560px]"
            state={{ warmth: warmthFrom(present.feels, line), covered: level !== 'easy', feels: present.feels, wind: weather.wind }}
            label={`A person in the snow inside a warm shield${level === 'easy' ? '' : ', wearing a scarf and gloves'}. The shield is smaller when the cold is harder on you.`}
          />
          <div>
            <p className="mt-5 max-w-[44ch] text-xl leading-snug text-[#D5E6EE]">
              It feels like <strong className="text-white">{degrees(present.feels, unit)}</strong>, which is{' '}
              {diff === 0 ? 'right at' : `${diff}\u00b0 ${level === 'easy' ? 'above' : 'below'}`} your cold line.
            </p>
            {proven && (
              <p className="mt-3 max-w-[48ch] text-xl leading-snug text-white">
                On trips about this cold for you, {describeRecord(record)}. It is a guide, not a promise.
              </p>
            )}
            {best && low !== null && (
              <div className="mt-6 max-w-[460px] rounded-3xl bg-ember-glow p-5 text-night">
                <p className="font-semibold">{best.level === 'easy' ? 'Best time to go out' : 'Least cold time to go out'}{best.day === 'tomorrow' ? ', tomorrow' : ''}</p>
                <p className="font-display text-[40px] font-semibold leading-tight">{span(best.startHour, best.endHour)}</p>
                <p>
                  Feels like {degrees(low, unit)}.{' '}
                  {best.level === 'easy' ? 'Above your line.' : best.level === 'cover' ? 'Still cover up.' : 'Still very cold for you, so keep it short.'}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="mt-8">
          <DayCurve hours={chart} line={line} best={best} now={present.now} unit={unit} />
          <div className="flex flex-wrap items-start justify-between gap-x-8">
            <HourTable hours={plan.hours} line={line} unit={unit} />
            <p className="mt-2 max-w-[52ch] text-base leading-[44px] text-[#D5E6EE] max-sm:leading-relaxed">
              {learned.ready
                ? learned.shift === 0
                  ? `Your ${learned.outings} outings match our starting line.`
                  : `Your line is ${Math.round(Math.abs(learned.shift) * (unit === 'F' ? 1.8 : 1))}\u00b0 ${learned.shift > 0 ? 'higher' : 'lower'} than our starting point, based on ${learned.outings} outings.`
                : 'This is a cautious starting line. Check in after going out to make it yours.'}
            </p>
          </div>
          {weatherError && (
            <p role="status" className="mt-2 text-base">
              You appear to be offline. Showing the forecast saved {shortDate(new Date(weather.fetchedAt).toISOString())} at {clock(new Date(weather.fetchedAt).getHours())}.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
