'use client';

import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import type { ShieldScene, ShieldState } from '@/scene/shieldScene';
import { wantsLessMotion } from '@/lib/motion';

/** How far inside their limits someone is: 1 at the cold line, 0 at 20 degrees below it. */
export const warmthFrom = (feels: number, line: number) => Math.min(1, Math.max(0, 1 - (line - feels) / 20));

export default function ShieldView({ state, label, className = '' }: { state: ShieldState; label: string; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ShieldScene | null>(null);
  const latest = useRef(state);
  latest.current = state;
  const [status, setStatus] = useState<'loading' | 'ready' | 'none'>('loading');
  const [moving, setMoving] = useState(true);

  useEffect(() => {
    let gone = false;
    const calm = wantsLessMotion();
    setMoving(!calm);
    import('@/scene/shieldScene')
      .then(({ createShieldScene }) => {
        if (gone || !host.current) return;
        scene.current = createShieldScene(host.current, latest.current, !calm);
        setStatus('ready');
      })
      // No WebGL: the headline, numbers and chart already say everything.
      .catch(() => { if (!gone) setStatus('none'); });
    return () => {
      gone = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  const { warmth, covered, feels, wind } = state;
  useEffect(() => { scene.current?.update({ warmth, covered, feels, wind }); }, [warmth, covered, feels, wind]);

  if (status === 'none') return null;
  return (
    <div className={`relative ${className}`}>
      <div ref={host} role="img" aria-label={label} className={`absolute inset-0 transition-opacity duration-700 ${status === 'ready' ? 'opacity-100' : 'opacity-0'}`} />
      {status === 'ready' && (
        <button
          type="button"
          onClick={() => { setMoving(!moving); scene.current?.setMoving(!moving); }}
          aria-label={moving ? 'Pause motion' : 'Play motion'}
          className="absolute bottom-0 right-0 grid h-11 w-11 place-items-center rounded-full bg-white/15 hover:bg-white/30"
        >
          {moving ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
        </button>
      )}
    </div>
  );
}
