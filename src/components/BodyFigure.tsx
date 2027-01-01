'use client';

import { useEffect, useRef, useState } from 'react';
import type { BodyZone } from '@/lib/ctcae';
import type { BodyScene } from '@/scene/bodyScene';
import BodyFigureFlat from './BodyFigureFlat';

/** 3D body map, with the flat drawing if 3D is unavailable. The buttons beside it always work. */
export default function BodyFigure({ selected, onToggle }: { selected: BodyZone[]; onToggle: (z: BodyZone) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<BodyScene | null>(null);
  const toggle = useRef(onToggle);
  const zones = useRef(selected);
  toggle.current = onToggle;
  zones.current = selected;
  const [flat, setFlat] = useState(false);

  useEffect(() => {
    let gone = false;
    import('@/scene/bodyScene')
      .then(({ createBodyScene }) => {
        if (gone || !host.current) return;
        scene.current = createBodyScene(host.current, (z) => toggle.current(z));
        scene.current.select(zones.current);
      })
      .catch(() => { if (!gone) setFlat(true); });
    return () => {
      gone = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => { scene.current?.select(selected); }, [selected]);

  if (flat) return <BodyFigureFlat selected={selected} onToggle={onToggle} />;
  return <div ref={host} aria-hidden className="h-[300px] w-full overflow-hidden rounded-3xl bg-mist" />;
}
