'use client';

import { useState } from 'react';
import { Car, CupSoda, DoorOpen, Hand, HeartHandshake, MessageCircleWarning, Phone, Refrigerator, ShowerHead, Snowflake, Timer, Wind } from 'lucide-react';
import { findCareFlags } from '@/lib/ctcae';
import { degrees } from '@/lib/format';
import { coldItems, coldLine, levelFor, phaseFor } from '@/lib/risk';
import type { Level } from '@/lib/risk';
import { coldTrips } from '@/lib/protection';
import { dateInput } from '@/lib/demo';
import { presentConditions } from '@/lib/weather';
import { useApp } from './AppProvider';
import Dialog from './Dialog';
import { CareCall } from './Emergency';
import SettingsForm from './SettingsForm';

export function CareFlags() {
  const { logs, now, settings } = useApp();
  const flags = findCareFlags(logs, now);
  if (!flags.length || !settings) return null;
  const today = flags.some((f) => f.urgency === 'today');
  return (
    <section className={`card border-2 ${today ? 'border-[#B3261E]' : 'border-ember'}`} aria-labelledby="care">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-4">
          {today ? <Phone className="mt-1 h-7 w-7 shrink-0 text-[#B3261E]" aria-hidden /> : <MessageCircleWarning className="mt-1 h-7 w-7 shrink-0 text-ember-deep" aria-hidden />}
          <div>
            <h2 id="care" className="title">{today ? 'Call your care team today' : 'Tell your care team before your next infusion'}</h2>
            <ul className="mt-1.5 space-y-1">
              {flags.map((f) => <li key={f.id}><strong>{f.title}.</strong> {f.detail}</li>)}
            </ul>
          </div>
        </div>
        <CareCall phone={settings.carePhone} />
      </div>
    </section>
  );
}

const STEPS: Record<Level, { Icon: typeof Wind; text: string; why: string }[]> = {
  limit: [
    { Icon: Wind, text: 'Scarf over nose and mouth', why: 'Cold air can make your throat feel tight.' },
    { Icon: Hand, text: 'Gloves on before the door opens', why: 'Warm hands cope better than cold ones.' },
    { Icon: Timer, text: 'Keep trips short', why: 'Or move them to the time above.' },
  ],
  cover: [
    { Icon: Wind, text: 'Scarf over nose and mouth', why: 'Breathe the warmer air inside it.' },
    { Icon: Hand, text: 'Gloves and warm socks', why: 'Hands and feet often feel it first.' },
    { Icon: DoorOpen, text: 'Pause in the hallway', why: 'A minute there softens the change.' },
  ],
  easy: [
    { Icon: Hand, text: 'Keep gloves in your pocket', why: 'Railings and car doors may still be cold.' },
    { Icon: CupSoda, text: 'Skip ice in drinks', why: 'Cold drinks can set off your throat.' },
  ],
};

export function BeforeYouGo() {
  const { weather, now, line } = useApp();
  const present = weather && presentConditions(weather, now.getTime());
  const level = present ? levelFor(present.feels, line) : 'cover';
  return (
    <section className="card" aria-labelledby="steps">
      <h2 id="steps" className="title">Before you go out</h2>
      <ul className="mt-4 space-y-4">
        {STEPS[level].map(({ Icon, text, why }) => (
          <li key={text} className="flex items-center gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-ember-pale text-ember-deep"><Icon className="h-7 w-7" strokeWidth={1.8} aria-hidden /></span>
            <span><strong className="block text-lg leading-snug">{text}</strong><span className="text-slate">{why}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const ITEM_ICON = { wheel: Car, freezer: Snowflake, fridge: Refrigerator, tap: ShowerHead, room: CupSoda };

export function AroundYou() {
  const { weather, now, line, settings } = useApp();
  const present = weather && presentConditions(weather, now.getTime());
  if (!settings) return null;
  const items = coldItems(present?.temp ?? 0, line)
    .filter((i) => i.id !== 'wheel' || present)
    .sort((a, b) => a.temp - b.temp);
  return (
    <section className="card" aria-labelledby="around">
      <h2 id="around" className="title">Cold things to touch or swallow</h2>
      <ul className="mt-3 divide-y divide-line">
        {items.map((i) => {
          const Icon = ITEM_ICON[i.id as keyof typeof ITEM_ICON];
          return (
            <li key={i.id} className="flex items-center gap-4 py-3">
              <Icon className={`h-6 w-6 shrink-0 ${i.avoid ? 'text-frost' : 'text-ember'}`} strokeWidth={1.8} aria-hidden />
              <span className="min-w-0 flex-1 leading-snug">
                <strong>{i.label}</strong>
                <span className="block text-slate">{i.avoid || i.id === 'room' ? i.tip : 'Should be fine for you now.'}</span>
              </span>
              <span className={`shrink-0 rounded-full px-3 py-1 font-semibold tabular-nums ${i.avoid ? 'bg-frost-pale text-frost-deep' : 'bg-ember-pale text-ember-deep'}`}>
                {i.id === 'wheel' ? '' : 'about '}{degrees(i.temp, settings.unit)}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function CycleStrip() {
  const { settings, logs, day, phase, learned, updateSettings } = useApp();
  const [open, setOpen] = useState(false);
  if (!settings) return null;
  const length = 14;
  const days = Array.from({ length }, (_, i) => i + 1);
  const mine = logs.filter((l) => l.cycleNumber === settings.cycleNumber);
  const lines = days.map((d) => coldLine(d, settings.cycleNumber, learned));
  const top = Math.max(...lines);
  return (
    <section className="card" aria-labelledby="cycle">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h2 id="cycle" className="title">Your line through cycle {settings.cycleNumber}</h2>
        <button type="button" onClick={() => setOpen(true)} className="min-h-[44px] font-semibold text-frost-deep underline underline-offset-4">New infusion</button>
      </div>
      <p className="mt-1 max-w-[56ch] text-slate">{phase.note}</p>
      <ol className="mt-5 flex items-end gap-1 sm:gap-1.5">
        {days.map((d, i) => {
          const entries = mine.filter((l) => l.cycleDay === d);
          const sore = entries.some((l) => l.severity !== 'none');
          const change = i === 0 || lines[i] !== lines[i - 1];
          const current = d === day;
          return (
            <li key={d} className="min-w-0 flex-1 text-center" aria-current={current ? 'date' : undefined}>
              <span className="block h-6 whitespace-nowrap text-left text-base font-semibold tabular-nums" aria-hidden={!change}>{change ? degrees(lines[i], settings.unit) : ''}</span>
              <span
                className={`flex items-end justify-center rounded-lg pb-2 sm:rounded-xl ${current ? 'bg-ink' : phaseFor(d, settings.cycleNumber).id === 'peak' ? 'bg-[#8FC3E0]' : phaseFor(d, settings.cycleNumber).id === 'easing' ? 'bg-[#C0DEED]' : 'bg-frost-pale'}`}
                style={{ height: 40 + Math.max(0, 74 - (top - lines[i]) * 5) }}
              >
                {entries.length > 0 && <span className={`h-2.5 w-2.5 rounded-full border-2 ${current ? 'border-white' : 'border-ink'} ${sore ? current ? 'bg-white' : 'bg-ink' : ''}`} />}
              </span>
              <span className={`mt-1 block text-sm tabular-nums ${current ? 'font-bold' : 'text-slate'}`}>{d}</span>
              <span className="sr-only">
                Day {d}{current ? ', today' : ''}, line {degrees(lines[i], settings.unit)}{entries.length ? sore ? ', symptoms logged' : ', felt fine' : ''}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 flex flex-wrap gap-x-5 text-base text-slate" aria-hidden>
        <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-ink" /> Symptoms</span>
        <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full border-2 border-ink" /> Felt fine</span>
        <span>{day > length ? `Today is day ${day}` : 'Dark bar is today'}</span>
      </p>
      {open && (
        <Dialog title="New infusion" onClose={() => setOpen(false)}>
          <SettingsForm
            initial={{ ...settings, infusionDate: dateInput(new Date()), cycleNumber: settings.cycleNumber + 1 }}
            full={false}
            submitLabel="Start this cycle"
            onSave={(s) => { updateSettings(s); setOpen(false); }}
          />
        </Dialog>
      )}
    </section>
  );
}

/** One mark per trip, so small numbers look small. */
export function WhatWorks() {
  const { logs, learned } = useApp();
  const trips = coldTrips(logs, learned);
  const groups = [
    { label: 'Scarf and gloves', list: trips.filter((l) => l.wore === 'both') },
    { label: 'Only one of them', list: trips.filter((l) => l.wore === 'scarf' || l.wore === 'gloves') },
    { label: 'Neither', list: trips.filter((l) => l.wore === 'neither') },
  ];
  return (
    <section className="card" aria-labelledby="works">
      <h2 id="works" className="title">What works for you</h2>
      {trips.length === 0 ? (
        <p className="mt-2 text-slate">When you check in after a cold trip, say what you wore. This will show whether covering up helps you.</p>
      ) : (
        <>
          <p className="mt-1 text-slate">Your trips below your cold line.</p>
          <dl className="mt-4 space-y-4">
            {groups.map(({ label, list }) => {
              const fine = list.filter((l) => l.severity === 'none').length;
              return (
                <div key={label}>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="font-semibold">{label}</dt>
                    <dd className="tabular-nums">{list.length ? `fine on ${fine} of ${list.length}` : 'no trips yet'}</dd>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5" aria-hidden>
                    {[...list].sort((a, b) => Number(a.severity !== 'none') - Number(b.severity !== 'none')).slice(0, 30).map((l) => (
                      <span key={l.id} className={`h-5 w-5 ${l.severity === 'none' ? 'rounded-full bg-ember' : 'scale-[0.78] rotate-45 rounded-[3px] bg-frost'}`} />
                    ))}
                  </div>
                </div>
              );
            })}
          </dl>
          <p className="mt-4 flex flex-wrap gap-x-5 text-base text-slate" aria-hidden>
            <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-ember" /> Felt fine</span>
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rotate-45 bg-frost" /> Had symptoms</span>
          </p>
        </>
      )}
    </section>
  );
}
