import type { ReactNode } from 'react';
import type { DayPoint } from '../api/types';
import { shortDate } from '../lib/format';
import { bucketDays, delta, heatLevel, weekColumns } from '../lib/reports';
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
  /** meta desenhada como linha tracejada */
  goal?: number;
  /** como juntar os dias quando o período é longo */
  agg?: 'sum' | 'avg';
  /** escala fixa (ex.: 100 para porcentagem) */
  max?: number;
  label: string;
}

/** Gráfico de barras em SVG, com linha de meta, eixo e rótulos; dias futuros ficam apagados. */
export function BarChart({ days, value, color, format, goal, agg = 'sum', max, label }: ChartProps) {
  const buckets = bucketDays(days).map((b) => {
    const vals = b.items.filter((p) => !p.future).map(value).filter((v): v is number => v !== null);
    const total = vals.reduce((a, v) => a + v, 0);
    const v = vals.length === 0 ? null : agg === 'sum' ? total : total / vals.length;
    return { label: b.label, v, future: b.items.every((p) => p.future), first: b.items[0].day };
  });
  const top = max ?? Math.max(goal ?? 0, ...buckets.map((b) => b.v ?? 0), 1) * 1.1;
  const W = 640;
  const H = 190;
  const padL = 44;
  const padB = 24;
  const innerW = W - padL - 8;
  const innerH = H - padB - 8;
  const bw = innerW / buckets.length;
  const y = (v: number) => 8 + innerH - (Math.min(v, top) / top) * innerH;
  const ticks = [0, 0.5, 1].map((t) => t * top);
  const every = Math.ceil(buckets.length / 7);
  const summary = buckets.map((b) => `${b.label}: ${b.v === null ? 'sem dados' : format(b.v)}`).join('; ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${label}. ${summary}`}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={padL} x2={W - 8} y1={y(t)} y2={y(t)} stroke="currentColor" className="text-line" strokeWidth={1} />
          <text x={padL - 6} y={y(t) + 3} textAnchor="end" className="fill-dim" fontSize={10}>{format(t)}</text>
        </g>
      ))}
      {buckets.map((b, i) => {
        const x = padL + i * bw;
        const h = b.v === null ? 0 : innerH - (y(b.v) - 8);
        return (
          <g key={b.first}>
            <title>{`${b.label}: ${b.v === null ? 'sem dados' : format(b.v)}`}</title>
            <rect x={x + bw * 0.14} width={bw * 0.72} y={8} height={innerH} fill="transparent" />
            {b.v !== null && <rect x={x + bw * 0.14} width={bw * 0.72} y={y(b.v)} height={Math.max(h, b.v > 0 ? 2 : 0)} rx={Math.min(4, bw * 0.2)} fill={color} opacity={0.9} />}
            {b.future && <rect x={x + bw * 0.14} width={bw * 0.72} y={8 + innerH - 2} height={2} fill="currentColor" className="text-line" />}
            {i % every === 0 && <text x={x + bw / 2} y={H - 6} textAnchor="middle" className="fill-dim" fontSize={10}>{b.label.split(' – ')[0]}</text>}
          </g>
        );
      })}
      {goal !== undefined && goal > 0 && goal <= top && (
        <g>
          <line x1={padL} x2={W - 8} y1={y(goal)} y2={y(goal)} stroke="#F2B84B" strokeDasharray="5 4" strokeWidth={1.5} />
          <text x={W - 10} y={y(goal) - 4} textAnchor="end" fontSize={10} className="fill-gold">meta {format(goal)}</text>
        </g>
      )}
    </svg>
  );
}

const HEAT = ['#202a52', '#3b4a86', '#5b78c9', '#4ecdc4', '#6ee7b7'];

/** Calendário de calor: cada quadrado é um dia; a cor mostra a % dos hábitos agendados que foram concluídos. */
export function HeatCalendar({ days }: { days: DayPoint[] }) {
  const cols = weekColumns(days);
  const label = (p: DayPoint) => {
    const lvl = heatLevel(p);
    const what = p.future ? 'ainda não chegou' : lvl === null ? 'sem hábitos agendados' : `${p.completed} de ${p.scheduled} hábitos`;
    return `${shortDate(p.day)}: ${what}`;
  };
  return (
    <div>
      <div className="flex gap-1 overflow-x-auto pb-1" role="img" aria-label={`Mapa de calor da conclusão diária. ${days.filter((d) => heatLevel(d) === 4).length} dias com 100%.`}>
        <div className="mr-1 flex flex-col gap-1 pt-0 text-[10px] leading-[14px] text-dim">
          {WEEKDAY_SHORT.map((w, i) => <span key={w} className={i % 2 ? 'opacity-0' : ''}>{w[0]}</span>)}
        </div>
        {cols.map((col, ci) => (
          <div key={ci} className="flex flex-col gap-1">
            {Array.from({ length: 7 }, (_, r) => {
              const p = col[r];
              if (!p) return <span key={r} className="h-[14px] w-[14px]" />;
              const lvl = heatLevel(p);
              return <span key={r} title={label(p)} className="h-[14px] w-[14px] rounded-[3px]" style={{ background: lvl === null ? 'transparent' : HEAT[lvl], border: lvl === null ? '1px dashed rgb(140 150 200 / 0.25)' : undefined }} />;
            })}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-dim">
        menos {HEAT.map((c) => <span key={c} className="h-3 w-3 rounded-[3px]" style={{ background: c }} />)} mais
        <span className="ml-3 inline-flex items-center gap-1"><span className="h-3 w-3 rounded-[3px] border border-dashed border-line" /> sem hábitos no dia</span>
      </div>
    </div>
  );
}
