import type { DashboardHabit, Habit } from '../api/types';

/** Rotina do dia, montada com a meta de acordar/dormir e os horários dos hábitos. */

export const toMin = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
export const fromMin = (m: number): string => `${String(Math.floor(((m % 1440) + 1440) % 1440 / 60)).padStart(2, '0')}:${String((((m % 1440) + 1440) % 1440) % 60).padStart(2, '0')}`;

export type SlotStatus = 'done' | 'due' | 'upcoming' | 'planned';

export interface RoutineHabit {
  kind: 'habit';
  habit: Habit;
  /** número da vez (1 = primeira) e total de vezes no dia */
  slot: number;
  of: number;
  time: string;
  /** duração estimada desta vez: meta diária dividida pelas vezes */
  minutes: number;
  /** só para o dia de hoje; nos outros dias é 'planned' */
  status: SlotStatus;
  /** avisos de encaixe na rotina */
  warnings: string[];
  /** posição (minutos) desde a hora de acordar; usada na ordenação */
  key: number;
}

export interface RoutineMark {
  kind: 'wake' | 'bed' | 'now';
  time: string;
  key: number;
}

export type RoutineItem = RoutineHabit | RoutineMark;

export interface Routine {
  items: RoutineItem[];
  /** hábitos do dia sem horário definido */
  unscheduled: Habit[];
  awakeMinutes: number;
  plannedMinutes: number;
  freeMinutes: number;
  sleepMinutes: number;
  conflicts: number;
}

export interface RoutineInput {
  habits: Habit[];
  wakeTime: string;
  bedTime: string;
  /** 0 = domingo ... 6 = sábado */
  weekday: number;
  /** dados de hoje (para marcar feitas/na hora); omita para dias que não são hoje */
  today?: { habits: DashboardHabit[]; now: string };
}

export function buildRoutine({ habits, wakeTime, bedTime, weekday, today }: RoutineInput): Routine {
  const wake = toMin(wakeTime);
  const keyOf = (t: string) => (toMin(t) - wake + 1440) % 1440;
  const bedKey = keyOf(bedTime) || 1440;
  const todayBy = new Map((today?.habits ?? []).map((h) => [h.id, h]));

  const day = habits.filter((h) => h.weekdays.includes(weekday));
  const unscheduled = day.filter((h) => !h.times?.length);

  const slots: RoutineHabit[] = day.flatMap((habit) =>
    (habit.times ?? []).map((time, i, all) => {
      const live = todayBy.get(habit.id);
      let status: SlotStatus = 'planned';
      if (today && live) {
        const firstUndone = live.timesDone; // índice (0-based) da próxima vez pendente
        if (live.status === 'done' || i < firstUndone) status = 'done';
        else if (i === firstUndone && time <= today.now && !live.running) status = 'due';
        else status = 'upcoming';
      }
      return {
        kind: 'habit' as const,
        habit,
        slot: i + 1,
        of: all.length,
        time,
        minutes: Math.max(1, Math.round(habit.minMinutes / all.length)),
        status,
        warnings: [],
        key: keyOf(time),
      };
    }),
  );
  slots.sort((a, b) => a.key - b.key || a.habit.id - b.habit.id);

  // avisos: fora do horário acordado e sobreposição com a vez anterior
  let conflicts = 0;
  slots.forEach((s, i) => {
    if (s.key > bedKey) s.warnings.push(`Cai no horário de sono (${bedTime}–${wakeTime}).`);
    const prev = slots[i - 1];
    if (prev && s.key - prev.key < prev.minutes) {
      s.warnings.push(`Começa antes de ${prev.habit.name} terminar (${prev.time}, ${prev.minutes} min).`);
      conflicts += 1;
    }
  });

  const marks: RoutineMark[] = [
    { kind: 'wake', time: wakeTime, key: 0 },
    { kind: 'bed', time: bedTime, key: bedKey },
  ];
  if (today) {
    const nowKey = keyOf(today.now);
    marks.push({ kind: 'now', time: today.now, key: nowKey });
  }
  const order = { wake: 0, now: 1, habit: 1, bed: 2 } as const;
  const items = [...slots, ...marks].sort((a, b) => a.key - b.key || order[a.kind] - order[b.kind]);

  const planned = slots.filter((s) => s.key <= bedKey).reduce((sum, s) => sum + s.minutes, 0);
  return {
    items,
    unscheduled,
    awakeMinutes: bedKey,
    plannedMinutes: planned,
    freeMinutes: Math.max(0, bedKey - planned),
    sleepMinutes: 1440 - bedKey,
    conflicts,
  };
}
