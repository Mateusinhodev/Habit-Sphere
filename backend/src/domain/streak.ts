import { addDays, weekday } from './dates';

export interface Streaks {
  current: number;
  best: number;
}

/**
 * Sequência de dias concluídos.
 * - Dia concluído soma +1 (mesmo fora dos dias agendados).
 * - Dia agendado perdido zera a sequência. Hoje só conta como perdido depois que passa (ainda dá tempo).
 * - Dia não agendado (folga) não quebra a sequência.
 */
export function computeStreaks(
  completed: Set<string>,
  weekdays: number[],
  startDay: string,
  today: string,
): Streaks {
  if (startDay > today) return { current: 0, best: 0 };
  const scheduled = new Set(weekdays);
  let run = 0;
  let best = 0;
  for (let d = startDay; d <= today; d = addDays(d, 1)) {
    if (completed.has(d)) {
      run += 1;
      if (run > best) best = run;
    } else if (scheduled.has(weekday(d)) && d !== today) {
      run = 0;
    }
  }
  return { current: run, best };
}

export interface HabitDays {
  createdDay: string;
  weekdays: number[];
  completed: Set<string>;
}

/**
 * Sequência geral ("dias ativos seguidos"): o dia só conta quando TODOS os hábitos
 * agendados naquele dia foram concluídos. Atividades avulsas não entram.
 * - Dia sem nenhum hábito agendado (ou antes de existirem hábitos) é neutro: não soma nem quebra.
 * - Dia com algum hábito pendente zera a sequência; hoje só quebra depois de acabar.
 */
export function computeOverallStreak(habits: HabitDays[], today: string): Streaks {
  if (!habits.length) return { current: 0, best: 0 };
  const first = habits.reduce((m, h) => (h.createdDay < m ? h.createdDay : m), habits[0].createdDay);
  let run = 0;
  let best = 0;
  for (let d = first; d <= today; d = addDays(d, 1)) {
    const wd = weekday(d);
    const due = habits.filter((h) => h.createdDay <= d && h.weekdays.includes(wd));
    if (!due.length) continue;
    if (due.every((h) => h.completed.has(d))) {
      run += 1;
      if (run > best) best = run;
    } else if (d !== today) {
      run = 0;
    }
  }
  return { current: run, best };
}
