import { type ReactNode, useState } from 'react';
import type { DayPoint } from '../api/types';
import { addDays, shortDate } from '../lib/format';
import { bucketDays, delta, heatLevel, monthMarks, movingAverage, niceScale, weekColumns } from '../lib/reports';
import { WEEKDAY_SHORT } from '../lib/palette';

/** Variação em relação ao período anterior. `goodWhen` diz se subir é bom ou ruim (ex.: afazeres atrasados). */
export function DeltaBadge({ cur, prev, unit = '%', goodWhen = 'up', format }: { cur: number | null | undefined; prev: number | null | undefined; unit?: '%' | 'pp' | 'abs'; goodWhen?: 'up' | 'down'; format?: (n: number) => string }) {
  const d = delta(cur, prev);
  if (!d) return <span className="text-[11px] text-dim">sem período anterior</span>;
  if (d.dir === 'same') return <span className="text-[11px] text-muted">= igual ao anterior</span>;
  const good = (d.dir === 'up') === (goodWhen === 'up');
  let text: string;
  if (unit === 'pp') text = `${Math.abs(d.diff * 100).toFixed(0)} p.p.`;
  else if (unit === 'abs') text = format ? format(Math.abs(d.diff)) : String(Math.abs(Math.round(d.diff)));
  else text = d.rel === null ? 'novo' : `${Math.abs(d.rel * 100).toFixed(0)}%`;
  return (
    <span className={`text-[11px] font-semibold ${good ? 'text-ok' : 'text-danger'}`} title="Comparado com o período anterior de mesmo tamanho">
      {d.dir === 'up' ? '▲' : '▼'} {text} <span className="font-normal text-dim">vs. anterior</span>
    </span>
  );
}

export function StatCard({ value, label, hint, children }: { value: ReactNode; label: string; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-4">
      <div className="font-mono text-2xl font-bold">{value}</div>
      <div className="mt-1 text-xs text-muted">{label}</div>
      {hint && <div className="mt-1 text-[11px] text-dim">{hint}</div>}
      {children && <div className="mt-1.5">{children}</div>}
    </div>
  );
}

export function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      <div className="mb-3">
        <h2 className="font-display text-lg font-semibold">{title}</h2>
        {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

export function Card({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-line bg-panel p-5 ${className}`}>
      {title && <h3 className="mb-3 font-display text-sm font-semibold text-ink">{title}</h3>}
      {children}
    </div>
  );
}

export function ProgressRow({ label, value, max, color, right }: { label: ReactNode; value: number; max: number; color: string; right?: ReactNode }) {
  const w = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <li>
      <div className="mb-1 flex items-center justify-between gap-3 text-sm">
        <span className="min-w-0 truncate">{label}</span>
        <span className="shrink-0 font-mono text-xs text-muted">{right}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-panel2" role="progressbar" aria-valuenow={Math.round(w)} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full" style={{ width: `${w}%`, background: color }} />
      </div>
    </li>
  );
}

interface ChartProps {
  days: DayPoint[];
  value: (p: DayPoint) => number | null;
  color: string;
  format: (n: number) => string;
  /** meta desenhada como linha tracejada; barras que a atingem ficam em cor cheia */
  goal?: number;
  /** como juntar os dias quando o período é longo */
  agg?: 'sum' | 'avg';
  /** escala fixa (ex.: 100 para porcentagem) */
  max?: number;
  /** passos "redondos" para o eixo (ex.: minutos: 15, 30, 60…) */
  steps?: number[];
  label: string;
}

/**
 * Gráfico de barras em SVG: eixo com valores redondos, linha de meta (barras abaixo dela ficam mais claras),
 * valores sobre as barras quando são poucas, linha de tendência (média de 7 dias) em períodos longos
 * e leitura detalhada ao passar o mouse ou tocar numa barra. Dias futuros ficam apagados.
 */
export function BarChart({ days, value, color, format, goal, agg = 'sum', max, steps, label }: ChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  const grouped = bucketDays(days);
  const buckets = grouped.map((b) => {
    const vals = b.items.filter((p) => !p.future).map(value).filter((v): v is number => v !== null);
    const total = vals.reduce((a, v) => a + v, 0);
    const v = vals.length === 0 ? null : agg === 'sum' ? total : total / vals.length;
    return { label: b.label, v, future: b.items.every((p) => p.future), first: b.items[0].day };
  });
  const daily = grouped.every((g) => g.items.length === 1);
  const trend = daily && buckets.length >= 14 ? movingAverage(buckets.map((b) => b.v), 7) : null;

  const dataMax = Math.max(goal ?? 0, ...buckets.map((b) => b.v ?? 0));
  const scale = max !== undefined ? { top: max, ticks: [0, max / 4, max / 2, (max * 3) / 4, max] } : niceScale(dataMax, steps);
  const top = scale.top;
  const W = 640;
  const H = 200;
  const padL = 48;
  const padT = 14;
  const padB = 24;
  const innerW = W - padL - 8;
  const innerH = H - padB - padT;
  const bw = innerW / buckets.length;
  const y = (v: number) => padT + innerH - (Math.min(v, top) / top) * innerH;
  const every = Math.ceil(buckets.length / 8);
  const showValues = buckets.length <= 14;
  const summary = buckets.map((b) => `${b.label}: ${b.v === null ? 'sem dados' : format(b.v)}`).join('; ');
  const hb = hover !== null ? buckets[hover] : null;
  const hx = hover !== null ? ((padL + hover * bw + bw / 2) / W) * 100 : 0;

  return (
    <div className="relative" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${label}. ${summary}`}>
        {scale.ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - 8} y1={y(t)} y2={y(t)} stroke="currentColor" className="text-line" strokeWidth={1} strokeDasharray={t === 0 ? undefined : '2 4'} />
            <text x={padL - 6} y={y(t) + 3} textAnchor="end" className="fill-dim" fontSize={9}>{format(t)}</text>
          </g>
        ))}
        {buckets.map((b, i) => {
          const x = padL + i * bw;
          const h = b.v === null ? 0 : padT + innerH - y(b.v);
          const met = goal === undefined || b.v === null || b.v >= goal;
          return (
            <g key={b.first}>
              {hover === i && <rect x={x} width={bw} y={padT} height={innerH} fill="currentColor" className="text-panel3" opacity={0.45} rx={3} />}
              {b.v !== null && <rect x={x + bw * 0.14} width={bw * 0.72} y={y(b.v)} height={Math.max(h, b.v > 0 ? 2 : 0)} rx={Math.min(4, bw * 0.2)} fill={color} opacity={met ? 0.95 : 0.5} />}
              {b.future && <rect x={x + bw * 0.14} width={bw * 0.72} y={padT + innerH - 2} height={2} fill="currentColor" className="text-line" />}
              {showValues && b.v !== null && b.v > 0 && bw > 34 && <text x={x + bw / 2} y={y(b.v) - 4} textAnchor="middle" fontSize={9} className="fill-muted">{format(b.v)}</text>}
              {i % every === 0 && <text x={x + bw / 2} y={H - 6} textAnchor="middle" className="fill-dim" fontSize={9}>{b.label.split(' – ')[0]}</text>}
              <rect x={x} width={bw} y={padT} height={innerH} fill="transparent" onMouseEnter={() => setHover(i)} onTouchStart={() => setHover(i)} />
            </g>
          );
        })}
        {trend && (
          <polyline
            fill="none"
            stroke="currentColor"
            className="text-ink"
            strokeWidth={1.8}
            strokeLinejoin="round"
            opacity={0.75}
            points={trend.map((v, i) => (v === null ? null : `${padL + i * bw + bw / 2},${y(v)}`)).filter(Boolean).join(' ')}
          />
        )}
        {goal !== undefined && goal > 0 && goal <= top && (
          <g>
            <line x1={padL} x2={W - 8} y1={y(goal)} y2={y(goal)} stroke="#F2B84B" strokeDasharray="5 4" strokeWidth={1.5} />
            <text x={W - 10} y={y(goal) - 4} textAnchor="end" fontSize={9} className="fill-gold">meta {format(goal)}</text>
          </g>
        )}
      </svg>
      {hb && (
        <div className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border border-line bg-panel3 px-2.5 py-1.5 text-xs shadow-lg" style={{ left: `${Math.min(88, Math.max(12, hx))}%` }} role="status">
          <div className="text-muted">{hb.label}</div>
          <div className="font-mono font-semibold">{hb.future ? 'ainda não chegou' : hb.v === null ? 'sem dados' : format(hb.v)}</div>
          {goal !== undefined && hb.v !== null && <div className={hb.v >= goal ? 'text-ok' : 'text-dim'}>{hb.v >= goal ? 'meta batida' : `faltou ${format(goal - hb.v)}`}</div>}
        </div>
      )}
      {(trend || goal !== undefined) && (
        <p className="mt-1 flex flex-wrap gap-x-4 text-[11px] text-dim">
          {trend && <span><span className="mr-1 inline-block h-0.5 w-4 bg-ink align-middle opacity-75" />média dos últimos 7 dias</span>}
          {goal !== undefined && goal > 0 && <span><span className="mr-1 inline-block h-2 w-2 rounded-sm align-middle opacity-50" style={{ background: color }} />abaixo da meta</span>}
        </p>
      )}
    </div>
  );
}

export interface HeatCell {
  day: string;
  /** cor do quadrado; null = dia sem nada previsto (borda tracejada) */
  color: string | null;
  title: string;
  /** contorno (ex.: dia perdido) */
  outline?: string;
}

const CELL = 14;

/**
 * Mapa de calor: até 6 semanas numa faixa única; acima disso, em semanas: cada coluna é uma semana (domingo a sábado), do mais antigo (esquerda)
 * ao mais recente (direita), com os meses no topo e os dias da semana ao lado.
 */
export function HeatGrid({ cells, label, size = CELL }: { cells: HeatCell[]; label: string; size?: number }) {
  // períodos curtos (até 6 semanas) ficam numa faixa única, lida da esquerda para a direita, com o dia do mês embaixo
  if (cells.length <= 42) {
    const every = cells.length > 31 ? 5 : cells.length > 21 ? 2 : 1;
    return (
      <div className="overflow-x-auto pb-1" role="img" aria-label={label}>
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(${Math.max(size, 14)}px, ${size + 14}px))` }}>
          {cells.map((c) => (
            <span key={c.day} title={c.title} className="aspect-square rounded-[4px]" style={{ background: c.color ?? 'transparent', border: c.outline ? `2px solid ${c.outline}` : c.color === null ? '1px dashed rgb(140 150 200 / 0.25)' : undefined }} />
          ))}
          {cells.map((c, i) => (
            <span key={`l${c.day}`} className="text-center font-mono text-[10px] text-dim">{i % every === 0 || c.day.endsWith('-01') ? Number(c.day.slice(8)) : ''}</span>
          ))}
        </div>
        <div className="mt-0.5 flex justify-between text-[10px] text-dim"><span>{shortDate(cells[0].day)}</span><span>{shortDate(cells[cells.length - 1].day)}</span></div>
      </div>
    );
  }
  const cols = weekColumns(cells);
  const months = monthMarks(cols);
  const box = { height: size, width: size };
  return (
    <div className="flex gap-1 overflow-x-auto pb-1" role="img" aria-label={label}>
      <div className="mr-1 flex flex-col gap-1 text-[10px] text-dim" style={{ paddingTop: 16 }}>
        {WEEKDAY_SHORT.map((w, i) => <span key={w} className={i % 2 ? 'opacity-0' : ''} style={{ height: size, lineHeight: `${size}px` }}>{w[0]}</span>)}
      </div>
      {cols.map((col, ci) => (
        <div key={ci} className="flex flex-col gap-1">
          <span className="h-3 whitespace-nowrap text-[10px] leading-3 text-dim" style={{ width: size }}>{months[ci] ?? ''}</span>
          {Array.from({ length: 7 }, (_, r) => {
            const c = col[r];
            if (!c) return <span key={r} style={box} />;
            return <span key={r} title={c.title} className="rounded-[3px]" style={{ ...box, background: c.color ?? 'transparent', border: c.outline ? `2px solid ${c.outline}` : c.color === null ? '1px dashed rgb(140 150 200 / 0.25)' : undefined }} />;
          })}
        </div>
      ))}
    </div>
  );
}

export const HEAT = ['#202a52', '#3b4a86', '#5b78c9', '#4ecdc4', '#6ee7b7'];

export function HeatLegend({ extra, scale = true }: { extra?: ReactNode; scale?: boolean }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-dim">
      {scale && <>menos {HEAT.map((c) => <span key={c} className="h-3 w-3 rounded-[3px]" style={{ background: c }} />)} mais</>}
      <span className={`${scale ? 'ml-3 ' : ''}inline-flex items-center gap-1`}><span className="h-3 w-3 rounded-[3px] border border-dashed border-line" /> sem nada previsto</span>
      {extra}
    </div>
  );
}

/** Calendário de calor: cada quadrado é um dia; a cor mostra a % dos hábitos agendados que foram concluídos. */
export function HeatCalendar({ days }: { days: DayPoint[] }) {
  const cells: HeatCell[] = days.map((p) => {
    const lvl = heatLevel(p);
    const what = p.future ? 'ainda não chegou' : lvl === null ? 'sem hábitos agendados' : `${p.completed} de ${p.scheduled} hábitos`;
    return { day: p.day, color: lvl === null ? null : HEAT[lvl], title: `${shortDate(p.day)}: ${what}` };
  });
  return (
    <div>
      <HeatGrid cells={cells} label={`Mapa de calor da conclusão diária. ${days.filter((d) => heatLevel(d) === 4).length} dias com 100%.`} />
      <HeatLegend />
    </div>
  );
}

const HABIT_STATE: Record<string, { title: string; alpha: string | null; outline?: string }> = {
  d: { title: 'concluído', alpha: null },
  m: { title: 'perdido', alpha: '#2b1530', outline: '#ff7391' },
  p: { title: 'hoje, ainda pendente', alpha: '#9189c0' },
  f: { title: 'ainda não chegou', alpha: '#24204a' },
};

/** Calendário de um hábito: concluído na cor do hábito, perdido em vermelho, dia sem agenda tracejado. */
export function HabitHeat({ calendar, from, color, name, size = 12 }: { calendar: string; from: string; color: string; name: string; size?: number }) {
  const cells: HeatCell[] = [...calendar].map((ch, i) => {
    const day = addDays(from, i);
    const st = HABIT_STATE[ch];
    if (ch === 'o') return { day, color: null, title: `${shortDate(day)}: sem agenda` };
    return { day, color: st && st.alpha ? st.alpha : color, outline: st?.outline, title: `${shortDate(day)}: ${st?.title ?? ''}` };
  });
  return <HeatGrid cells={cells} size={size} label={`${name}: ${[...calendar].filter((c) => c === 'd').length} dias concluídos, ${[...calendar].filter((c) => c === 'm').length} perdidos.`} />;
}

/** Faixa dos últimos dias de um hábito (do mais antigo ao mais recente), para a linha do Painel. */
export function HabitDots({ recent, color, name }: { recent: string; color: string; name: string }) {
  return (
    <span className="inline-flex items-center gap-[3px]" role="img" aria-label={`${name}: últimos ${recent.length} dias, ${[...recent].filter((c) => c === 'd').length} concluídos`}>
      {[...recent].map((ch, i) => (
        <span key={i} title={HABIT_STATE[ch]?.title ?? (ch === 'o' ? 'sem agenda' : '')} className="h-2 w-2 rounded-[2px]" style={ch === 'o' ? { border: '1px dashed rgb(140 150 200 / 0.35)' } : { background: ch === 'd' ? color : HABIT_STATE[ch]?.alpha ?? 'transparent', border: HABIT_STATE[ch]?.outline ? `1.5px solid ${HABIT_STATE[ch].outline}` : undefined }} />
      ))}
    </span>
  );
}
