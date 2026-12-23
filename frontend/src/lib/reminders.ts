import type { DoseItem, Todos, WaterData } from '../api/types';
import { dueHabitSlots, type HabitAlert } from './habitAlerts';
import { perTimeMinutes } from './format';
import { alertText, collectAlerts, type Alert } from './todos';
import type { DashboardHabit } from '../api/types';
import type { Notice } from './browserNotify';

/** O que o usuário quer receber como aviso do navegador (guardado neste aparelho). */
export interface NotifyPrefs {
  habits: boolean;
  meds: boolean;
  water: boolean;
  tasks: boolean;
  /** intervalo entre lembretes de água, em minutos */
  waterEvery: number;
}

export const DEFAULT_PREFS: NotifyPrefs = { habits: true, meds: true, water: true, tasks: true, waterEvery: 120 };
const KEY = 'hs-notify-prefs';

export function loadPrefs(): NotifyPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    const every = [60, 90, 120, 180].includes(raw.waterEvery) ? raw.waterEvery : DEFAULT_PREFS.waterEvery;
    return { ...DEFAULT_PREFS, ...Object.fromEntries(Object.entries(raw).filter(([k, v]) => k !== 'waterEvery' && typeof v === 'boolean')), waterEvery: every };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(p: NotifyPrefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

/** 'HH:MM' -> minutos desde 00:00 */
export const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Minutos de atraso a partir do horário previsto (0 se ainda não chegou). */
export const minutesLate = (time: string, now: string) => Math.max(0, toMin(now) - toMin(time));

/** Duração curta: 25min, 1h05. */
export const spanText = (min: number) => (min < 60 ? `${min}min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`);

/** Atraso a partir do qual um hábito ou dose deixa de ser "na hora" e passa a ser "atrasado". */
export const LATE_AFTER = 30;
/** Janela do dia em que lembretes de água e de tarefas podem aparecer. */
export const QUIET = { from: '08:00', until: '21:30' };
const awake = (now: string) => now >= QUIET.from && now <= QUIET.until;

export interface WaterReminder {
  /** minutos desde o último copo (ou desde o início da manhã) */
  sinceMin: number;
  totalMl: number;
  goalMl: number;
}

/** Lembrete de água: meta não batida, dentro do horário de vigília e passado o intervalo desde o último registro. */
export function waterReminder(water: WaterData | undefined, now: string, tz: string, every: number): WaterReminder | null {
  if (!water || water.totalMl >= water.goalMl || !awake(now)) return null;
  let last = toMin(QUIET.from);
  for (const e of water.entries) {
    const t = nowHHMM2(new Date(e.at), tz);
    if (toMin(t) > last) last = toMin(t);
  }
  const since = toMin(now) - last;
  return since >= every ? { sinceMin: since, totalMl: water.totalMl, goalMl: water.goalMl } : null;
}

function nowHHMM2(d: Date, tz: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
  } catch {
    return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
  }
}

const mlText = (ml: number) => (ml >= 1000 ? `${(ml / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} L` : `${ml} ml`);

export interface Inputs {
  habits?: DashboardHabit[];
  doses?: DoseItem[];
  todos?: Todos;
  water?: WaterData;
  now: string;
  tz: string;
  prefs: NotifyPrefs;
}

export interface Reminders {
  habits: HabitAlert[];
  doses: DoseItem[];
  tasks: Alert[];
  water: WaterReminder | null;
  notices: Notice[];
}

/**
 * Tudo que merece aviso agora, mais a lista de avisos do navegador.
 * Itens atrasados voltam a avisar de hora em hora (hábitos e remédios) ou de 3 em 3 horas (tarefas atrasadas);
 * cada `key` só dispara uma vez por dia (veja notifyOnce).
 */
export function buildReminders({ habits, doses, todos, water, now, tz, prefs }: Inputs): Reminders {
  const habitList = habits ? dueHabitSlots(habits, now) : [];
  const doseList = (doses ?? []).filter((d) => d.state === 'due' || d.state === 'late');
  const taskList = collectAlerts(todos);
  const w = waterReminder(water, now, tz, prefs.waterEvery);
  const nowMin = toMin(now);
  const notices: Notice[] = [];

  if (prefs.habits)
    for (const h of habitList) {
      const late = minutesLate(h.time, now);
      const isLate = late >= LATE_AFTER;
      const per = `${perTimeMinutes(h.habit.minMinutes, h.habit.times.length)} min${h.habit.times.length > 1 ? ` · vez ${h.slot} de ${h.habit.times.length}` : ''}`;
      notices.push(
        isLate
          ? { key: `h|${h.habit.id}|${h.slot}|late|${Math.floor(late / 60)}`, title: `${h.habit.name} está atrasado`, body: `Previsto às ${h.time}, atrasado há ${spanText(late)} · ${per}` }
          : { key: `h|${h.habit.id}|${h.slot}`, title: h.habit.name, body: `Hora do hábito (${h.time}) · ${per}` },
      );
    }

  if (prefs.meds)
    for (const d of doseList) {
      const late = minutesLate(d.time, now);
      const isLate = d.state === 'late' || late >= LATE_AFTER;
      notices.push(
        isLate
          ? { key: `m|${d.medId}|${d.slot}|late|${Math.floor(late / 60)}`, title: `${d.name}: dose atrasada`, body: `Era às ${d.time}, atrasada há ${spanText(late)}${d.dose ? ` · ${d.dose}` : ''}` }
          : { key: `m|${d.medId}|${d.slot}|due`, title: d.name, body: `Hora do remédio (${d.time})${d.dose ? ` · ${d.dose}` : ''}` },
      );
    }

  if (prefs.water && w)
    notices.push({
      key: `w|${Math.floor(nowMin / prefs.waterEvery)}`,
      title: 'Hora de beber água',
      body: `Faltam ${mlText(Math.max(0, w.goalMl - w.totalMl))} para a meta de hoje (${mlText(w.totalMl)} de ${mlText(w.goalMl)})`,
    });

  if (prefs.tasks && awake(now))
    for (const a of taskList) {
      const where = a.list.kind === 'work' && a.item.tag ? a.item.tag : a.list.name;
      if (a.state === 'late') notices.push({ key: `t|${a.item.id}|late|${Math.floor(nowMin / 180)}`, title: `Atrasada: ${a.item.title}`, body: `${alertText(a)} · ${where}` });
      else if (a.state === 'today') notices.push({ key: `t|${a.item.id}|today|${nowMin >= 18 * 60 ? 'pm' : 'am'}`, title: a.item.title, body: `${alertText(a)}${nowMin >= 18 * 60 ? ' · ainda pendente' : ''} · ${where}` });
      else if (nowMin >= 18 * 60) notices.push({ key: `t|${a.item.id}|tomorrow`, title: a.item.title, body: `${alertText(a)} · ${where}` });
    }

  return { habits: habitList, doses: doseList, tasks: taskList, water: w, notices };
}
