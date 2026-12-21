import { addDays, weekday } from './dates';

export interface Streaks {
  current: number;
  best: number;
}

/**
 * Sequência de dias concluídos.
 * - Dia concluído soma +1 (mesmo fora dos dias agendados).
 * - Dia agendado e não concluído zera a sequência, exceto o dia de hoje (ainda dá tempo).
 * - Dia não agendado não quebra a sequência.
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
