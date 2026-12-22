/** Regras de sono (funções puras). Horários de meta são 'HH:MM' no fuso do usuário. */

export const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export const toMin = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Minutos desde 00:00 de um instante, no fuso informado. */
export function minutesOfDay(d: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
  return toMin(parts);
}

/** Diferença assinada entre dois horários do dia, pelo caminho mais curto (-720..720]. Positivo = `actual` é mais tarde que `goal`. */
export function wrapDiff(actual: number, goal: number): number {
  let d = (actual - goal) % 1440;
  if (d > 720) d -= 1440;
  if (d <= -720) d += 1440;
  return d;
}

/** Duração planejada do sono: de dormir até acordar, atravessando a meia-noite. */
export function goalMinutes(bedTime: string, wakeTime: string): number {
  return (toMin(wakeTime) - toMin(bedTime) + 1440) % 1440;
}

export interface SleepGoal {
  wakeTime: string;
  bedTime: string;
}

export interface Night {
  id: number;
  day: string;
  sleptAt: string;
  wokeAt: string;
  minutes: number;
  /** minutos de diferença para o horário de dormir da meta (positivo = dormiu mais tarde) */
  bedDelta: number;
  /** minutos de diferença para o horário de acordar da meta (positivo = acordou mais tarde) */
  wakeDelta: number;
  metGoal: boolean;
}

/** Tolerância para considerar a meta de duração cumprida. */
export const GOAL_TOLERANCE_MIN = 15;

export function describeNight(log: { id: number; day: string; sleptAt: Date; wokeAt: Date }, goal: SleepGoal, tz: string): Night {
  const minutes = Math.round((log.wokeAt.getTime() - log.sleptAt.getTime()) / 60_000);
  return {
    id: log.id,
    day: log.day,
    sleptAt: log.sleptAt.toISOString(),
    wokeAt: log.wokeAt.toISOString(),
    minutes,
    bedDelta: wrapDiff(minutesOfDay(log.sleptAt, tz), toMin(goal.bedTime)),
    wakeDelta: wrapDiff(minutesOfDay(log.wokeAt, tz), toMin(goal.wakeTime)),
    metGoal: minutes >= goalMinutes(goal.bedTime, goal.wakeTime) - GOAL_TOLERANCE_MIN,
  };
}

export interface SleepSummary {
  nights: number;
  avgMinutes: number | null;
  avgBedDelta: number | null;
  avgWakeDelta: number | null;
  metGoal: number;
  /** soma do que faltou para a meta de duração nas noites registradas (nunca negativa) */
  debtMinutes: number;
}

/** Resumo das noites informadas (use as mais recentes, normalmente 7). */
export function summarize(nights: Night[], goal: SleepGoal): SleepSummary {
  if (!nights.length) return { nights: 0, avgMinutes: null, avgBedDelta: null, avgWakeDelta: null, metGoal: 0, debtMinutes: 0 };
  const avg = (f: (n: Night) => number) => Math.round(nights.reduce((s, n) => s + f(n), 0) / nights.length);
  const target = goalMinutes(goal.bedTime, goal.wakeTime);
  return {
    nights: nights.length,
    avgMinutes: avg((n) => n.minutes),
    avgBedDelta: avg((n) => n.bedDelta),
    avgWakeDelta: avg((n) => n.wakeDelta),
    metGoal: nights.filter((n) => n.metGoal).length,
    debtMinutes: nights.reduce((s, n) => s + Math.max(0, target - n.minutes), 0),
  };
}
