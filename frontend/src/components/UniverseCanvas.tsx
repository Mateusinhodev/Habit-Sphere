import { useEffect, useMemo, useState } from 'react';
import type { UniverseArea } from '../api/types';
import { COLORS } from '../lib/palette';
import { packCircles } from '../lib/pack';

const WIDE = { w: 1000, h: 560, font: 15, char: 9 };
const TALL = { w: 560, h: 760, font: 21, char: 12 }; // celular: canvas mais alto para o texto ficar legível
const MIN_R = 36;
const MAX_R = 92;

/** Raio da esfera a partir do `size` (0..1) calculado pela API. */
export const radiusFor = (size: number) => MIN_R + size * (MAX_R - MIN_R);

function useNarrow() {
  const query = '(max-width: 640px)';
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return narrow;
}

export function UniverseCanvas({ areas, selectedId, onSelect }: { areas: UniverseArea[]; selectedId: number | null; onSelect: (id: number) => void }) {
  const narrow = useNarrow();
  const { w: W, h: H, font, char } = narrow ? TALL : WIDE;
  const placed = useMemo(
    () => packCircles(areas.map((h) => ({ id: h.id, r: radiusFor(h.size), labelW: h.name.length * char + 28 })), W, H),
    [areas, W, H, char],
  );
  const byId = new Map(areas.map((h) => [h.id, h]));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-2xl border border-line bg-panel" role="group" aria-label="Universo de áreas da vida">
      <defs>
        {Object.entries(COLORS).map(([key, hex]) => (
          <radialGradient id={`g-${key}`} key={key} cx="32%" cy="28%" r="75%">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="40%" stopColor={hex} />
            <stop offset="100%" stopColor={hex} stopOpacity="0.72" />
          </radialGradient>
        ))}
        <radialGradient id="space" cx="50%" cy="45%" r="70%">
          <stop offset="0%" stopColor="#7882c8" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#7882c8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill="url(#space)" rx="16" />

      {placed.map((p, i) => {
        const h = byId.get(p.id)!;
        const hex = COLORS[h.color];
        const ring = p.r + 9;
        const circ = 2 * Math.PI * ring;
        const selected = selectedId === h.id;
        const shrinking = h.trend === 'shrinking';
        return (
          <g
            key={p.id}
            transform={`translate(${p.x} ${p.y})`}
            role="button"
            tabIndex={0}
            aria-pressed={selected}
            aria-label={`${h.name}: ${h.streak} dias seguidos, ${Math.round(h.todayProgress * 100)}% da meta de hoje`}
            onClick={() => onSelect(h.id)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(h.id))}
            style={{ cursor: 'pointer', outline: 'none' }}
            opacity={shrinking ? 0.6 : 1}
          >
            <g className="orb-breathe" style={{ animationDelay: `${(i % 5) * -1.2}s`, transition: 'transform .6s ease' }}>
              <circle r={ring} fill="none" stroke="#fff" strokeOpacity="0.08" strokeWidth="4" />
              <circle r={ring} fill="none" stroke={hex} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${h.todayProgress * circ} ${circ}`} transform="rotate(-90)" />
              <circle r={p.r} fill={`url(#g-${h.color})`} style={{ filter: `drop-shadow(0 0 ${10 + p.r * 0.25}px ${hex}77)` }} />
              {selected && <circle r={p.r + 18} fill="none" stroke="#f1f0fa" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="3 6" />}
              <text textAnchor="middle" dominantBaseline="central" fontSize={p.r * 0.7}>{h.icon}</text>
            </g>
            <text y={p.r + 12 + font} dominantBaseline="auto" textAnchor="middle" fontSize={font} fontWeight="600" fill={selected ? '#f1f0fa' : '#9298b8'} style={{ fontFamily: 'Inter, sans-serif' }}>
              {h.name}{shrinking ? ' ↓' : ''}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
