import type { TodoItem, TodoList, Todos } from '../api/types';
import { shortDate } from './format';

export type Tone = 'late' | 'today' | 'soon' | 'later' | 'none';

export function dueInfo(i: TodoItem): { text: string; tone: Tone } {
  const d = i.daysUntil;
  if (d === null || i.dueDay === null) return { text: 'sem prazo', tone: 'none' };
  if (d < 0) return { text: `atrasada há ${-d} ${-d === 1 ? 'dia' : 'dias'}`, tone: 'late' };
  if (d === 0) return { text: 'vence hoje', tone: 'today' };
  if (d === 1) return { text: 'vence amanhã', tone: 'soon' };
  return { text: `até ${shortDate(i.dueDay)}`, tone: 'later' };
}

export interface Alert {
  item: TodoItem;
  list: TodoList;
  state: 'late' | 'today' | 'tomorrow';
}

/** Avisos de prazo: tarefas pendentes atrasadas, que vencem hoje ou amanhã, em listas abertas. */
export function collectAlerts(todos: Todos | undefined): Alert[] {
  if (!todos) return [];
  const out: Alert[] = [];
  for (const list of todos.lists) {
    if (list.hidden) continue;
    for (const item of list.items) {
      if (item.daysUntil === null || item.daysUntil > 1) continue;
      out.push({ item, list, state: item.daysUntil < 0 ? 'late' : item.daysUntil === 0 ? 'today' : 'tomorrow' });
    }
  }
  const rank = { late: 0, today: 1, tomorrow: 2 } as const;
  return out.sort((a, b) => rank[a.state] - rank[b.state] || (a.item.daysUntil ?? 0) - (b.item.daysUntil ?? 0));
}

export const alertText = (a: Alert) => dueInfo(a.item).text.replace(/^./, (c) => c.toUpperCase());

const STORE = 'hs-deadline-notified';

/** Dispara avisos do navegador uma vez por tarefa/estado/dia. Retorna quantos foram enviados. */
export function notifyDeadlines(date: string, alerts: Alert[]): number {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || !alerts.length) return 0;
  let seen: Record<string, string> = {};
  try {
    seen = JSON.parse(localStorage.getItem(STORE) ?? '{}');
  } catch {
    /* armazenamento indisponível: avisa mesmo assim */
  }
  const keyOf = (a: Alert) => `${a.item.id}|${a.state}`;
  const fresh = alerts.filter((a) => seen[keyOf(a)] !== date);
  if (!fresh.length) return 0;
  const show = (title: string, body: string) => {
    try {
      const n = new Notification(title, { body, tag: 'habit-sphere-deadlines' });
      n.onclick = () => window.focus();
    } catch {
      /* alguns navegadores móveis só permitem via service worker */
    }
  };
  if (fresh.length === 1) show(fresh[0].item.title, `${alertText(fresh[0])} · ${fresh[0].list.name}`);
  else {
    const late = fresh.filter((a) => a.state === 'late').length;
    const today = fresh.filter((a) => a.state === 'today').length;
    const parts = [late && `${late} atrasada${late > 1 ? 's' : ''}`, today && `${today} vence${today > 1 ? 'm' : ''} hoje`].filter(Boolean);
    show(`${fresh.length} tarefas com prazo`, parts.length ? parts.join(' · ') : 'Vencem amanhã');
  }
  for (const a of fresh) seen[keyOf(a)] = date;
  for (const k of Object.keys(seen)) if (seen[k] !== date) delete seen[k]; // limpa dias antigos
  try {
    localStorage.setItem(STORE, JSON.stringify(seen));
  } catch {
    /* ignore */
  }
  return fresh.length;
}
