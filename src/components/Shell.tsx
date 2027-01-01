'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Settings2 } from 'lucide-react';
import { useApp } from './AppProvider';
import Dialog from './Dialog';
import Emergency from './Emergency';
import SettingsForm from './SettingsForm';
import Welcome from './Welcome';

function Mark() {
  return (
    <svg viewBox="0 0 32 36" className="h-8 w-7" aria-hidden>
      <path d="M16 2 29 7v11c0 8-5.5 13.5-13 16C8.5 31.5 3 26 3 18V7z" fill="#4FA3D1" />
      <path d="M3.5 18C4 8 11 7 16 14s10 8 13 1v3c0 8-5.5 13.5-13 16C8.7 31.6 3.5 26 3.5 18z" fill="#12577F" />
      <path d="M8 17h16" stroke="#FFC08A" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

export default function Shell({ children }: { children: ReactNode }) {
  const app = useApp();
  const path = usePathname().replace(/(.)\/$/, '$1');
  const [open, setOpen] = useState<'settings' | 'emergency' | null>(null);
  const [erasing, setErasing] = useState(false);

  const tab = (href: string, label: string) => (
    <Link
      href={href}
      aria-current={path === href ? 'page' : undefined}
      className={`flex min-h-[44px] items-center rounded-full px-3.5 text-base font-semibold sm:px-5 ${path === href ? 'bg-white text-ink' : 'text-white hover:bg-white/10'}`}
    >
      {label}
    </Link>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <header className="on-night relative z-10 -mb-px bg-night text-white">
        {app.demo && (
          <div className="flex flex-wrap items-center justify-center gap-x-4 bg-ember-glow px-4 text-base text-night">
            <span className="py-1.5">Sample patient. Nothing here is saved.</span>
            <button type="button" onClick={app.exitDemo} className="min-h-[44px] font-semibold underline underline-offset-4">
              Use my own details
            </button>
          </div>
        )}
        <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Link href="/" className="flex min-h-[44px] items-center gap-2.5 font-display text-xl font-semibold">
            <Mark /> <span className={app.settings ? 'hidden sm:inline' : ''}>FrostShield</span>
          </Link>
          {app.settings && (
            <nav aria-label="Main" className="flex items-center gap-1">
              {tab('/', 'Today')}
              {tab('/report', 'For my team')}
              <button type="button" onClick={() => setOpen('settings')} aria-label="Settings" className="ml-1 grid h-11 w-11 place-items-center rounded-full hover:bg-white/10">
                <Settings2 className="h-5 w-5" aria-hidden />
              </button>
            </nav>
          )}
        </div>
      </header>

      {app.saveFailed && (
        <p role="alert" className="bg-[#FDECEA] px-4 py-3 text-center text-[#5F120D]">
          Your browser is blocking storage, so changes will be lost when you close this page. Private browsing is a common cause.
        </p>
      )}

      <main className="flex-1">
        {!app.ready ? <div className="sky min-h-[70vh]" /> : app.settings ? children : <Welcome />}
      </main>

      <footer className="mx-auto w-full max-w-[1120px] px-4 pb-10 pt-8 text-base text-slate sm:px-6">
        {app.settings && (
          <button type="button" onClick={() => setOpen('emergency')} className="mb-4 min-h-[44px] font-semibold text-[#9C1F18] underline underline-offset-4">
            Hard to breathe or swallow?
          </button>
        )}
        <p className="max-w-[70ch]">
          FrostShield is a self-tracking aid, not a medical device. Its temperature lines are cautious starting points, not
          clinical cut-offs. Follow your care team&rsquo;s advice first. Check-ins stay on this device. Only an approximate
          location is sent, to Open-Meteo, to get the weather.
        </p>
      </footer>

      {open === 'emergency' && (
        <Dialog title="Hard to breathe or swallow?" onClose={() => setOpen(null)}>
          <Emergency phone={app.settings?.carePhone ?? ''} />
        </Dialog>
      )}
      {open === 'settings' && app.settings && (
        <Dialog title="Your details" onClose={() => { setOpen(null); setErasing(false); }}>
          <SettingsForm initial={app.settings} full submitLabel="Save" onSave={(s) => { app.updateSettings(s); setOpen(null); }} />
          {!app.demo && (
            <div className="mt-6 border-t border-line pt-4">
              {erasing ? (
                <div>
                  <p>This erases every check-in and your details from this device. It cannot be undone.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="btn bg-[#9C1F18] text-white hover:bg-[#7A1611]" onClick={() => { app.erase(); setOpen(null); setErasing(false); }}>
                      Erase everything
                    </button>
                    <button type="button" className="btn-soft" onClick={() => setErasing(false)}>Keep my data</button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setErasing(true)} className="min-h-[44px] font-semibold text-[#9C1F18] underline underline-offset-4">
                  Erase my data
                </button>
              )}
            </div>
          )}
        </Dialog>
      )}
    </div>
  );
}
