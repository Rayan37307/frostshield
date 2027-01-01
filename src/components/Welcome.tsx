'use client';

import { useApp } from './AppProvider';
import SettingsForm from './SettingsForm';

export default function Welcome() {
  const { startDemo, updateSettings } = useApp();
  return (
    <div className="sky on-night text-white">
      <div className="mx-auto grid max-w-[1120px] items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:min-h-[78vh] lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div>
          <h1 className="text-[44px] font-semibold leading-[1.02] sm:text-[64px]">What does today&rsquo;s cold mean for you?</h1>
          <p className="mt-5 max-w-[46ch] text-xl leading-relaxed text-[#D5E6EE]">
            Oxaliplatin can make cold air, cold drinks and cold metal hurt. How much changes with each day of your cycle.
            FrostShield turns the weather into a forecast for your body, and learns from how you feel.
          </p>
          <button type="button" onClick={startDemo} className="btn mt-7 bg-ember-glow text-night hover:bg-white">
            Look around with a sample patient
          </button>
        </div>
        <div className="rounded-[28px] bg-white p-5 text-ink sm:p-8 [&_:focus-visible]:!outline-frost">
          <h2 className="mb-5 text-[26px] font-semibold">Set up yours</h2>
          <SettingsForm initial={null} full={false} submitLabel="See my forecast" onSave={updateSettings} />
          <p className="mt-4 text-base text-slate">No account. Your details stay on this device.</p>
        </div>
      </div>
    </div>
  );
}
