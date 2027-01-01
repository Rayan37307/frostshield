'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { Loader2, LocateFixed } from 'lucide-react';
import type { Settings } from '@/lib/storage';
import { dateInput } from '@/lib/demo';
import { findPlace, myPosition } from '@/lib/weather';
import type { Place } from '@/lib/weather';

/** Many people outside the US use an en-US browser, so check the time zone too. */
function guessUnit(): Settings['unit'] {
  if (typeof navigator === 'undefined' || navigator.language !== 'en-US') return 'C';
  return Intl.DateTimeFormat().resolvedOptions().timeZone.startsWith('America/') ? 'F' : 'C';
}

export default function SettingsForm({ initial, full, submitLabel, onSave }: {
  initial: Settings | null;
  /** Show the optional fields too. First-time setup keeps to three. */
  full: boolean;
  submitLabel: string;
  onSave: (s: Settings) => void;
}) {
  const today = dateInput(new Date());
  const [date, setDate] = useState(initial?.infusionDate ?? '');
  const [cycle, setCycle] = useState(String(initial?.cycleNumber ?? 1));
  const [city, setCity] = useState(initial?.place.name ?? '');
  const [place, setPlace] = useState<Place | null>(initial?.place ?? null);
  const [unit, setUnit] = useState<Settings['unit']>(
    initial?.unit ?? guessUnit()
  );
  const [initials, setInitials] = useState(initial?.initials ?? '');
  const [phone, setPhone] = useState(initial?.carePhone ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locate = async () => {
    setBusy(true);
    setError(null);
    try {
      const p = await myPosition();
      setPlace(p);
      setCity(p.name);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    let where = place;
    if (!where || where.name !== city.trim()) {
      setBusy(true);
      try {
        where = await findPlace(city.trim());
      } catch {
        setBusy(false);
        return setError('City search is not responding. Check your connection and try again.');
      }
      setBusy(false);
      if (!where) return setError(`No city found for \u201c${city.trim()}\u201d. Check the spelling or try a larger city nearby.`);
    }
    onSave({
      infusionDate: date,
      cycleNumber: Math.max(1, Math.round(Number(cycle)) || 1),
      place: where,
      unit,
      initials: initials.trim(),
      carePhone: phone.trim(),
    });
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-[1fr_130px]">
        <label className="block font-semibold">
          Latest oxaliplatin infusion
          <input type="date" required max={today} value={date} onChange={(e) => setDate(e.target.value)} className="field mt-1.5 font-normal" />
        </label>
        <label className="block font-semibold">
          Cycle number
          <input type="number" inputMode="numeric" required min={1} max={40} value={cycle} onChange={(e) => setCycle(e.target.value)} className="field mt-1.5 font-normal" />
        </label>
      </div>
      <div>
        <label htmlFor="city" className="block font-semibold">Your city</label>
        <div className="mt-1.5 flex gap-2">
          <input id="city" required autoComplete="off" value={city} onChange={(e) => setCity(e.target.value)} className="field" />
          <button type="button" onClick={locate} disabled={busy} className="btn-soft shrink-0" aria-label="Use my location">
            <LocateFixed className="h-5 w-5" aria-hidden /> <span className="hidden sm:inline">Use my location</span>
          </button>
        </div>
      </div>
      {full && (
        <>
          <fieldset>
            <legend className="font-semibold">Temperature in</legend>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(['C', 'F'] as const).map((u) => (
                <button key={u} type="button" className="choice" aria-pressed={unit === u} onClick={() => setUnit(u)}>
                  {u === 'C' ? 'Celsius' : 'Fahrenheit'}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block font-semibold">
              Care team phone <span className="font-normal text-slate">(optional)</span>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="field mt-1.5 font-normal" />
            </label>
            <label className="block font-semibold">
              Initials for the report <span className="font-normal text-slate">(optional)</span>
              <input maxLength={6} value={initials} onChange={(e) => setInitials(e.target.value)} className="field mt-1.5 font-normal" />
            </label>
          </div>
        </>
      )}
      {error && <p role="alert" className="rounded-2xl bg-[#FDECEA] px-4 py-3 text-[#5F120D]">{error}</p>}
      <button type="submit" disabled={busy} className="btn-ink w-full">
        {busy && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />} {submitLabel}
      </button>
    </form>
  );
}
