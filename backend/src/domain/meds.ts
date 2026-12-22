import { addDays, eachDay, weekday } from './dates';

export type MedKind = 'medicine' | 'vitamin' | 'supplement';

export interface MedSchedule {
  times: string[];
  weekdays: number[];
  startDay: string;
  endDay: string | null;
}

/** Horários previstos de um medicamento em um dia ([] se o dia está fora do tratamento ou da semana). */
export function slotsOn(m: MedSchedule, day: string): string[] {
  if (day < m.startDay || (m.endDay !== null && day > m.endDay)) return [];
  return m.weekdays.includes(weekday(day)) ? m.times : [];
}

export type DoseState = 'taken' | 'skipped' | 'late' | 'due' | 'upcoming';

/**
 * Situação de uma dose. `late` = passou mais de 60 min do horário sem registro;
 * `due` = já está na hora (até 60 min depois); `upcoming` = ainda vai chegar.
 * Dias anteriores sem registro contam como atrasados (`late`).
 */
export function doseState(args: { day: string; today: string; time: string; nowMin: number; status?: 'taken' | 'skipped' }): DoseState {
  if (args.status) return args.status;
  if (args.day < args.today) return 'late';
  if (args.day > args.today) return 'upcoming';
  const [h, m] = args.time.split(':').map(Number);
  const slot = h * 60 + m;
  if (args.nowMin < slot) return 'upcoming';
  return args.nowMin - slot > 60 ? 'late' : 'due';
}

export interface DayAdherence {
  day: string;
  scheduled: number;
  taken: number;
  skipped: number;
}

/**
 * Maior sequência de dias com TODAS as doses tomadas. Dias sem nenhuma dose prevista não quebram a sequência;
 * hoje só entra se já estiver completo (um dia ainda em andamento não pode "quebrar" nada).
 */
export function perfectStreak(days: DayAdherence[], today: string): { best: number; current: number } {
  let best = 0;
  let run = 0;
  for (const d of [...days].sort((a, b) => a.day.localeCompare(b.day))) {
    if (d.scheduled === 0) continue;
    const perfect = d.taken === d.scheduled;
    if (d.day === today && !perfect) continue;
    run = perfect ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { best, current: run };
}

/** Série de adesão de um intervalo a partir das doses previstas e dos registros. */
export function adherenceSeries(meds: (MedSchedule & { id: number })[], logs: { medId: number; day: string; status: 'taken' | 'skipped' }[], from: string, to: string): DayAdherence[] {
  const count = new Map<string, { taken: number; skipped: number }>();
  for (const l of logs) {
    const c = count.get(`${l.medId}|${l.day}`) ?? { taken: 0, skipped: 0 };
    c[l.status] += 1;
    count.set(`${l.medId}|${l.day}`, c);
  }
  return eachDay(from, to).map((day) => {
    let scheduled = 0;
    let taken = 0;
    let skipped = 0;
    for (const m of meds) {
      const n = slotsOn(m, day).length;
      if (!n) continue;
      scheduled += n;
      const c = count.get(`${m.id}|${day}`);
      taken += Math.min(c?.taken ?? 0, n);
      skipped += Math.min(c?.skipped ?? 0, n - Math.min(c?.taken ?? 0, n));
    }
    return { day, scheduled, taken, skipped };
  });
}

/** Dias restantes do estoque, dado o consumo diário médio da agenda (null se não dá para estimar). */
export function stockDays(stock: number | null, m: MedSchedule, from: string): number | null {
  if (stock === null) return null;
  let left = stock;
  let day = from;
  for (let i = 0; i < 400; i++) {
    const need = slotsOn(m, day).length;
    if (left < need) return i;
    left -= need;
    day = addDays(day, 1);
    if (m.endDay !== null && day > m.endDay) return null; // o estoque dura até o fim do tratamento
  }
  return 400;
}

/** Limites do tempo de tela. */
export const SCREEN_GOAL_RANGE = { min: 30, max: 720 };
export const MAX_SCREEN_MINUTES = 1440;
