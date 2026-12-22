import type { DashboardHabit } from '../api/types';

export interface HabitAlert {
  habit: DashboardHabit;
  /** número da vez (1 = primeira do dia) */
  slot: number;
  /** horário previsto ('HH:MM') */
  time: string;
}

/** Hora atual 'HH:MM' no fuso informado. */
export function nowHHMM(tz: string, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
  } catch {
    return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
  }
}

/**
 * Hábitos com lembrete pendente agora: o próximo horário previsto do dia (o de número `timesDone + 1`)
 * já chegou, a meta diária ainda não foi cumprida e o cronômetro não está rodando.
 * Só um lembrete por hábito, o do primeiro horário ainda não cumprido.
 */
export function dueHabitSlots(habits: DashboardHabit[], now: string): HabitAlert[] {
  const out: HabitAlert[] = [];
  for (const habit of habits) {
    if (!habit.scheduledToday || habit.status === 'done' || habit.running || !habit.times.length) continue;
    const time = habit.times[habit.timesDone];
    if (time !== undefined && time <= now) out.push({ habit, slot: habit.timesDone + 1, time });
  }
  return out.sort((a, b) => a.time.localeCompare(b.time));
}

/** Próximo horário de hoje ainda não cumprido (para exibir no painel), ou null. */
export function nextSlot(habit: DashboardHabit): string | null {
  if (!habit.scheduledToday || habit.status === 'done') return null;
  return habit.times[habit.timesDone] ?? null;
}
