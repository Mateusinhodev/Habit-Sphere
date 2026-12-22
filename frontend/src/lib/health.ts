import type { DayPoint, DoseItem, DoseState, Med, MedKind } from '../api/types';
import { WEEKDAY_SHORT } from './palette';

export const KIND_LABEL: Record<MedKind, string> = { medicine: 'Medicamento', vitamin: 'Vitamina', supplement: 'Suplemento' };

export const DOSE_STATE: Record<DoseState, { label: string; cls: string }> = {
  taken: { label: 'tomada', cls: 'bg-ok/15 text-ok' },
  skipped: { label: 'pulada', cls: 'bg-panel3 text-muted' },
  late: { label: 'atrasada', cls: 'bg-danger/15 text-danger' },
  due: { label: 'na hora', cls: 'bg-gold/20 text-gold' },
  upcoming: { label: 'a seguir', cls: 'bg-panel2 text-muted' },
};

/** 90 → "1h30"; 45 → "45 min"; 120 → "2h". */
export function minutesLabel(min: number | null | undefined): string {
  if (min === null || min === undefined) return '—';
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`;
}

/** "Todos os dias", "Seg, Qua e Sex" etc. */
export function weekdaysLabel(days: number[]): string {
  if (days.length === 7) return 'todos os dias';
  const set = new Set(days);
  if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))) return 'dias úteis';
  if (days.length === 2 && set.has(0) && set.has(6)) return 'fins de semana';
  const names = [1, 2, 3, 4, 5, 6, 0].filter((d) => set.has(d)).map((d) => WEEKDAY_SHORT[d]);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}` : names[0] ?? '';
}

export function scheduleLabel(m: Pick<Med, 'times' | 'weekdays'>): string {
  const n = m.times.length;
  return `${n}× ao dia (${m.times.join(', ')}) · ${weekdaysLabel(m.weekdays)}`;
}

/** Doses que merecem aviso agora: na hora ou atrasadas (de hoje). */
export const pendingDoses = (doses: DoseItem[] | undefined) => (doses ?? []).filter((d) => d.state === 'due' || d.state === 'late');

/** Pontos mínimos para reaproveitar o gráfico de barras dos relatórios. */
export function toPoints(days: string[], today: string): DayPoint[] {
  return days.map((day) => ({ day, future: day > today, scheduled: 0, completed: 0, seconds: 0, waterMl: 0, sleepMinutes: null, todosDone: 0, missionsDone: 0 }));
}

export const stockLabel = (m: Pick<Med, 'stock' | 'stockDays'>): { text: string; low: boolean } | null => {
  if (m.stock === null) return null;
  if (m.stock === 0) return { text: 'acabou', low: true };
  const low = m.stockDays !== null && m.stockDays <= 7;
  const days = m.stockDays !== null ? ` · dura ${m.stockDays} ${m.stockDays === 1 ? 'dia' : 'dias'}` : '';
  return { text: `${m.stock} un.${days}`, low };
};
