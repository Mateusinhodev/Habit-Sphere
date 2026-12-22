import { useEffect, useMemo, useRef, useState } from 'react';
import type { UniverseArea } from '../api/types';
import { COLORS } from '../lib/palette';
import { packCircles } from '../lib/pack';
import { iconComponent } from './Icon';

function SphereIcon({ name, r }: { name: string; r: number }) {
  const C = iconComponent(name);
  const s = r * 0.8;
  return <C x={-s / 2} y={-s / 2} width={s} height={s} color="#0a0a14" strokeWidth={1.8} opacity={0.8} aria-hidden />;
}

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

const STORE = 'hs-universe-pos';
type Pos = Record<string, { x: number; y: number }>;
const readPos = (): Pos => {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '{}') as Pos;
  } catch {
    return {};
  }
};

export function UniverseCanvas({ areas, selectedId, onSelect }: { areas: UniverseArea[]; selectedId: number | null; onSelect: (id: number) => void }) {
  const narrow = useNarrow();
  const { w: W, h: H, font, char } = narrow ? TALL : WIDE;
  const placed = useMemo(
    () => packCircles(areas.map((h) => ({ id: h.id, r: radiusFor(h.size), labelW: h.name.length * char + 28 })), W, H),
    [areas, W, H, char],
  );
  const byId = new Map(areas.map((h) => [h.id, h]));

  // esferas arrastáveis: a posição escolhida fica salva neste navegador (uma por tamanho de tela)
  const layoutKey = narrow ? 'tall' : 'wide';
  const [saved, setSaved] = useState<Pos>(readPos);
  const [drag, setDrag] = useState<{ id: number; x: number; y: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const moved = useRef(false);
  const start = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);
  const posOf = (id: number, base: { x: number; y: number }) => (drag?.id === id ? drag : saved[`${layoutKey}:${id}`] ?? base);
  const clampTo = (id: number, x: number, y: number, r: number) => ({ id, x: Math.min(W - r - 12, Math.max(r + 12, x)), y: Math.min(H - r - 40, Math.max(r + 12, y)) });
  const persist = (next: Pos) => {
    setSaved(next);
    try {
      localStorage.setItem(STORE, JSON.stringify(next));
    } catch {
      /* sem armazenamento: a posição vale só nesta sessão */
    }
  };
  const toSvg = (e: { clientX: number; clientY: number }) => {
    const m = svg.current!.getScreenCTM()!.inverse();
    const pt = svg.current!.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const r = pt.matrixTransform(m);
    return { x: r.x, y: r.y };
  };
  const hasCustom = placed.some((p) => saved[`${layoutKey}:${p.id}`]);
  const reset = () => {
    const next = { ...saved };
    for (const k of Object.keys(next)) if (k.startsWith(`${layoutKey}:`)) delete next[k];
    persist(next);
  };

  return (
    <>
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="space-panel w-full touch-none select-none rounded-2xl" role="group" aria-label="Universo de áreas da vida. Arraste as esferas para reorganizar; com a esfera em foco, use as setas do teclado.">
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
        const pos = posOf(p.id, p);
        const dragging = drag?.id === p.id;
        return (
          <g
            key={p.id}
            transform={`translate(${pos.x} ${pos.y})`}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              (e.currentTarget as SVGGElement).setPointerCapture(e.pointerId);
              const at = toSvg(e);
              start.current = { px: at.x, py: at.y, ox: pos.x, oy: pos.y };
              moved.current = false;
            }}
            onPointerMove={(e) => {
              const st = start.current;
              if (!st) return;
              const at = toSvg(e);
              if (!moved.current && Math.hypot(at.x - st.px, at.y - st.py) < 5) return;
              moved.current = true;
              setDrag(clampTo(p.id, st.ox + at.x - st.px, st.oy + at.y - st.py, p.r));
            }}
            onPointerUp={() => {
              start.current = null;
              if (drag) persist({ ...saved, [`${layoutKey}:${drag.id}`]: { x: Math.round(drag.x), y: Math.round(drag.y) } });
              setDrag(null);
            }}
            onPointerCancel={() => {
              start.current = null;
              setDrag(null);
            }}
            role="button"
            tabIndex={0}
            aria-pressed={selected}
            aria-label={`${h.name}: ${h.streak} dias seguidos, ${Math.round(h.todayProgress * 100)}% da meta de hoje`}
            onClick={() => {
              if (moved.current) {
                moved.current = false; // o clique que termina um arraste não seleciona
                return;
              }
              onSelect(h.id);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') return e.preventDefault(), onSelect(h.id);
              const step = e.shiftKey ? 40 : 15;
              const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
              if (!d) return;
              e.preventDefault();
              const n = clampTo(p.id, pos.x + d[0], pos.y + d[1], p.r);
              persist({ ...saved, [`${layoutKey}:${p.id}`]: { x: Math.round(n.x), y: Math.round(n.y) } });
            }}
            style={{ cursor: dragging ? 'grabbing' : 'grab', outline: 'none' }}
            opacity={shrinking ? 0.6 : 1}
          >
            <g className="orb-breathe" style={{ animationDelay: `${(i % 5) * -1.2}s`, transition: 'transform .6s ease' }}>
              <circle r={ring} fill="none" stroke="#fff" strokeOpacity="0.08" strokeWidth="4" />
              <circle r={ring} fill="none" stroke={hex} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${h.todayProgress * circ} ${circ}`} transform="rotate(-90)" />
              <circle r={p.r} fill={`url(#g-${h.color})`} style={{ filter: `drop-shadow(0 0 ${10 + p.r * 0.25}px ${hex}77)` }} />
              {selected && <circle r={p.r + 18} fill="none" stroke="#f1f0fa" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="3 6" />}
              <SphereIcon name={h.icon} r={p.r} />
            </g>
            <text y={p.r + 12 + font} dominantBaseline="auto" textAnchor="middle" fontSize={font} fontWeight="600" fill={selected ? '#f1f0fa' : '#9298b8'} style={{ fontFamily: 'Inter, sans-serif' }}>
              {h.name}{shrinking ? ' ↓' : ''}
            </text>
          </g>
        );
      })}
    </svg>
    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted">
      <span>Arraste as esferas para organizar o universo do seu jeito.</span>
      {hasCustom && <button className="underline hover:text-ink" onClick={reset}>Reorganizar automaticamente</button>}
    </div>
    </>
  );
}
