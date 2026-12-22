import type { Area, Goal } from '../api/types';
import { dueLabel, layoutMap, MAP_H, MAP_W, playerStats, sortGoals, truncate } from './goals';
import { ICON_SET, PICKER_ICONS, iconKey } from '../components/Icon';
import { describe, expect, it } from 'vitest';
import { formatClock, formatDuration, pct } from './format';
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
    times: ['08:00', '19:30'], timesDone: 0, scheduledToday: true, seconds: 0, goalSeconds: 3600, progress: 0, status: 'pending', running: false, streak: 0, ...over,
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
      scheduledToday: true, seconds: 0, goalSeconds: 3600, progress: 0, status: 'pending', running: false, streak: 0, ...over,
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
