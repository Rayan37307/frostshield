'use client';

import { useMemo, useState } from 'react';
import { Download, Loader2, Trash2 } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import PatternChart from '@/components/PatternChart';
import { findCareFlags } from '@/lib/ctcae';
import { degrees, durationLabel, shortDate, TRIGGER_LABEL, WORE_LABEL, ZONE_LABEL } from '@/lib/format';
import { outingsFrom } from '@/lib/risk';
import { coldTrips, coverRecord, describeRecord } from '@/lib/protection';

export default function Report() {
  const { settings, logs, learned, now, day, line, removeLog } = useApp();
  const [range, setRange] = useState<'cycle' | 'all'>('all');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const cycleNumber = settings?.cycleNumber ?? 1;
  const shown = useMemo(
    () => logs
      .filter((l) => range === 'all' || l.cycleNumber === cycleNumber)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [logs, range, cycleNumber]
  );
  if (!settings) return null;

  const felt = shown.filter((l) => l.severity !== 'none');
  const affected = felt.filter((l) => l.grade >= 2).length;
  const throat = felt.filter((l) => l.zones.includes('throat')).length;
  const flags = findCareFlags(logs, now);
  const unit = settings.unit;

  const download = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const { downloadReport } = await import('@/lib/exportPdf');
      downloadReport({ settings, logs: shown, learned, flags, day, line, range });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="sky on-night text-white">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-end justify-between gap-6 px-4 pb-24 pt-10 sm:px-6">
          <div>
            <h1 className="text-[42px] font-semibold leading-none sm:text-[60px]">Bring this to your next visit.</h1>
            <p className="mt-4 max-w-[52ch] text-xl text-[#D5E6EE]">One page that shows your team when the cold hurt, how cold it was, and what it stopped you doing.</p>
          </div>
          <div>
            <button type="button" onClick={download} disabled={busy} className="btn bg-ember-glow text-night hover:bg-white">
              {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Download className="h-5 w-5" aria-hidden />} Download PDF
            </button>
            {failed && <p role="alert" className="mt-2">The PDF could not be made. Please try again.</p>}
          </div>
        </div>
      </section>

      <div className="relative mx-auto -mt-14 max-w-[1120px] space-y-4 px-3 sm:space-y-5 sm:px-6">
        <section className="card">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Check-ins to include">
            <button type="button" className="choice" aria-pressed={range === 'all'} onClick={() => setRange('all')}>All check-ins</button>
            <button type="button" className="choice" aria-pressed={range === 'cycle'} onClick={() => setRange('cycle')}>Cycle {cycleNumber} only</button>
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4">
            {[
              ['Check-ins with symptoms', `${felt.length} of ${shown.length}`],
              ['Strong, or got in the way', String(affected)],
              ['Felt in the throat', String(throat)],
              ['Cold line today', degrees(line, unit)],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse justify-end">
                <dt className="text-slate">{label}</dt>
                <dd className="font-display text-[38px] font-semibold leading-tight">{value}</dd>
              </div>
            ))}
          </dl>
          {flags.length > 0 && (
            <div className="mt-6 rounded-3xl bg-ember-pale p-5">
              <h2 className="text-lg font-semibold">Worth discussing, from the last 7 days</h2>
              <ul className="mt-1">{flags.map((f) => <li key={f.id}><strong>{f.title}.</strong> {f.detail}</li>)}</ul>
            </div>
          )}
        </section>

        <section className="card" aria-labelledby="pattern">
          <h2 id="pattern" className="title">When the cold gets to you</h2>
          <p className="mb-5 mt-1 max-w-[65ch] text-slate">
            {learned.ready
              ? `Each mark is a time you went out. Your line fits ${learned.explained} of the ${learned.outings} outings it learns from. Trips where you covered up and felt fine do not lower it.`
              : 'Each mark is a time you went out. The line is a cautious starting point until you have 5 outings.'}
          </p>
          {coldTrips(shown, learned).length > 0 && (
            <p className="-mt-2 mb-5 max-w-[65ch] font-semibold">Below your line, {describeRecord(coverRecord(shown, learned))}.</p>
          )}
          {outingsFrom(shown).length ? (
            <PatternChart logs={shown} learned={learned} cycleNumber={cycleNumber} unit={unit} />
          ) : (
            <p className="rounded-3xl bg-mist p-6">No outings here yet. Check in on the Today page after you have been outside.</p>
          )}
        </section>

        <section className="card" aria-labelledby="history">
          <h2 id="history" className="title">Check-ins</h2>
          <p className="mt-1 max-w-[70ch] text-slate">Grades are estimates based on how symptoms affected daily life, in the style of CTCAE. Your clinician decides the real grade.</p>
          {shown.length === 0 ? (
            <p className="mt-4 rounded-3xl bg-mist p-6">Nothing logged yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {shown.map((l) => (
                <li key={l.id} className="grid grid-cols-[92px_1fr_auto] items-center gap-x-3 py-3 sm:grid-cols-[120px_1fr_90px_110px_48px]">
                  <span className="leading-snug"><strong className="block">{shortDate(l.timestamp)}</strong><span className="text-base text-slate">C{l.cycleNumber}, day {l.cycleDay}</span></span>
                  <span className="leading-snug">
                    {l.severity === 'none' ? <>Felt fine{l.wore && <span className="block text-base text-slate">{WORE_LABEL[l.wore]}</span>}</> : (
                      <>{l.zones.map((z) => ZONE_LABEL[z]).join(', ')}<span className="block text-base text-slate">{l.trigger ? TRIGGER_LABEL[l.trigger] : ''}, {durationLabel(l.durationHours).toLowerCase()}{l.wore ? `, ${WORE_LABEL[l.wore].toLowerCase()}` : ''}</span></>
                    )}
                    <span className="block text-base text-slate sm:hidden">{l.feltTemp === null ? '' : `Felt like ${degrees(l.feltTemp, unit)}`}</span>
                  </span>
                  <span className="hidden tabular-nums sm:block">{l.feltTemp === null ? <span className="text-slate">No air temp</span> : degrees(l.feltTemp, unit)}</span>
                  <span className={`hidden justify-self-start rounded-full px-3 py-1 text-base font-semibold sm:block ${l.grade === 0 ? 'bg-ember-pale text-ember-deep' : l.grade === 1 ? 'bg-frost-pale text-frost-deep' : 'bg-frost-deep text-white'}`}>
                    {l.grade === 0 ? 'None' : `Est. ${l.grade}`}
                  </span>
                  <button type="button" onClick={() => { if (window.confirm('Delete this check-in?')) removeLog(l.id); }} aria-label={`Delete check-in from ${shortDate(l.timestamp)}`} className="grid h-11 w-11 place-items-center rounded-full text-slate hover:bg-mist">
                    <Trash2 className="h-5 w-5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
