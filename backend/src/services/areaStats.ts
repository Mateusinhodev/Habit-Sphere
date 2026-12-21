import { daysBetween, addDays, eachDay, weekday } from '../domain/dates';
import { growth } from '../domain/growth';
import { computeStreaks } from '../domain/streak';
import type { Activity, ActivityDay, Area, DayRow, Habit } from './stats';

/** Um dia só conta como "ativo" na área com pelo menos 10 min dedicados (ou um hábito concluído). */
export const ACTIVE_MIN_SECONDS = 600;

export interface AreaStats {
  area: Area;
  habits: Habit[];
  activities: Activity[];
  totalSeconds: number;
  activeDays: number;
  streak: number;
  bestStreak: number;
  todaySeconds: number;
  lastActiveDay: string | null;
  /** dias inteiros sem atividade entre a última vez e hoje */
  idleDays: number;
  frequency: number;
  score: number;
  size: number;
  trend: 'growing' | 'steady' | 'shrinking';
  /** anel de "hoje": média das metas dos hábitos de hoje; sem hábitos agendados, 10 min = completo */
  todayProgress: number;
}

export interface AreaInput {
  area: Area;
  habits: Habit[];
  activities: Activity[];
  /** dias de TODOS os hábitos da área, inclusive arquivados (o histórico continua valendo) */
  habitDays: DayRow[];
  activityDays: ActivityDay[];
  today: string;
}

export function buildAreaStats(i: AreaInput): AreaStats {
  const byDay = new Map<string, { seconds: number; timer: number; completed: boolean }>();
  const bump = (day: string, seconds: number, timer: number, completed: boolean) => {
    const cur = byDay.get(day) ?? { seconds: 0, timer: 0, completed: false };
    cur.seconds += seconds;
    cur.timer += timer;
    cur.completed = cur.completed || completed;
    byDay.set(day, cur);
  };
  for (const r of i.habitDays) bump(r.day, r.seconds, r.timerSeconds, r.completed);
  for (const r of i.activityDays) bump(r.day, r.seconds, r.timerSeconds, false);

  const active = new Set<string>();
  let total = 0;
  let timer = 0;
  for (const [day, v] of byDay) {
    total += v.seconds;
    timer += v.timer;
    if (v.completed || v.seconds >= ACTIVE_MIN_SECONDS) active.add(day);
  }
  const sorted = [...active].sort();
  const first = sorted[0];
  const last = sorted.length ? sorted[sorted.length - 1] : null;
  const streaks = first ? computeStreaks(active, [0, 1, 2, 3, 4, 5, 6], first, i.today) : { current: 0, best: 0 };

  let activeIn28 = 0;
  for (const d of eachDay(addDays(i.today, -27), i.today)) if (active.has(d)) activeIn28 += 1;
  const frequency = activeIn28 / 28;
  const idleDays = last ? Math.max(0, daysBetween(last, i.today) - 1) : 0;

  const g = growth({
    daysCompleted: active.size,
    streak: streaks.current,
    totalSeconds: total,
    frequency,
    timerShare: total ? timer / total : 0,
    missedDays: idleDays,
  });

  const todaySeconds = byDay.get(i.today)?.seconds ?? 0;
  const scheduledToday = i.habits.filter((h) => h.weekdays.includes(weekday(i.today)));
  let todayProgress: number;
  if (scheduledToday.length) {
    const sum = scheduledToday.reduce((s, h) => {
      const secs = i.habitDays.find((r) => r.habitId === h.id && r.day === i.today)?.seconds ?? 0;
      return s + Math.min(1, secs / (h.minMinutes * 60));
    }, 0);
    todayProgress = sum / scheduledToday.length;
  } else {
    todayProgress = Math.min(1, todaySeconds / ACTIVE_MIN_SECONDS);
  }

  const recent = last !== null && daysBetween(last, i.today) <= 1;
  const trend: AreaStats['trend'] = g.decay < 1 ? 'shrinking' : recent && frequency >= 0.2 ? 'growing' : 'steady';

  return {
    area: i.area,
    habits: i.habits,
    activities: i.activities,
    totalSeconds: total,
    activeDays: active.size,
    streak: streaks.current,
    bestStreak: streaks.best,
    todaySeconds,
    lastActiveDay: last,
    idleDays,
    frequency,
    score: g.score,
    size: g.size,
    trend,
    todayProgress,
  };
}
