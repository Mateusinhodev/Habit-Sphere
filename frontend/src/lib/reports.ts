import type { DayPoint } from '../api/types';
import { addDays, shortDate } from './format';

export interface Delta {
  /** diferença absoluta (atual − anterior) */
  diff: number;
  /** variação relativa; null quando o anterior era zero */
  rel: number | null;
  dir: 'up' | 'down' | 'same';
}

/** Compara o período atual com o anterior. `null` quando não há como comparar. */
export function delta(cur: number | null | undefined, prev: number | null | undefined): Delta | null {
  if (cur == null || prev == null) return null;
  const diff = cur - prev;
  if (Math.abs(diff) < 1e-9) return { diff: 0, rel: 0, dir: 'same' };
  return { diff, rel: prev === 0 ? null : diff / Math.abs(prev), dir: diff > 0 ? 'up' : 'down' };
}

/** 450 -> "7h 30min"; 45 -> "45min" */
export function formatMinutes(min: number | null | undefined): string {
  if (min == null) return '—';
  const m = Math.round(Math.abs(min));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r}min`;
  return r ? `${h}h ${String(r).padStart(2, '0')}min` : `${h}h`;
}

/** 1250 -> "1,25 L"; 600 -> "600 ml" */
export function formatMl(ml: number): string {
  return ml >= 1000 ? `${(ml / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} L` : `${Math.round(ml)} ml`;
}

/** Texto do desvio em minutos: 12 -> "12min depois"; -8 -> "8min antes" */
export function offsetLabel(min: number | null, later = 'depois', earlier = 'antes'): string {
  if (min == null) return '—';
  if (Math.abs(min) < 1) return 'no horário';
  return `${formatMinutes(min)} ${min > 0 ? later : earlier}`;
}

export function rangeLabel(from: string, to: string): string {
  const y = (d: string) => d.slice(0, 4);
  if (from === to) return `${shortDate(from)} ${y(from)}`;
  return y(from) === y(to) ? `${shortDate(from)} – ${shortDate(to)} ${y(to)}` : `${shortDate(from)} ${y(from)} – ${shortDate(to)} ${y(to)}`;
}

/** 0 = sem dados, 1..4 = intensidade, para o mapa de calor. `null` = dia sem hábitos agendados. */
export function heatLevel(p: DayPoint): number | null {
  if (p.future || p.scheduled === 0) return null;
  const r = p.completed / p.scheduled;
  if (r === 0) return 0;
  if (r < 0.5) return 1;
  if (r < 0.8) return 2;
  if (r < 1) return 3;
  return 4;
}

/** Distribui os dias em colunas de semana (domingo primeiro, da esquerda para a direita), preenchendo o começo com vazios. */
export function weekColumns<T extends { day: string }>(days: T[]): (T | null)[][] {
  if (!days.length) return [];
  const lead = new Date(`${days[0].day}T12:00:00Z`).getUTCDay();
  const cells: (T | null)[] = [...Array(lead).fill(null), ...days];
  const cols: (T | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) cols.push(cells.slice(i, i + 7));
  return cols;
}

/**
 * Escala "redonda" para o eixo Y: o menor passo (de `steps`, ou 1/2/5 × 10^k) que cabe o valor máximo em até 5 faixas.
 * Devolve o topo do eixo e as marcas (de 0 ao topo).
 */
export function niceScale(maxValue: number, steps?: number[]): { top: number; ticks: number[] } {
  const max = Math.max(maxValue, 1e-9);
  let candidates = steps;
  if (!candidates) {
    const mag = 10 ** Math.floor(Math.log10(max));
    candidates = [1, 2, 2.5, 5, 10, 20, 25, 50, 100].map((k) => k * mag / 10);
  }
  const step = candidates.find((st) => Math.ceil(max / st) <= 5) ?? candidates[candidates.length - 1];
  const n = Math.max(1, Math.ceil(max / step));
  return { top: n * step, ticks: Array.from({ length: n + 1 }, (_, i) => i * step) };
}

/** Média móvel simples (janela `size`), ignorando os vazios; `null` quando a janela não tem nenhum valor. */
export function movingAverage(values: (number | null)[], size = 7): (number | null)[] {
  return values.map((cur, i) => {
    if (cur === null) return null;
    const win = values.slice(Math.max(0, i - size + 1), i + 1).filter((v): v is number => v !== null);
    return win.length ? win.reduce((a, v) => a + v, 0) / win.length : null;
  });
}

/** Nomes dos meses para o topo do mapa de calor: marca a primeira coluna em que um mês novo aparece. */
export function monthMarks<T extends { day: string }>(cols: (T | null)[][]): (string | null)[] {
  const names = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  let last = -1;
  return cols.map((col) => {
    const first = col.find((c) => c !== null);
    if (!first) return null;
    const m = Number(first.day.slice(5, 7)) - 1;
    if (m === last) return null;
    last = m;
    return names[m];
  });
}

/** Agrupa dias em baldes (semanas) quando o período é longo demais para uma barra por dia. */
export function bucketDays<T extends { day: string }>(days: T[], max = 45): { label: string; items: T[] }[] {
  const size = days.length <= max ? 1 : days.length <= max * 7 ? 7 : 30;
  const out: { label: string; items: T[] }[] = [];
  for (let i = 0; i < days.length; i += size) {
    const items = days.slice(i, i + size);
    out.push({ label: size === 1 ? shortDate(items[0].day) : `${shortDate(items[0].day)} – ${shortDate(items[items.length - 1].day)}`, items });
  }
  return out;
}
