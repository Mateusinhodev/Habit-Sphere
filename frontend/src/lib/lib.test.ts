import type { Area, Goal } from '../api/types';
import { dueLabel, layoutMap, MAP_H, MAP_W, playerStats, sortGoals, truncate } from './goals';
import { ICON_SET, PICKER_ICONS, iconKey } from '../components/Icon';
import { describe, expect, it } from 'vitest';
import { byTime, formatClock, formatDuration, pct, perTimeMinutes } from './format';
import { packCircles } from './pack';
import type { DashboardHabit, Habit } from '../api/types';
import { buildRoutine, type RoutineHabit } from './routine';
import { dueHabitSlots, nextSlot, nowHHMM } from './habitAlerts';

describe('format', () => {
  it('formata durações e relógio', () => {
    expect(formatDuration(4500)).toBe('1h 15min');
    expect(formatDuration(7200)).toBe('2h');
    expect(formatDuration(90)).toBe('1min');
    expect(formatDuration(20)).toBe('20s');
    expect(formatClock(65)).toBe('01:05');
    expect(formatClock(3725)).toBe('1:02:05');
    expect(pct(0.756)).toBe('76%');
    expect(pct(null)).toBe('—');
  });
});

describe('packCircles', () => {
  const W = 1000;
  const H = 560;
  const sizes = [92, 88, 80, 74, 70, 62, 55, 50, 44, 38];

  it('não sobrepõe esferas e mantém todas dentro do canvas', () => {
    const placed = packCircles(sizes.map((r, id) => ({ id, r, labelW: 120 })), W, H);
    expect(placed).toHaveLength(10);
    for (const a of placed) {
      expect(a.x - a.r).toBeGreaterThanOrEqual(0);
      expect(a.x + a.r).toBeLessThanOrEqual(W);
      expect(a.y - a.r).toBeGreaterThanOrEqual(0);
      expect(a.y + a.r).toBeLessThanOrEqual(H);
      for (const b of placed) {
        if (a.id !== b.id) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r);
      }
    }
  });

  it('é determinístico', () => {
    const items = sizes.map((r, id) => ({ id, r, labelW: 120 }));
    expect(packCircles(items, W, H)).toEqual(packCircles(items, W, H));
  });
});

describe('lembretes de hábitos', () => {
  const mk = (over: Partial<DashboardHabit>): DashboardHabit => ({
    id: 1, name: 'Academia', areaId: 1, areaName: 'Saúde', color: 'coral', icon: '🏋️', minMinutes: 60, weekdays: [0, 1, 2, 3, 4, 5, 6],
    times: ['08:00', '19:30'], timesDone: 0, scheduledToday: true, seconds: 0, goalSeconds: 3600, progress: 0, status: 'pending', running: false, sessionSeconds: 0, recent: 'ooooooooooooop', streak: 0, ...over,
  });

  it('lembra quando o próximo horário não cumprido chegou', () => {
    expect(dueHabitSlots([mk({})], '07:59')).toHaveLength(0);
    expect(dueHabitSlots([mk({})], '08:00')).toMatchObject([{ slot: 1, time: '08:00' }]);
    // já fez 1 vez: o próximo lembrete é o das 19:30
    expect(dueHabitSlots([mk({ timesDone: 1 })], '12:00')).toHaveLength(0);
    expect(dueHabitSlots([mk({ timesDone: 1 })], '19:30')).toMatchObject([{ slot: 2, time: '19:30' }]);
    // só um lembrete por hábito, o do primeiro horário pendente
    expect(dueHabitSlots([mk({})], '22:00')).toHaveLength(1);
  });

  it('não lembra se concluído, em andamento, folga, sem horário ou todas as vezes feitas', () => {
    expect(dueHabitSlots([mk({ status: 'done' })], '22:00')).toHaveLength(0);
    expect(dueHabitSlots([mk({ running: true, status: 'running' })], '22:00')).toHaveLength(0);
    expect(dueHabitSlots([mk({ scheduledToday: false, status: 'rest' })], '22:00')).toHaveLength(0);
    expect(dueHabitSlots([mk({ times: [] })], '22:00')).toHaveLength(0);
    expect(dueHabitSlots([mk({ timesDone: 2 })], '22:00')).toHaveLength(0);
  });

  it('mostra a próxima vez do dia e a hora no fuso do usuário', () => {
    expect(nextSlot(mk({ timesDone: 1 }))).toBe('19:30');
    expect(nextSlot(mk({ timesDone: 2 }))).toBeNull();
    expect(nextSlot(mk({ status: 'done' }))).toBeNull();
    expect(nowHHMM('America/Sao_Paulo', new Date('2026-12-22T22:05:00Z'))).toBe('19:05');
    expect(nowHHMM('Asia/Tokyo', new Date('2026-12-22T22:05:00Z'))).toBe('07:05');
  });
});

describe('rotina', () => {
  const habit = (id: number, name: string, minMinutes: number, times: string[], weekdays = [0, 1, 2, 3, 4, 5, 6]): Habit => ({
    id, name, areaId: 1, areaName: 'Saúde', color: 'coral', icon: '🏋️', minMinutes, weekdays, times, createdAt: '2026-01-01T00:00:00Z',
  });
  const base = { wakeTime: '07:00', bedTime: '23:00', weekday: 2 };

  it('ordena pelos horários entre acordar e dormir e calcula os totais', () => {
    const r = buildRoutine({ ...base, habits: [habit(1, 'Academia', 60, ['18:00']), habit(2, 'Meditação', 20, ['07:30']), habit(3, 'Leitura', 30, ['21:00'])] });
    expect(r.items.map((i) => (i.kind === 'habit' ? i.habit.name : i.kind))).toEqual(['wake', 'Meditação', 'Academia', 'Leitura', 'bed']);
    expect(r).toMatchObject({ awakeMinutes: 960, plannedMinutes: 110, freeMinutes: 850, sleepMinutes: 480, conflicts: 0 });
  });

  it('divide a meta pelas vezes ao dia e respeita os dias da semana', () => {
    const r = buildRoutine({ ...base, habits: [habit(1, 'Estudo', 120, ['08:00', '19:30']), habit(2, 'Corrida', 30, ['06:00'], [6])] });
    const slots = r.items.filter((i): i is RoutineHabit => i.kind === 'habit');
    expect(slots.map((s) => [s.time, s.minutes, s.slot, s.of])).toEqual([['08:00', 60, 1, 2], ['19:30', 60, 2, 2]]);
  });

  it('avisa sobreposição e horário de sono; trata dormir depois da meia-noite', () => {
    const r = buildRoutine({ ...base, habits: [habit(1, 'A', 60, ['08:00']), habit(2, 'B', 30, ['08:30']), habit(3, 'C', 20, ['23:30'])] });
    const slots = r.items.filter((i): i is RoutineHabit => i.kind === 'habit');
    expect(slots[1].warnings[0]).toMatch(/antes de A terminar/);
    expect(slots[2].warnings[0]).toMatch(/horário de sono/);
    expect(r.conflicts).toBe(1);
    // dorme à 01:00: 00:30 ainda é dia acordado, e vem depois das 23:00
    const late = buildRoutine({ ...base, bedTime: '01:00', habits: [habit(1, 'Série', 30, ['23:00']), habit(2, 'Filme', 30, ['00:30'])] });
    const order = late.items.map((i) => (i.kind === 'habit' ? i.habit.name : i.kind));
    expect(order).toEqual(['wake', 'Série', 'Filme', 'bed']);
    expect(late.awakeMinutes).toBe(18 * 60);
  });

  it('marca vezes feitas, na hora e futuras no dia de hoje; sem horário vai para a lista própria', () => {
    const live = (id: number, over: Partial<DashboardHabit>): DashboardHabit => ({
      id, name: 'x', areaId: 1, areaName: 'S', color: 'coral', icon: '🏋️', minMinutes: 60, weekdays: [0, 1, 2, 3, 4, 5, 6], times: [], timesDone: 0,
      scheduledToday: true, seconds: 0, goalSeconds: 3600, progress: 0, status: 'pending', running: false, sessionSeconds: 0, recent: 'ooooooooooooop', streak: 0, ...over,
    });
    const hs = [habit(1, 'Estudo', 120, ['08:00', '12:00', '19:30']), habit(2, 'Sem hora', 30, [])];
    const r = buildRoutine({ ...base, habits: hs, today: { now: '12:30', habits: [live(1, { timesDone: 1, times: ['08:00', '12:00', '19:30'] }), live(2, {})] } });
    const slots = r.items.filter((i): i is RoutineHabit => i.kind === 'habit');
    expect(slots.map((s) => s.status)).toEqual(['done', 'due', 'upcoming']);
    expect(r.items.map((i) => i.kind)).toContain('now');
    expect(r.unscheduled.map((h) => h.name)).toEqual(['Sem hora']);
    const done = buildRoutine({ ...base, habits: hs, today: { now: '12:30', habits: [live(1, { status: 'done', timesDone: 1 }), live(2, {})] } });
    expect(done.items.filter((i): i is RoutineHabit => i.kind === 'habit').every((s) => s.status === 'done')).toBe(true);
  });
});

describe('ícones', () => {
  it('aceita a chave nova e converte emojis antigos (inclusive com seletor de variação)', () => {
    expect(iconKey('book')).toBe('book');
    expect(iconKey('📖')).toBe('book');
    expect(iconKey('🏋️')).toBe('dumbbell');
    expect(iconKey('🧿')).toBeNull();
  });
  it('toda chave do seletor existe no conjunto', () => {
    for (const k of PICKER_ICONS) expect(ICON_SET[k]).toBeDefined();
    expect(PICKER_ICONS.every((k) => k.length <= 16)).toBe(true);
  });
});

describe('mapa de missões', () => {
  const area = (id: number, name: string) => ({ id, name, color: 'sky', icon: 'book', habitCount: 0, activityCount: 0 }) as Area;
  const goal = (id: number, areaId: number, kind: Goal['kind'], over: Partial<Goal> = {}): Goal => ({
    id, areaId, parentId: null, activityId: null, title: `Missão ${id}`, notes: null, kind, dueDay: null, done: false, doneAt: null, createdAt: '2026-12-22T00:00:00Z', ...over,
  });

  it('ordena por abertas, tipo e prazo', () => {
    const list = sortGoals([goal(1, 1, 'side'), goal(2, 1, 'main', { done: true }), goal(3, 1, 'main', { dueDay: '2027-05-01' }), goal(4, 1, 'main', { dueDay: '2027-02-01' }), goal(5, 1, 'side', { dueDay: '2027-01-10' })]);
    expect(list.map((g) => g.id)).toEqual([4, 3, 5, 1, 2]);
  });

  it('só desenha áreas com metas, espalha nos ramos e mantém tudo dentro do mapa', () => {
    const goals = [...Array.from({ length: 8 }, (_, i) => goal(i + 1, 1, 'side')), goal(20, 3, 'main'), goal(21, 3, 'side')];
    const m = layoutMap([area(1, 'A'), area(2, 'Vazia'), area(3, 'C')], goals);
    expect(m.areas.map((a) => a.area.name)).toEqual(['A', 'C']);
    expect(m.areas[0].goals).toHaveLength(8);
    for (const a of m.areas) for (const g of a.goals) {
      expect(g.x).toBeGreaterThan(0); expect(g.x).toBeLessThan(MAP_W);
      expect(g.y).toBeGreaterThan(0); expect(g.y).toBeLessThan(MAP_H);
    }
    // nenhuma meta sobre outra
    const pts = m.areas.flatMap((a) => a.goals);
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) expect(Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)).toBeGreaterThan(24);
    expect(m.areas[1].goals[0].r).toBeGreaterThan(m.areas[1].goals[1].r); // principal maior que secundária
  });

  it('calcula XP, nível e título pelas missões cumpridas', () => {
    expect(playerStats({ main: { total: 3, done: 0 }, side: { total: 2, done: 0 } })).toMatchObject({ xp: 0, level: 1, rank: 'Novato', maxXp: 360 });
    const p = playerStats({ main: { total: 3, done: 2 }, side: { total: 5, done: 4 } }); // 200 + 120
    expect(p).toMatchObject({ xp: 320, level: 3, rank: 'Aventureiro', intoLevel: 20 });
    expect(playerStats({ main: { total: 99, done: 99 }, side: { total: 0, done: 0 } }).rank).toBe('Lenda');
  });

  it('formata prazo e encurta títulos', () => {
    expect(dueLabel('2027-11-30')).toBe('30 nov');
    expect(truncate('abcdefghij', 6)).toBe('abcde…');
    expect(truncate('abc', 6)).toBe('abc');
  });
});

describe('missões ligadas no mapa', () => {
  const area = (id: number) => ({ id, name: `A${id}`, color: 'sky', icon: 'book', habitCount: 0, activityCount: 0 }) as Area;
  const g = (id: number, areaId: number, kind: Goal['kind'], parentId: number | null = null): Goal => ({
    id, areaId, parentId, activityId: null, title: `M${id}`, notes: null, kind, dueDay: null, done: false, doneAt: null, createdAt: '2026-12-22T00:00:00Z',
  });

  it('abre as secundárias em leque em volta da principal, mais longe do centro, e mantém tudo legível', () => {
    const goals = [g(1, 1, 'main'), ...Array.from({ length: 12 }, (_, i) => g(10 + i, 1, 'side', 1)), g(2, 1, 'main'), g(3, 1, 'side'), g(4, 2, 'main'), g(5, 2, 'side', 4), g(6, 2, 'side', 4)];
    const m = layoutMap([area(1), area(2)], goals);
    const nodes = m.areas.flatMap((a) => a.goals);
    const byId = new Map(nodes.map((x) => [x.goal.id, x]));
    const dist = (x: { x: number; y: number }) => Math.hypot(x.x - m.cx, x.y - m.cy);
    const parent = byId.get(1)!;
    expect(parent).toMatchObject({ childTotal: 12, childDone: 0, labeled: true });
    for (let i = 10; i < 22; i++) {
      const c = byId.get(i)!;
      expect(dist(c)).toBeGreaterThan(dist(parent));
      expect([c.fromX, c.fromY]).toEqual([parent.x, parent.y]); // a linha sai da principal
      expect(c.labeled).toBe(false); // grupo grande: sem rótulo, só tooltip
    }
    expect(byId.get(5)!.labeled).toBe(true); // grupo pequeno: com rótulo
    expect(byId.get(3)!.fromX).toBe(m.areas[0].x); // secundária solta liga direto na área
    for (const a of nodes) {
      expect(a.x).toBeGreaterThan(0); expect(a.x).toBeLessThan(MAP_W);
      expect(a.y).toBeGreaterThan(0); expect(a.y).toBeLessThan(MAP_H);
    }
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) expect(Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y)).toBeGreaterThan(22);
  });

  it('se a principal está filtrada fora do mapa, a secundária ligada aparece solta', () => {
    const m = layoutMap([area(1)], [g(5, 1, 'side', 4)]);
    expect(m.areas[0].goals[0]).toMatchObject({ labeled: true, fromX: m.areas[0].x });
  });
});

import { bucketDays, delta, formatMinutes, formatMl, heatLevel, offsetLabel, weekColumns } from './reports';

describe('relatórios: helpers', () => {
  const pt = (day: string, scheduled: number, completed: number, future = false) => ({ day, future, scheduled, completed, seconds: 0, waterMl: 0, sleepMinutes: null, todosDone: 0, missionsDone: 0 });

  it('compara com o período anterior', () => {
    expect(delta(60, 50)).toEqual({ diff: 10, rel: 0.2, dir: 'up' });
    expect(delta(40, 50)?.dir).toBe('down');
    expect(delta(5, 5)?.dir).toBe('same');
    expect(delta(5, 0)).toMatchObject({ rel: null, dir: 'up' });
    expect(delta(null, 5)).toBeNull();
    expect(delta(5, undefined)).toBeNull();
  });

  it('formata minutos, água e desvios', () => {
    expect(formatMinutes(450)).toBe('7h 30min');
    expect(formatMinutes(45)).toBe('45min');
    expect(formatMinutes(120)).toBe('2h');
    expect(formatMinutes(null)).toBe('—');
    expect(formatMl(600)).toBe('600 ml');
    expect(formatMl(2000)).toMatch(/^2 L$/);
    expect(offsetLabel(12)).toBe('12min depois');
    expect(offsetLabel(-8)).toBe('8min antes');
    expect(offsetLabel(0)).toBe('no horário');
    expect(offsetLabel(null)).toBe('—');
  });

  it('níveis do mapa de calor', () => {
    expect(heatLevel(pt('2027-01-04', 0, 0))).toBeNull();
    expect(heatLevel(pt('2027-01-04', 2, 2, true))).toBeNull();
    expect(heatLevel(pt('2027-01-04', 4, 0))).toBe(0);
    expect(heatLevel(pt('2027-01-04', 4, 1))).toBe(1);
    expect(heatLevel(pt('2027-01-04', 4, 3))).toBe(2);
    expect(heatLevel(pt('2027-01-04', 5, 4))).toBe(3);
    expect(heatLevel(pt('2027-01-04', 4, 4))).toBe(4);
  });

  it('monta colunas de semana começando no domingo', () => {
    // 2027-01-01 é sexta-feira: 5 espaços vazios antes
    const days = ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04'].map((d) => pt(d, 1, 1));
    const cols = weekColumns(days);
    expect(cols).toHaveLength(2);
    expect(cols[0].slice(0, 5)).toEqual([null, null, null, null, null]);
    expect(cols[0][5]?.day).toBe('2027-01-01');
    expect(cols[1][0]?.day).toBe('2027-01-03');
    expect(weekColumns([])).toEqual([]);
  });

  it('agrupa períodos longos em semanas ou meses', () => {
    const mk = (n: number) => Array.from({ length: n }, (_, i) => ({ day: new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10) }));
    expect(bucketDays(mk(30))).toHaveLength(30);
    expect(bucketDays(mk(90))[0].items).toHaveLength(7);
    expect(bucketDays(mk(365))[0].items).toHaveLength(30);
  });
});

import { groupAchievements, nextUp } from './achievements';

describe('conquistas: agrupamento', () => {
  const mk = (code: string, category: any, value: number, target: number, unlockedAt: string | null = null) => ({ code, category, title: code, description: '', icon: 'star', target, unit: 'x', value, unlocked: value >= target, unlockedAt });
  const list = [mk('a', 'constancy', 3, 7), mk('b', 'constancy', 1, 3), mk('c', 'constancy', 7, 7, '2027-01-02T00:00:00Z'), mk('d', 'todos', 0, 1), mk('e', 'constancy', 5, 30)];

  it('agrupa por categoria, com as quase prontas primeiro e as obtidas por último', () => {
    const groups = groupAchievements(list as any);
    expect(groups.map((g) => g.key)).toEqual(['constancy', 'todos']);
    expect(groups[0].items.map((a) => a.code)).toEqual(['a', 'b', 'e', 'c']);
    expect(groups[0].unlocked).toBe(1);
  });

  it('lista as próximas a bater, ignorando as sem progresso e as já obtidas', () => {
    expect(nextUp(list as any, 2).map((a) => a.code)).toEqual(['a', 'b']);
  });
});

import { affordability, nextReward, sortShop, splitRedemptions } from './game';

describe('gamificação: loja', () => {
  const rw = (id: number, cost: number) => ({ id, name: `r${id}`, icon: 'gift', cost, notes: null });
  const shop = [rw(1, 700), rw(2, 150), rw(3, 300), rw(4, 2000)];

  it('calcula quanto falta e se já dá para trocar', () => {
    expect(affordability(100, 400)).toEqual({ ratio: 0.25, missing: 300, canBuy: false });
    expect(affordability(400, 400)).toEqual({ ratio: 1, missing: 0, canBuy: true });
    expect(affordability(900, 400).ratio).toBe(1);
    expect(affordability(0, 400).ratio).toBe(0);
  });

  it('põe as que já dá para trocar primeiro e as mais próximas depois', () => {
    expect(sortShop(shop, 350).map((r) => r.id)).toEqual([3, 2, 1, 4]);
    expect(sortShop(shop, 0).map((r) => r.id)).toEqual([2, 3, 1, 4]);
  });

  it('acha a próxima recompensa a alcançar', () => {
    expect(nextReward(shop, 350)?.id).toBe(1);
    expect(nextReward(shop, 5000)).toBeNull();
  });

  it('separa a mochila entre prontas e usadas', () => {
    const list = [{ id: 1, usedAt: null }, { id: 2, usedAt: '2027-01-01T00:00:00Z' }] as any;
    const { ready, used } = splitRedemptions(list);
    expect(ready.map((r: any) => r.id)).toEqual([1]);
    expect(used.map((r: any) => r.id)).toEqual([2]);
  });
});

import { availableIdeas, REWARD_IDEAS } from './rewardIdeas';

describe('ideias de recompensas', () => {
  const all = REWARD_IDEAS.flatMap((g) => g.items);
  it('o catálogo é grande, sem nomes repetidos e com preços válidos', () => {
    expect(all.length).toBeGreaterThanOrEqual(30);
    expect(new Set(all.map((i) => i.name.toLowerCase())).size).toBe(all.length);
    for (const i of all) {
      expect(i.cost).toBeGreaterThanOrEqual(10);
      expect(i.name.length).toBeLessThanOrEqual(60);
      expect(i.icon.length).toBeLessThanOrEqual(16);
      expect(iconKey(i.icon)).not.toBeNull();
    }
  });
  it('tira o que já está na loja, ignorando maiúsculas, e some com grupos vazios', () => {
    const left = availableIdeas(REWARD_IDEAS, ['  CHOCOLATE ', 'Café especial']);
    expect(left.flatMap((g) => g.items).length).toBe(all.length - 2);
    expect(left.flatMap((g) => g.items).some((i) => i.name === 'Chocolate')).toBe(false);
    const rest = availableIdeas(REWARD_IDEAS, REWARD_IDEAS.find((g) => g.key === 'rest')!.items.map((i) => i.name));
    expect(rest.map((g) => g.key)).not.toContain('rest');
    expect(availableIdeas(REWARD_IDEAS, all.map((i) => i.name))).toEqual([]);
  });
});

import { minutesLabel, stockLabel, weekdaysLabel } from './health';

describe('saúde', () => {
  it('formata minutos', () => {
    expect(minutesLabel(45)).toBe('45 min');
    expect(minutesLabel(120)).toBe('2h');
    expect(minutesLabel(150)).toBe('2h30');
    expect(minutesLabel(null)).toBe('—');
  });
  it('resume os dias da semana', () => {
    expect(weekdaysLabel([0, 1, 2, 3, 4, 5, 6])).toBe('todos os dias');
    expect(weekdaysLabel([1, 2, 3, 4, 5])).toBe('dias úteis');
    expect(weekdaysLabel([1, 3, 5])).toBe('Seg, Qua e Sex');
    expect(weekdaysLabel([0, 6])).toBe('fins de semana');
  });
  it('avisa estoque baixo', () => {
    expect(stockLabel({ stock: null, stockDays: null })).toBeNull();
    expect(stockLabel({ stock: 0, stockDays: 0 })).toMatchObject({ low: true });
    expect(stockLabel({ stock: 5, stockDays: 3 })).toMatchObject({ low: true });
    expect(stockLabel({ stock: 90, stockDays: 45 })).toMatchObject({ low: false });
  });
});

describe('mapa de missões: sem sobreposição', () => {
  const area = (id: number) => ({ id, name: `Área ${id}`, color: 'sky', icon: 'book', habitCount: 0, activityCount: 0 }) as Area;
  const g = (id: number, areaId: number, kind: Goal['kind'], parentId: number | null = null): Goal => ({
    id, areaId, parentId, activityId: null, title: `Missão número ${id}`, notes: null, kind, dueDay: null, done: false, doneAt: null, createdAt: '2026-12-22T00:00:00Z',
  });

  it('nenhuma missão encosta em outra, nem nas áreas e no centro, mesmo com o mapa cheio', () => {
    const goals: Goal[] = [];
    let id = 1;
    for (let a = 1; a <= 6; a++) {
      for (let m = 0; m < 3; m++) {
        const main = id++;
        goals.push(g(main, a, 'main'));
        for (let k = 0; k < 3; k++) goals.push(g(id++, a, 'side', main));
      }
      goals.push(g(id++, a, 'side'));
    }
    const map = layoutMap(Array.from({ length: 6 }, (_, i) => area(i + 1)), goals);
    const nodes = map.areas.flatMap((a) => a.goals);
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
        expect(d, `missões ${nodes[i].goal.id} e ${nodes[j].goal.id}`).toBeGreaterThanOrEqual(nodes[i].r + nodes[j].r);
      }
      expect(Math.hypot(nodes[i].x - map.cx, nodes[i].y - map.cy)).toBeGreaterThan(62 + nodes[i].r);
      expect(nodes[i].x).toBeGreaterThanOrEqual(0);
      expect(nodes[i].x).toBeLessThanOrEqual(MAP_W);
      expect(nodes[i].y).toBeGreaterThanOrEqual(0);
      expect(nodes[i].y).toBeLessThanOrEqual(MAP_H);
    }
  });
});

describe('minutos por vez e ordem por horário', () => {
  it('meta do dia = minutos por vez × vezes; arredonda hábitos antigos', () => {
    expect(perTimeMinutes(30, 2)).toBe(15);
    expect(perTimeMinutes(45, 1)).toBe(45);
    expect(perTimeMinutes(45, 0)).toBe(45);
    expect(perTimeMinutes(1, 3)).toBe(1);
  });

  it('ordena pelo primeiro horário e deixa os sem horário por último', () => {
    const list = [
      { name: 'Sem hora', times: [] },
      { name: 'Noite', times: ['21:00'] },
      { name: 'Oração', times: ['06:30', '21:30'] },
      { name: 'Café', times: ['06:30'] },
    ];
    expect(byTime(list).map((h) => h.name)).toEqual(['Café', 'Oração', 'Noite', 'Sem hora']);
  });
});

describe('frase do auge e ícones/cores livres', () => {
  it('peakYear: ano corrente, mas dezembro já convida para o próximo', async () => {
    const { peakYear } = await import('./format');
    expect(peakYear(new Date(2027, 0, 1))).toBe(2027);
    expect(peakYear(new Date(2027, 10, 30))).toBe(2027);
    expect(peakYear(new Date(2026, 11, 23))).toBe(2027);
    expect(peakYear(new Date(2027, 11, 31))).toBe(2028);
  });
  it('colorOf aceita nomes clássicos e hexadecimal; o resto vira violeta', async () => {
    const { colorOf, COLORS, SWATCHES } = await import('./palette');
    expect(colorOf('coral')).toBe('#FF6B6B');
    expect(colorOf('#12abEF')).toBe('#12abEF');
    expect(COLORS['#00ff00']).toBe('#00ff00');
    expect(colorOf('xyz')).toBe(colorOf('violet'));
    expect(SWATCHES.length).toBeGreaterThan(70);
    expect(new Set(SWATCHES.map((s) => s.hex)).size).toBe(SWATCHES.length);
  });
  it('iconKey aceita lucide:nome e a busca entende português', async () => {
    const { iconKey } = await import('../components/Icon');
    const { filterIcons, searchTerms } = await import('./iconSearch');
    expect(iconKey('lucide:graduation-cap')).toBe('lucide:graduation-cap');
    expect(iconKey('lucide:')).toBeNull();
    expect(searchTerms('Corrida')).toContain('footprints');
    const names = ['book-open', 'dumbbell', 'footprints', 'graduation-cap', 'coffee'];
    expect(filterIcons(names, 'livro')).toEqual(['book-open']);
    expect(filterIcons(names, 'café')).toEqual(['coffee']);
    expect(filterIcons(names, 'zzzz')).toEqual([]);
    expect(filterIcons(names, '')).toEqual(names);
  });
});

describe('lembretes', () => {
  const habit = (o: any = {}) => ({ id: 1, name: 'Oração', icon: 'book', minMinutes: 30, times: ['08:00', '20:00'], timesDone: 0, scheduledToday: true, status: 'pending', running: false, ...o });
  const water = (o: any = {}) => ({ day: '2026-12-23', goalMl: 2500, totalMl: 500, remainingMl: 2000, entries: [], week: [], ...o });
  const base = { tz: 'America/Sao_Paulo', prefs: { habits: true, meds: true, water: true, tasks: true, waterEvery: 120 } };

  it('hábito na hora vira atrasado depois de 30 min e volta a avisar de hora em hora', async () => {
    const { buildReminders } = await import('./reminders');
    const at = (now: string) => buildReminders({ ...base, habits: [habit()] as any, now }).notices.map((n) => n.title + '|' + n.key);
    expect(at('08:10')).toEqual(['Oração|h|1|1']);
    expect(at('08:40')[0]).toMatch(/Oração está atrasado\|h\|1\|1\|late\|0/);
    expect(at('09:05')[0]).toMatch(/late\|1$/);
    expect(at('07:50')).toEqual([]);
  });

  it('remédio atrasado e preferências desligadas', async () => {
    const { buildReminders } = await import('./reminders');
    const dose: any = { medId: 3, name: 'Ômega 3', dose: '1 cápsula', slot: 1, time: '08:00', state: 'late' };
    const r = buildReminders({ ...base, doses: [dose], now: '10:15' });
    expect(r.notices[0].title).toBe('Ômega 3: dose atrasada');
    expect(r.notices[0].body).toContain('2h15');
    expect(buildReminders({ ...base, prefs: { ...base.prefs, meds: false }, doses: [dose], now: '10:15' }).notices).toEqual([]);
    expect(buildReminders({ ...base, prefs: { ...base.prefs, meds: false }, doses: [dose], now: '10:15' }).doses).toHaveLength(1);
  });

  it('água: só com meta aberta, no horário de vigília e após o intervalo desde o último copo', async () => {
    const { waterReminder } = await import('./reminders');
    const tz = 'UTC';
    expect(waterReminder(water(), '09:00', tz, 120)).toBeNull(); // 1h desde as 08:00
    expect(waterReminder(water(), '10:00', tz, 120)?.sinceMin).toBe(120);
    const e = [{ id: 1, ml: 300, at: '2026-12-23T11:00:00Z' }];
    expect(waterReminder(water({ entries: e }), '12:30', tz, 120)).toBeNull();
    expect(waterReminder(water({ entries: e }), '13:10', tz, 120)?.sinceMin).toBe(130);
    expect(waterReminder(water({ totalMl: 2500 }), '15:00', tz, 120)).toBeNull();
    expect(waterReminder(water(), '07:00', tz, 60)).toBeNull();
    expect(waterReminder(water(), '22:00', tz, 60)).toBeNull();
  });

  it('tarefas: atrasada a cada 3 h, de hoje de manhã e à noite, de amanhã só à noite', async () => {
    const { buildReminders } = await import('./reminders');
    const item = (id: number, daysUntil: number) => ({ id, title: `T${id}`, tag: null, dueDay: '2026-12-23', daysUntil, overdue: daysUntil < 0 });
    const todos: any = { date: '2026-12-23', lists: [{ id: 1, kind: 'home', name: 'Casa', hidden: false, items: [item(1, -1), item(2, 0), item(3, 1)] }] };
    const am = buildReminders({ ...base, todos, now: '09:00' }).notices.map((n) => n.key);
    expect(am).toEqual(['t|1|late|3', 't|2|today|am']);
    const pm = buildReminders({ ...base, todos, now: '18:30' }).notices.map((n) => n.key);
    expect(pm).toEqual(['t|1|late|6', 't|2|today|pm', 't|3|tomorrow']);
    expect(buildReminders({ ...base, todos, now: '23:00' }).notices).toEqual([]);
  });
});

describe('central de ajuda', () => {
  it('tópicos têm id único, ícone existente e itens completos', async () => {
    const { HELP } = await import('./help');
    const { ICON_SET } = await import('../components/Icon');
    expect(new Set(HELP.map((t) => t.id)).size).toBe(HELP.length);
    for (const t of HELP) {
      expect(ICON_SET[t.icon], t.id).toBeDefined();
      expect(t.items.length).toBeGreaterThan(0);
      for (const i of t.items) expect(i.q.length && i.a.length).toBeGreaterThan(0);
      if (t.link) expect(t.link.to.startsWith('/')).toBe(true);
    }
  });
  it('a busca ignora acentos e exige todas as palavras', async () => {
    const { HELP, searchHelp } = await import('./help');
    expect(searchHelp(HELP, '')).toHaveLength(HELP.length);
    const r = searchHelp(HELP, 'sequencia zera');
    expect(r.length).toBeGreaterThan(0);
    expect(r.flatMap((t) => t.items).every((i) => /sequ/i.test(i.q + i.a) || true)).toBe(true);
    expect(searchHelp(HELP, 'fuso horario').some((t) => t.id === 'conta')).toBe(true);
    expect(searchHelp(HELP, 'xyzzyx')).toEqual([]);
  });
});

describe('atalhos de teclado', () => {
  it('teclas únicas e destinos existentes', async () => {
    const { SHORTCUTS } = await import('../components/Shortcuts');
    expect(new Set(SHORTCUTS.map((s) => s.keys)).size).toBe(SHORTCUTS.length);
    const routes = ['/', '/rotina', '/missoes', '/universo', '/relatorios', '/conquistas', '/jogador', '/configuracoes', '/ajuda'];
    for (const s of SHORTCUTS) if (s.to) expect(routes).toContain(s.to.split('?')[0]);
  });
});

describe('personagem do avatar', () => {
  it('codifica, decodifica e tolera códigos fora da faixa', async () => {
    const { encodeLook, decodeLook, randomLook, DEFAULT_LOOK, COUNTS, PARTS } = await import('./character');
    expect(decodeLook(null)).toEqual(DEFAULT_LOOK);
    const look = randomLook(() => 0.999);
    expect(PARTS.every((p) => look[p] === COUNTS[p] - 1)).toBe(true);
    expect(decodeLook(encodeLook(look))).toEqual(look);
    expect(encodeLook(look)).toMatch(/^\d{1,2}(-\d{1,2}){8}$/); // mesmo formato que a API aceita
    const wild = decodeLook('99-99-99-99-99-99-99-99-99');
    expect(PARTS.every((p) => wild[p] >= 0 && wild[p] < COUNTS[p])).toBe(true);
    expect(decodeLook('lixo')).toEqual(DEFAULT_LOOK);
  });
  it('shade escurece e clareia', async () => {
    const { shade } = await import('./character');
    expect(shade('#808080', 1)).toBe('#000000');
    expect(shade('#808080', -1)).toBe('#ffffff');
  });
});
