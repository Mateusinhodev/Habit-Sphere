import { q } from '../db';
import { addDays, eachDay, localDate, monthRange, startOfWeek, weekday } from '../domain/dates';
import { describeNight, goalMinutes, minutesOfDay, Night, summarize, toMin } from '../domain/sleep';
import type { AuthUser } from '../middleware/auth';
import { loadUserStats, UserStats } from './stats';

/** XP de cada tipo de missão (o mesmo que a tela de Missões usa). */
export const KIND_XP = { main: 100, side: 30 } as const;
/** Começar até 30 min depois do horário marcado ainda conta como "no horário". */
export const ON_TIME_MIN = 30;

export interface RangeSummary {
  days: number;
  habits: { scheduled: number; completed: number; rate: number | null; seconds: number };
  hobbiesSeconds: number;
  slots: { planned: number; done: number; onTime: number; avgDelayMinutes: number | null };
  sleep: { nights: number; avgMinutes: number | null; metGoal: number; debtMinutes: number; avgBedDelta: number | null; avgWakeDelta: number | null; goalMinutes: number };
  water: { days: number; loggedDays: number; daysMet: number; avgMl: number; totalMl: number; goalMl: number };
  todos: { done: number; onTime: number; late: number; overdueOpen: number; byList: { kind: string; done: number }[] };
  missions: { done: number; main: number; side: number; xp: number };
}

export interface DayPoint {
  day: string;
  future: boolean;
  scheduled: number;
  completed: number;
  seconds: number;
  waterMl: number;
  sleepMinutes: number | null;
  todosDone: number;
  missionsDone: number;
}

export interface Overview {
  today: string;
  from: string;
  to: string;
  previous: { from: string; to: string } | null;
  summary: RangeSummary;
  previousSummary: RangeSummary | null;
  days: DayPoint[];
  doneMissions: { id: number; title: string; kind: 'main' | 'side'; areaId: number; day: string }[];
  slotsByHabit: { id: number; name: string; icon: string; color: string; planned: number; done: number; onTime: number; avgDelayMinutes: number | null }[];
  year: { total: number; done: number; byKind: Record<'main' | 'side', { total: number; done: number }> };
}

/** Período anterior de mesmo tamanho (só os dias já transcorridos, para comparar o justo com o justo). */
export function previousRange(from: string, to: string, today: string): { from: string; to: string } | null {
  const upTo = to < today ? to : today;
  if (upTo < from) return null;
  const elapsed = eachDay(from, upTo).length;
  return { from: addDays(from, -elapsed), to: addDays(from, -1) };
}

interface Raw {
  stats: UserStats;
  sessions: { habit_id: number; started_at: Date; day: string }[];
  sleep: { id: number; day: string; slept_at: Date; woke_at: Date }[];
  water: { day: string; ml: number }[];
  todos: { list_kind: string; due_day: string | null; done_day: string | null; done: number }[];
  goals: { id: number; title: string; kind: 'main' | 'side'; area_id: number; done_at: Date | null }[];
  settings: { bed: string; wake: string; waterGoal: number };
  firstWaterDay: string | null;
}

/** Carrega tudo que os relatórios precisam entre `from` e `to` (inclusive). */
async function loadRaw(user: AuthUser, from: string, to: string, known?: UserStats): Promise<Raw> {
  const [stats, sessions, sleep, water, todos, goals, settings, firstWater] = await Promise.all([
    known ?? loadUserStats(user),
    q<Raw['sessions'][number]>(
      'SELECT habit_id, started_at, day FROM habit_sessions WHERE user_id=? AND habit_id IS NOT NULL AND day BETWEEN ? AND ? AND (ended_at IS NULL OR seconds >= 60) ORDER BY started_at',
      [user.id, from, to],
    ),
    q<Raw['sleep'][number]>('SELECT id, day, slept_at, woke_at FROM sleep_logs WHERE user_id=? AND day BETWEEN ? AND ? ORDER BY day', [user.id, from, to]),
    q<Raw['water'][number]>('SELECT day, SUM(ml) AS ml FROM water_logs WHERE user_id=? AND day BETWEEN ? AND ? GROUP BY day', [user.id, from, to]),
    q<Raw['todos'][number]>(
      `SELECT l.kind AS list_kind, i.due_day, i.done_day, (i.done_at IS NOT NULL) AS done
         FROM todo_items i JOIN todo_lists l ON l.id = i.list_id
        WHERE i.user_id=? AND ((i.done_day BETWEEN ? AND ?) OR (i.done_at IS NULL AND i.due_day BETWEEN ? AND ?))`,
      [user.id, from, to, from, to],
    ),
    q<Raw['goals'][number]>('SELECT id, title, kind, area_id, done_at FROM goals WHERE user_id=?', [user.id]),
    q<{ bed_time: string; wake_time: string; water_goal_ml: number }>('SELECT bed_time, wake_time, water_goal_ml FROM user_settings WHERE user_id=?', [user.id]),
    q<{ d: string | null }>('SELECT MIN(day) AS d FROM water_logs WHERE user_id=?', [user.id]),
  ]);
  const st = settings[0];
  return { stats, sessions, sleep, water, todos, goals, settings: { bed: st?.bed_time ?? '23:00', wake: st?.wake_time ?? '07:00', waterGoal: st?.water_goal_ml ?? 2000 }, firstWaterDay: firstWater[0]?.d ? String(firstWater[0].d).slice(0, 10) : null };
}

const round = (n: number) => Math.round(n);

function build(user: AuthUser, raw: Raw, from: string, to: string) {
  const { stats } = raw;
  const today = stats.today;
  const upTo = to < today ? to : today;
  const dayList = eachDay(from, to);
  const past = from <= upTo ? eachDay(from, upTo) : [];
  const inRange = (d: string) => d >= from && d <= to;

  const points = new Map<string, DayPoint>(dayList.map((day) => [day, { day, future: day > today, scheduled: 0, completed: 0, seconds: 0, waterMl: 0, sleepMinutes: null, todosDone: 0, missionsDone: 0 }]));

  // ----- hábitos (agendados x concluídos) e tempo
  let scheduled = 0;
  let completed = 0;
  let habitSeconds = 0;
  for (const hs of stats.habits) {
    const rows = new Map((stats.daysByHabit.get(hs.habit.id) ?? []).filter((r) => inRange(r.day)).map((r) => [r.day, r]));
    for (const r of rows.values()) {
      habitSeconds += r.seconds;
      points.get(r.day)!.seconds += r.seconds;
    }
    for (const day of past) {
      if (day < hs.habit.createdDay || !hs.habit.weekdays.includes(weekday(day))) continue;
      scheduled += 1;
      const p = points.get(day)!;
      p.scheduled += 1;
      if (rows.get(day)?.completed) {
        completed += 1;
        p.completed += 1;
      }
    }
  }
  let hobbiesSeconds = 0;
  for (const rows of stats.activityDays.values()) {
    for (const r of rows) {
      if (!inRange(r.day)) continue;
      hobbiesSeconds += r.seconds;
      points.get(r.day)!.seconds += r.seconds;
    }
  }

  // ----- pontualidade dos horários (usa os horários atuais de cada hábito)
  const nowMin = minutesOfDay(new Date(), user.tz);
  const byHD = new Map<string, Date[]>();
  for (const s of raw.sessions) byHD.set(`${s.habit_id}|${s.day}`, [...(byHD.get(`${s.habit_id}|${s.day}`) ?? []), s.started_at]);
  const slotsAll = { planned: 0, done: 0, onTime: 0, delaySum: 0 };
  const slotsByHabit: Overview['slotsByHabit'] = [];
  for (const hs of stats.habits) {
    const h = hs.habit;
    if (!h.times.length) continue;
    const acc = { planned: 0, done: 0, onTime: 0, delaySum: 0 };
    for (const day of past) {
      if (day < h.createdDay || !h.weekdays.includes(weekday(day))) continue;
      const starts = byHD.get(`${h.id}|${day}`) ?? [];
      h.times.forEach((t, i) => {
        const slot = toMin(t);
        if (day === today && slot > nowMin) return; // ainda não chegou a hora
        acc.planned += 1;
        const st = starts[i];
        if (!st) return;
        acc.done += 1;
        const delay = minutesOfDay(st, user.tz) - slot;
        acc.delaySum += delay;
        if (delay <= ON_TIME_MIN) acc.onTime += 1;
      });
    }
    if (acc.planned) slotsByHabit.push({ id: h.id, name: h.name, icon: h.icon, color: h.color, planned: acc.planned, done: acc.done, onTime: acc.onTime, avgDelayMinutes: acc.done ? round(acc.delaySum / acc.done) : null });
    for (const k of Object.keys(slotsAll) as (keyof typeof slotsAll)[]) slotsAll[k] += acc[k];
  }

  // ----- sono
  const goal = { bedTime: raw.settings.bed, wakeTime: raw.settings.wake, minutes: goalMinutes(raw.settings.bed, raw.settings.wake) };
  const nights: Night[] = raw.sleep.map((r) => describeNight({ id: r.id, day: r.day, sleptAt: r.slept_at, wokeAt: r.woke_at }, goal, user.tz));
  const sl = summarize(nights, goal);
  for (const n of nights) points.get(n.day)!.sleepMinutes = n.minutes;

  // ----- água
  const waterBy = new Map(raw.water.map((w) => [w.day, Number(w.ml)]));
  let totalMl = 0;
  let daysMet = 0;
  // só conta a partir do primeiro registro de água, para a média não ser diluída por dias de antes de usar o recurso
  const waterDays = past.filter((d) => raw.firstWaterDay !== null && d >= raw.firstWaterDay);
  for (const day of waterDays) {
    const ml = waterBy.get(day) ?? 0;
    totalMl += ml;
    if (ml >= raw.settings.waterGoal) daysMet += 1;
    points.get(day)!.waterMl = ml;
  }

  // ----- afazeres
  const doneItems = raw.todos.filter((t) => t.done && t.done_day && inRange(t.done_day));
  const late = doneItems.filter((t) => t.due_day && t.done_day! > t.due_day).length;
  for (const t of doneItems) points.get(t.done_day!)!.todosDone += 1;
  const overdueOpen = raw.todos.filter((t) => !t.done && t.due_day && t.due_day < today && inRange(t.due_day)).length;
  const lists = new Map<string, number>();
  for (const t of doneItems) lists.set(t.list_kind, (lists.get(t.list_kind) ?? 0) + 1);

  // ----- missões cumpridas no período
  const doneMissions = raw.goals
    .filter((g) => g.done_at)
    .map((g) => ({ id: g.id, title: g.title, kind: g.kind, areaId: g.area_id, day: localDate(g.done_at!, user.tz) }))
    .filter((g) => inRange(g.day))
    .sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id);
  for (const g of doneMissions) points.get(g.day)!.missionsDone += 1;
  const mMain = doneMissions.filter((g) => g.kind === 'main').length;

  const summary: RangeSummary = {
    days: past.length,
    habits: { scheduled, completed, rate: scheduled ? completed / scheduled : null, seconds: habitSeconds },
    hobbiesSeconds,
    slots: { planned: slotsAll.planned, done: slotsAll.done, onTime: slotsAll.onTime, avgDelayMinutes: slotsAll.done ? round(slotsAll.delaySum / slotsAll.done) : null },
    sleep: { nights: sl.nights, avgMinutes: sl.avgMinutes, metGoal: sl.metGoal, debtMinutes: sl.debtMinutes, avgBedDelta: sl.avgBedDelta, avgWakeDelta: sl.avgWakeDelta, goalMinutes: goal.minutes },
    water: { days: waterDays.length, loggedDays: [...waterBy.keys()].filter((d) => d <= upTo).length, daysMet, avgMl: waterDays.length ? round(totalMl / waterDays.length) : 0, totalMl, goalMl: raw.settings.waterGoal },
    todos: { done: doneItems.length, onTime: doneItems.length - late, late, overdueOpen, byList: [...lists].map(([kind, done]) => ({ kind, done })) },
    missions: { done: doneMissions.length, main: mMain, side: doneMissions.length - mMain, xp: mMain * KIND_XP.main + (doneMissions.length - mMain) * KIND_XP.side },
  };
  const year = {
    total: raw.goals.length,
    done: raw.goals.filter((g) => g.done_at).length,
    byKind: {
      main: { total: raw.goals.filter((g) => g.kind === 'main').length, done: raw.goals.filter((g) => g.kind === 'main' && g.done_at).length },
      side: { total: raw.goals.filter((g) => g.kind === 'side').length, done: raw.goals.filter((g) => g.kind === 'side' && g.done_at).length },
    },
  };
  return { summary, days: dayList.map((d) => points.get(d)!), doneMissions, slotsByHabit, year };
}

/** Resumo de um intervalo (usado também para o período anterior e para o placar). */
export async function summarizeRange(user: AuthUser, from: string, to: string): Promise<RangeSummary> {
  return build(user, await loadRaw(user, from, to), from, to).summary;
}

export async function getOverview(user: AuthUser, from: string, to: string): Promise<Overview> {
  const raw = await loadRaw(user, from, to);
  const cur = build(user, raw, from, to);
  const today = raw.stats.today;
  const prev = previousRange(from, to, today);
  const previousSummary = prev ? build(user, await loadRaw(user, prev.from, prev.to, raw.stats), prev.from, prev.to).summary : null;
  return { today, from, to, previous: prev, summary: cur.summary, previousSummary, days: cur.days, doneMissions: cur.doneMissions.slice(0, 30), slotsByHabit: cur.slotsByHabit, year: cur.year };
}

/** Placar de hoje, da semana e do mês, sempre a partir de hoje. */
export async function getScorecard(user: AuthUser) {
  const stats = await loadUserStats(user);
  const today = stats.today;
  const ranges = { day: { from: today, to: today }, week: { from: startOfWeek(today), to: today }, month: { from: monthRange(today).from, to: today } };
  const out: Record<string, { from: string; to: string; summary: RangeSummary }> = {};
  for (const [k, r] of Object.entries(ranges)) {
    const raw = await loadRaw(user, r.from, r.to, stats);
    out[k] = { ...r, summary: build(user, raw, r.from, r.to).summary };
  }
  return { today, ranges: out };
}
