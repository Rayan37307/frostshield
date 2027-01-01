import type { BodyZone } from '@/lib/ctcae';

const SPOTS: Record<BodyZone, [number, number, number][]> = {
  face: [[100, 34, 13]],
  jaw: [[100, 64, 11]],
  throat: [[100, 92, 11]],
  hands: [[38, 198, 14], [162, 198, 14]],
  feet: [[78, 326, 14], [122, 326, 14]],
};

/** Tap targets for sighted users. The labelled buttons beside it do the same for everyone. */
export default function BodyFigureFlat({ selected, onToggle }: { selected: BodyZone[]; onToggle: (z: BodyZone) => void }) {
  return (
    <svg viewBox="10 0 180 348" className="mx-auto h-[270px] w-auto" aria-hidden>
      <g stroke="#CBDDE5" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M100 76v34" strokeWidth={20} />
        <path d="M72 128 46 162 38 198M128 128l26 34 8 36" strokeWidth={20} />
        <path d="M86 214 80 270 78 324M114 214l6 56 2 54" strokeWidth={25} />
        <path d="M80 128h40l-5 80H85z" strokeWidth={28} fill="#CBDDE5" />
      </g>
      <ellipse cx={100} cy={44} rx={32} ry={38} fill="#CBDDE5" />
      {(Object.keys(SPOTS) as BodyZone[]).flatMap((zone) =>
        SPOTS[zone].map(([cx, cy, r], i) => (
          <g key={`${zone}${i}`} onClick={() => onToggle(zone)} className="cursor-pointer">
            <circle cx={cx} cy={cy} r={r + 3} fill="transparent" />
            <circle
              cx={cx} cy={cy} r={r}
              fill={selected.includes(zone) ? '#1F7FB5' : '#fff'}
              stroke={selected.includes(zone) ? '#12577F' : '#6F8894'} strokeWidth={2.5}
            />
          </g>
        ))
      )}
    </svg>
  );
}
