'use client';

import { useEffect, useState } from 'react';
import { Check, Frown, Meh, Smile } from 'lucide-react';
import { estimateGrade } from '@/lib/ctcae';
import type { BodyZone, Impact, SeverityInput, SymptomLog, Trigger, Wore } from '@/lib/ctcae';
import { clock, degrees, DURATIONS, TRIGGER_LABEL, WORE_LABEL, ZONE_LABEL } from '@/lib/format';
import { hourOf } from '@/lib/risk';
import { newId } from '@/lib/storage';
import { presentConditions } from '@/lib/weather';
import { useApp } from './AppProvider';
import BodyFigure from './BodyFigure';
import Dialog from './Dialog';
import Emergency from './Emergency';

type Outing = 'now' | 'earlier' | 'no';

const ZONES: BodyZone[] = ['hands', 'feet', 'face', 'jaw', 'throat'];
const IMPACTS: { id: Impact; label: string; hint: string }[] = [
  { id: 'none', label: 'Not really', hint: 'I could do everything' },
  { id: 'tasks', label: 'Some tasks', hint: 'Cooking, driving, using my phone' },
  { id: 'selfcare', label: 'Looking after myself', hint: 'Dressing, washing, eating' },
];

interface Details {
  zones: BodyZone[];
  trigger: Trigger;
  durationHours: number;
  impact: Impact;
  breathing: boolean;
}

function DetailsSheet({ severity, wasOut, phone, onSave, onClose }: {
  severity: SeverityInput;
  wasOut: boolean;
  phone: string;
  onSave: (d: Details) => void;
  onClose: () => void;
}) {
  const [zones, setZones] = useState<BodyZone[]>([]);
  const [trigger, setTrigger] = useState<Trigger>(wasOut ? 'air' : 'unsure');
  const [durationHours, setDuration] = useState(1);
  const [impact, setImpact] = useState<Impact>('none');
  const [breathing, setBreathing] = useState<boolean | null>(null);
  const [missing, setMissing] = useState(false);
  const toggle = (z: BodyZone) => {
    setMissing(false);
    setZones((list) => (list.includes(z) ? list.filter((i) => i !== z) : [...list, z]));
  };

  return (
    <Dialog title={severity === 'severe' ? 'Sorry it was rough. Where?' : 'Where did you feel it?'} onClose={onClose}>
      <div className="space-y-7">
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-4">
          <BodyFigure selected={zones} onToggle={toggle} />
          <div className="grid gap-2" role="group" aria-label="Body areas">
            {ZONES.map((z) => (
              <button key={z} type="button" className="choice" aria-pressed={zones.includes(z)} onClick={() => toggle(z)}>
                {ZONE_LABEL[z]}
              </button>
            ))}
          </div>
        </div>

        {zones.includes('throat') && (
          <div className="rounded-3xl bg-mist p-4">
            <p className="font-semibold">Is it hard to breathe or swallow right now?</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" className="choice" aria-pressed={breathing === true} onClick={() => setBreathing(true)}>Yes</button>
              <button type="button" className="choice" aria-pressed={breathing === false} onClick={() => setBreathing(false)}>No</button>
            </div>
            {breathing && <div className="mt-4"><Emergency phone={phone} /></div>}
          </div>
        )}

        <fieldset>
          <legend className="font-semibold">What set it off?</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(Object.keys(TRIGGER_LABEL) as Trigger[]).map((t) => (
              <button key={t} type="button" className="choice" aria-pressed={trigger === t} onClick={() => setTrigger(t)}>{TRIGGER_LABEL[t]}</button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="font-semibold">How long did it last?</legend>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DURATIONS.map((d) => (
              <button key={d.hours} type="button" className="choice" aria-pressed={durationHours === d.hours} onClick={() => setDuration(d.hours)}>{d.label}</button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="font-semibold">Did it get in the way?</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {IMPACTS.map((i) => (
              <button key={i.id} type="button" className="choice" aria-pressed={impact === i.id} onClick={() => setImpact(i.id)}>
                {i.label}
                <span className="block text-base font-normal opacity-80">{i.hint}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <div>
          {missing && <p role="alert" className="mb-3 font-semibold text-[#9C1F18]">Pick at least one body area first.</p>}
          <button
            type="button"
            className="btn-ink w-full"
            onClick={() => (zones.length ? onSave({ zones, trigger, durationHours, impact, breathing: breathing === true && zones.includes('throat') }) : setMissing(true))}
          >
            Save check-in
          </button>
        </div>
      </div>
    </Dialog>
  );
}

export default function CheckIn() {
  const { settings, weather, now, day, addLog, removeLog, learned } = useApp();
  const [outing, setOuting] = useState<Outing>('now');
  const [wore, setWore] = useState<Wore | null>(null);
  const [hour, setHour] = useState<string>('');
  const [severity, setSeverity] = useState<SeverityInput | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(null), 9000);
    return () => clearTimeout(t);
  }, [saved]);

  if (!settings) return null;
  const present = weather && presentConditions(weather, now.getTime());
  const earlier = weather && present
    ? weather.hours.filter((h) => h.time.startsWith(present.now.slice(0, 10)) && h.time < `${present.now.slice(0, 13)}:00` && hourOf(h.time) >= 5)
    : [];
  const picked = earlier.find((h) => h.time === hour) ?? earlier[earlier.length - 1];
  const felt = outing === 'now' ? present?.feels ?? null : outing === 'earlier' ? picked?.feels ?? null : null;

  const save = (level: SeverityInput, d?: Details) => {
    const air = !d || d.trigger === 'air' ? felt : null;
    const log: SymptomLog = {
      id: newId(),
      timestamp: new Date().toISOString(),
      cycleNumber: settings.cycleNumber,
      cycleDay: day,
      severity: level,
      zones: d?.zones ?? [],
      durationHours: d?.durationHours ?? 0,
      impact: d?.impact ?? 'none',
      trigger: d?.trigger ?? null,
      // A cold drink says nothing about the air, so it carries no air temperature.
      feltTemp: air,
      wore: air === null ? null : wore,
      grade: estimateGrade(level, d?.impact ?? 'none'),
      breathing: d?.breathing ?? false,
    };
    addLog(log);
    setSeverity(null);
    setWore(null);
    setSaved(log.id);
  };

  const faces = [
    { level: 'none' as const, label: 'Not at all', Icon: Smile, style: 'bg-ember-pale text-ember-deep hover:bg-[#F7DAC4]' },
    { level: 'mild' as const, label: 'A little', Icon: Meh, style: 'bg-frost-pale text-frost-deep hover:bg-[#C6E0EF]' },
    { level: 'severe' as const, label: 'A lot', Icon: Frown, style: 'bg-frost-deep text-white hover:bg-ink' },
  ];

  return (
    <section className="card" aria-labelledby="checkin">
      <h2 id="checkin" className="title">Check in</h2>
      <p className="mt-3 font-semibold">When were you outside?</p>
      <div className="mt-2 grid grid-cols-3 gap-1 rounded-2xl bg-mist p-1" role="group" aria-label="When were you outside?">
        {([['now', 'Just now'], ['earlier', 'Earlier'], ['no', 'Stayed in']] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={outing === id}
            disabled={id === 'earlier' && earlier.length === 0}
            onClick={() => setOuting(id)}
            className="min-h-[44px] rounded-xl px-1 text-base font-semibold leading-tight text-slate disabled:opacity-40 aria-pressed:bg-white aria-pressed:text-ink"
          >
            {label}
          </button>
        ))}
      </div>
      {outing === 'earlier' && picked && (
        <label className="mt-3 flex items-center gap-3 font-semibold">
          Around
          <select className="field !w-auto font-normal" value={picked.time} onChange={(e) => setHour(e.target.value)}>
            {earlier.map((h) => <option key={h.time} value={h.time}>{clock(hourOf(h.time))}, felt like {degrees(h.feels, settings.unit)}</option>)}
          </select>
        </label>
      )}
      {outing !== 'no' && (
        <fieldset className="pt-4">
          <legend className="float-left font-semibold">What did you wear?</legend>
          <div className="clear-both grid grid-cols-2 gap-2 pt-2">
            {(Object.keys(WORE_LABEL) as Wore[]).map((w) => (
              <button key={w} type="button" className="choice" aria-pressed={wore === w} onClick={() => setWore(wore === w ? null : w)}>{WORE_LABEL[w]}</button>
            ))}
          </div>
        </fieldset>
      )}
      <p className="mt-4 font-semibold">How much did it bother you?</p>
      <div className="mt-2 grid grid-cols-3 gap-2 sm:gap-3">
        {faces.map(({ level, label, Icon, style }) => (
          <button
            key={level}
            type="button"
            onClick={() => (level === 'none' ? save('none') : setSeverity(level))}
            className={`flex min-h-[116px] flex-col items-center justify-center gap-2 rounded-3xl px-1 text-lg font-semibold transition-colors ${style}`}
          >
            <Icon className="h-9 w-9" strokeWidth={1.8} aria-hidden /> {label}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="mt-4 text-base text-slate">
        {saved ? (
          <p className="flex flex-wrap items-center gap-x-2 text-ink">
            <Check className="h-5 w-5 text-ember-deep" aria-hidden /> Check-in saved.
            <button type="button" className="min-h-[44px] font-semibold underline underline-offset-4" onClick={() => { removeLog(saved); setSaved(null); }}>Undo</button>
          </p>
        ) : learned.ready ? (
          <p>{learned.outings} outings have shaped your cold line so far.</p>
        ) : (
          <p>Your line becomes personal after 5 outings that were uncovered or gave you symptoms, with symptoms on at least 2. You have {learned.outings}.</p>
        )}
      </div>
      {severity && (
        <DetailsSheet severity={severity} wasOut={felt !== null} phone={settings.carePhone} onSave={(d) => save(severity, d)} onClose={() => setSeverity(null)} />
      )}
    </section>
  );
}
