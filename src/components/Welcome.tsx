'use client';

import { useState } from 'react';
import { degrees } from '@/lib/format';
import { learnShift, coldLine, levelFor, phaseFor } from '@/lib/risk';
import type { Level } from '@/lib/risk';
import { useApp } from './AppProvider';
import SettingsForm from './SettingsForm';
import ShieldView, { warmthFrom } from './ShieldView';

const EXAMPLE = 5; // degrees C: gives each of the three answers somewhere in a cycle
const NOBODY = learnShift([]);
const ANSWER: Record<Level, string> = { limit: 'Too cold to linger.', cover: 'Cover up first.', easy: 'Gentle enough to go out.' };

export default function Welcome() {
  const { startDemo, updateSettings } = useApp();
  const [day, setDay] = useState(3);
  const line = coldLine(day, 1, NOBODY);
  const level = levelFor(EXAMPLE, line);

  return (
    <>
      <section className="sky on-night text-white">
        <div className="mx-auto grid max-w-[1120px] gap-x-6 px-4 pb-28 pt-8 sm:px-6 lg:min-h-[86vh] lg:grid-cols-[1fr_1.05fr] lg:items-center">
          <div>
            <h1 className="text-[46px] font-semibold leading-[1] sm:text-[72px]">What does today&rsquo;s cold mean for you?</h1>
            <p className="mt-5 max-w-[44ch] text-xl leading-relaxed text-[#D5E6EE]">
              The chemo drug oxaliplatin can make cold air, cold drinks and cold metal hurt. FrostShield turns the weather into a
              forecast for your body, and learns from how you feel.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button type="button" onClick={startDemo} className="btn bg-ember-glow text-night hover:bg-white">Try a sample patient</button>
              <a href="#setup" className="btn bg-white/15 text-white hover:bg-white/25">Set up mine</a>
            </div>
          </div>
          <div>
            <ShieldView
              className="-mx-4 h-[340px] sm:mx-0 sm:h-[480px] lg:-mr-10"
              state={{ warmth: warmthFrom(EXAMPLE, line), covered: level !== 'easy', feels: EXAMPLE, wind: 12 }}
              label="A person in the snow inside a warm shield. The shield changes size as you move through the days of a treatment cycle."
            />
            <div className="mx-auto max-w-[440px]">
              <p className="flex items-baseline justify-between gap-4" aria-live="polite">
                <span className="text-lg text-[#D5E6EE]">{degrees(EXAMPLE, 'C')}C on day {day}</span>
                <strong className="font-display text-2xl font-semibold">{ANSWER[level]}</strong>
              </p>
              <input
                type="range" min={1} max={14} value={day} onChange={(e) => setDay(Number(e.target.value))}
                aria-label="Day after infusion" aria-valuetext={`Day ${day}, ${phaseFor(day, 1).label}. ${ANSWER[level]}`}
                className="day-slider mt-2"
              />
              <p className="text-base text-[#D5E6EE]">Same weather, different day after treatment. Drag to see.</p>
            </div>
          </div>
        </div>
      </section>
      <section id="setup" className="relative mx-auto -mt-12 max-w-[760px] scroll-mt-6 px-3 sm:px-6">
        <div className="card">
          <h2 className="mb-5 text-[28px] font-semibold">Set up yours</h2>
          <SettingsForm initial={null} full={false} submitLabel="See my forecast" onSave={(s) => { updateSettings(s); window.scrollTo(0, 0); }} />
          <p className="mt-4 text-base text-slate">No account. Your details stay on this device.</p>
        </div>
      </section>
    </>
  );
}
