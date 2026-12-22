import { q } from '../db';
import { addDays, localDate } from '../domain/dates';
import { adherenceSeries, DayAdherence, doseState, MedKind, MedSchedule, perfectStreak, slotsOn, stockDays } from '../domain/meds';
import { minutesOfDay } from '../domain/sleep';
import type { AuthUser } from '../middleware/auth';

export interface MedRow {
  id: number;
  name: string;
  kind: MedKind;
  dose: string | null;
  times: string[] | string;
  weekdays: number[] | string;
  start_day: string;
  end_day: string | null;
  stock: number | null;
  notes: string | null;
  icon: string;
  color: string;
}

const arr = <T>(v: T[] | string): T[] => (typeof v === 'string' ? (JSON.parse(v) as T[]) : v);

export interface Med extends MedSchedule {
  id: number;
  name: string;
  kind: MedKind;
  dose: string | null;
  stock: number | null;
  notes: string | null;
  icon: string;
  color: string;
}

export const toMed = (r: MedRow): Med => ({
  id: r.id, name: r.name, kind: r.kind, dose: r.dose, times: arr<string>(r.times), weekdays: arr<number>(r.weekdays),
  startDay: String(r.start_day).slice(0, 10), endDay: r.end_day ? String(r.end_day).slice(0, 10) : null,
  stock: r.stock, notes: r.notes, icon: r.icon, color: r.color,
});

export async function loadMeds(userId: number): Promise<Med[]> {
  const rows = await q<MedRow>('SELECT id, name, kind, dose, times, weekdays, start_day, end_day, stock, notes, icon, color FROM meds WHERE user_id=? ORDER BY id', [userId]);
  return rows.map(toMed);
}

export const medView = (m: Med, today: string) => ({
  ...m,
  /** em tratamento hoje (começou e não terminou) */
  active: m.startDay <= today && (m.endDay === null || m.endDay >= today),
  ended: m.endDay !== null && m.endDay < today,
  stockDays: stockDays(m.stock, m, today > m.startDay ? today : m.startDay),
});

interface DoseLog { med_id: number; day: string; slot: number; status: 'taken' | 'skipped'; taken_at: Date | null }

/** Lista de doses de um dia, com a situação de cada uma. */
export async function buildDay(user: AuthUser, day: string, now = new Date()) {
  const today = localDate(now, user.tz);
  const nowMin = minutesOfDay(now, user.tz);
  const [meds, logs] = await Promise.all([
    loadMeds(user.id),
    q<DoseLog>('SELECT med_id, day, slot, status, taken_at FROM med_doses WHERE user_id=? AND day=?', [user.id, day]),
  ]);
  const log = new Map(logs.map((l) => [`${l.med_id}|${l.slot}`, l]));
  const doses = meds.flatMap((m) =>
    slotsOn(m, day).map((time, slot) => {
      const l = log.get(`${m.id}|${slot}`);
      return {
        medId: m.id, name: m.name, kind: m.kind, dose: m.dose, icon: m.icon, color: m.color, notes: m.notes,
        slot, time, total: m.times.length,
        state: doseState({ day, today, time, nowMin, status: l?.status }),
        takenAt: l?.taken_at ? new Date(l.taken_at).toISOString() : null,
      };
    }),
  ).sort((a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name));
  const summary = {
    scheduled: doses.length,
    taken: doses.filter((d) => d.state === 'taken').length,
    skipped: doses.filter((d) => d.state === 'skipped').length,
    pending: doses.filter((d) => ['upcoming', 'due', 'late'].includes(d.state)).length,
    late: doses.filter((d) => d.state === 'late').length,
  };
  const next = doses.find((d) => d.state === 'due' || d.state === 'late') ?? doses.find((d) => d.state === 'upcoming') ?? null;
  return { date: day, today, doses, summary, next };
}

/** Adesão por dia e por medicamento num intervalo (só dias até hoje). */
export async function adherence(user: AuthUser, from: string, to: string) {
  const today = localDate(new Date(), user.tz);
  const end = to < today ? to : today;
  const [meds, logs] = await Promise.all([
    loadMeds(user.id),
    q<{ med_id: number; day: string; status: 'taken' | 'skipped' }>('SELECT med_id, day, status FROM med_doses WHERE user_id=? AND day BETWEEN ? AND ?', [user.id, from, end]),
  ]);
  const dl = logs.map((l) => ({ medId: l.med_id, day: l.day, status: l.status }));
  const days: DayAdherence[] = from > end ? [] : adherenceSeries(meds, dl, from, end);
  const perMed = meds
    .map((m) => {
      const s = from > end ? [] : adherenceSeries([m], dl.filter((l) => l.medId === m.id), from, end);
      const scheduled = s.reduce((t, d) => t + d.scheduled, 0);
      const taken = s.reduce((t, d) => t + d.taken, 0);
      return { medId: m.id, name: m.name, icon: m.icon, color: m.color, scheduled, taken, rate: scheduled ? taken / scheduled : null };
    })
    .filter((m) => m.scheduled > 0);
  const scheduled = days.reduce((t, d) => t + d.scheduled, 0);
  const taken = days.reduce((t, d) => t + d.taken, 0);
  return { from, to: end, today, days, perMed, summary: { scheduled, taken, rate: scheduled ? taken / scheduled : null } };
}

/** Estatísticas de medicamentos para conquistas: total de doses tomadas e maior sequência de dias completos. */
export async function medStats(user: AuthUser) {
  const today = localDate(new Date(), user.tz);
  const meds = await loadMeds(user.id);
  if (!meds.length) return { dosesTaken: 0, medPerfectBest: 0 };
  const logs = await q<{ med_id: number; day: string; status: 'taken' | 'skipped' }>('SELECT med_id, day, status FROM med_doses WHERE user_id=?', [user.id]);
  const start = meds.reduce((m, x) => (x.startDay < m ? x.startDay : m), today);
  const from = start < addDays(today, -400) ? addDays(today, -400) : start;
  const days = adherenceSeries(meds, logs.map((l) => ({ medId: l.med_id, day: l.day, status: l.status })), from, today);
  return { dosesTaken: logs.filter((l) => l.status === 'taken').length, medPerfectBest: perfectStreak(days, today).best };
}
