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
