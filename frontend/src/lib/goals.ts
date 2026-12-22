import type { Area, Goal, MissionKind } from '../api/types';

export const GOAL_YEAR = 2027;

/** Tipo da missão: a cor, o tamanho do nó e o XP mudam conforme ela. */
export const KINDS: Record<MissionKind, { label: string; plural: string; color: string; radius: number; xp: number; icon: string }> = {
  main: { label: 'Missão principal', plural: 'Missões Principais', color: '#F2B84B', radius: 24, xp: 100, icon: 'crown' },
  side: { label: 'Missão secundária', plural: 'Missões Secundárias', color: '#4ECDC4', radius: 15, xp: 30, icon: 'scroll' },
};
export const KIND_KEYS: MissionKind[] = ['main', 'side'];

const XP_PER_LEVEL = 150;
const RANKS = ['Novato', 'Aprendiz', 'Aventureiro', 'Veterano', 'Herói', 'Lenda'];

/** XP das missões cumpridas, nível e título (um nível a cada 150 XP). */
export function playerStats(byKind: Record<MissionKind, { total: number; done: number }>) {
  const xp = KIND_KEYS.reduce((sum, k) => sum + byKind[k].done * KINDS[k].xp, 0);
  const maxXp = KIND_KEYS.reduce((sum, k) => sum + byKind[k].total * KINDS[k].xp, 0);
  const level = 1 + Math.floor(xp / XP_PER_LEVEL);
  return { xp, maxXp, level, rank: RANKS[Math.min(level - 1, RANKS.length - 1)], intoLevel: xp % XP_PER_LEVEL, perLevel: XP_PER_LEVEL };
}

export interface MapGoalNode {
  goal: Goal;
  x: number;
  y: number;
  r: number;
  /** de onde sai a linha: a área ou a missão principal */
  fromX: number;
  fromY: number;
  labeled: boolean;
  childDone: number;
  childTotal: number;
}
export interface MapAreaNode { area: Area; x: number; y: number; angle: number; goals: MapGoalNode[]; done: number }
export interface GoalMap { width: number; height: number; cx: number; cy: number; areas: MapAreaNode[] }

export const MAP_W = 1000;
export const MAP_H = 800;
const XF = 1.2; // o mapa é mais largo que alto
const YF = 0.95;

/** Ordem: abertas antes das cumpridas, principais antes das secundárias, depois por prazo. */
export function sortGoals(goals: Goal[]): Goal[] {
  return [...goals].sort(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      KIND_KEYS.indexOf(a.kind) - KIND_KEYS.indexOf(b.kind) ||
      (a.dueDay ?? '9999').localeCompare(b.dueDay ?? '9999') ||
      a.id - b.id,
  );
}

/** Missões secundárias ligadas a uma principal. */
export const childrenOf = (goals: Goal[], parentId: number): Goal[] => sortGoals(goals.filter((g) => g.parentId === parentId));

/**
 * Monta o mapa radial: o ano no centro, um ramo por área da vida (só as que têm missões).
 * Em cada ramo, as missões principais (e as secundárias soltas) ficam no anel interno e as
 * secundárias ligadas a uma principal abrem em leque em volta dela, no anel externo.
 */
export function layoutMap(areas: Area[], goals: Goal[]): GoalMap {
  const cx = MAP_W / 2;
  const cy = MAP_H / 2;
  const used = areas.filter((a) => goals.some((g) => g.areaId === a.id));
  const n = used.length;
  // áreas com mais missões ganham uma fatia maior do círculo
  const weight = used.map((a) => 2.2 + goals.filter((g) => g.areaId === a.id).length * 0.4);
  const wTotal = weight.reduce((x, y) => x + y, 0);
  const sectors = weight.map((w) => (Math.PI * 2 * w) / wTotal);
  const visible = new Set(goals.map((g) => g.id));
  const polar = (a: number, d: number) => ({ x: cx + Math.cos(a) * d * XF, y: cy + Math.sin(a) * d * YF });

  const nodes = used.map((area, i): MapAreaNode => {
    // a primeira área fica no topo; as demais seguem em sentido horário, cada uma no meio da sua fatia
    const angle = -Math.PI / 2 + sectors.slice(1, i + 1).reduce((acc, w, k) => acc + (sectors[k] + w) / 2, 0);
    const sector = sectors[i];
    const mine = goals.filter((g) => g.areaId === area.id);
    // ligadas a uma principal que está no mapa ficam no leque dela; as demais entram direto no anel interno
    const kids = new Map<number, Goal[]>();
    for (const g of mine) if (g.parentId && visible.has(g.parentId)) kids.set(g.parentId, [...(kids.get(g.parentId) ?? []), g]);
    const top = sortGoals(mine.filter((g) => !(g.parentId && visible.has(g.parentId))));
    const width = Math.min(sector * 0.94, Math.PI * 1.3);
    const weights = top.map((g) => 1 + Math.min(4, (kids.get(g.id)?.length ?? 0) * 0.5));
    const total = weights.reduce((a, b) => a + b, 0);
    const areaPos = polar(angle, 150);
    const placed: MapGoalNode[] = [];
    let cursor = angle - width / 2;
    top.forEach((g, k) => {
      const span = (width * weights[k]) / total;
      const center = cursor + span / 2;
      cursor += span;
      const dist = top.length > 1 ? 232 + (k % 2) * 58 : 255;
      const pos = polar(center, dist);
      const children = sortGoals(kids.get(g.id) ?? []);
      placed.push({ goal: g, ...pos, r: KINDS[g.kind].radius, fromX: areaPos.x, fromY: areaPos.y, labeled: g.kind === 'main' || top.length <= 3, childDone: children.filter((c) => c.done).length, childTotal: children.length });
      const rings = children.length > 4 ? 2 : 1;
      const perRing = Math.ceil(children.length / rings);
      const step = perRing > 1 ? Math.min(0.2, (span * 0.95) / (perRing - 1)) : 0;
      children.forEach((c, j) => {
        const ring = j % rings;
        const idx = Math.floor(j / rings);
        const a = perRing > 1 ? center - (step * (perRing - 1)) / 2 + step * idx : center;
        const p = polar(a, 330 + ring * 62);
        placed.push({ goal: c, ...p, r: children.length > 4 ? 11 : KINDS.side.radius, fromX: pos.x, fromY: pos.y, labeled: children.length <= 2 && mine.length <= 8, childDone: 0, childTotal: 0 });
      });
    });
    return { area, angle, x: areaPos.x, y: areaPos.y, goals: placed, done: mine.filter((g) => g.done).length };
  });
  separate(nodes, cx, cy);
  return { width: MAP_W, height: MAP_H, cx, cy, areas: nodes };
}

interface Box { x0: number; x1: number; y0: number; y1: number }
const LABEL_W = 118; // largura reservada para o nome da missão
const LABEL_H = 34; // altura reservada para nome + prazo

/** Retângulo ocupado por um nó de missão, contando o rótulo (abaixo na metade de baixo, acima na de cima). */
function goalBox(n: MapGoalNode, cy: number): Box {
  const pad = n.r + 7;
  const half = n.labeled ? Math.max(pad, LABEL_W / 2) : pad;
  const below = n.y >= cy;
  return { x0: n.x - half, x1: n.x + half, y0: n.y - pad - (n.labeled && !below ? LABEL_H : 0), y1: n.y + pad + (n.labeled && below ? LABEL_H : 0) };
}

/**
 * Depois do desenho radial, afasta o que ainda se sobrepõe (missões entre si e com as áreas e o centro):
 * empurra pelo eixo de menor invasão, até não sobrar nenhuma sobreposição, mantendo tudo dentro do mapa.
 * Em seguida refaz as linhas, que partem da posição final da área ou da missão principal.
 */
function separate(areas: MapAreaNode[], cx: number, cy: number): void {
  // 1) as áreas (círculo + nome) também não podem se sobrepor entre si nem ao centro
  const areaBox = (a: MapAreaNode): Box => {
    const below = Math.sin(a.angle) > 0.2;
    return { x0: a.x - 62, x1: a.x + 62, y0: below ? a.y - 36 : a.y - 66, y1: below ? a.y + 66 : a.y + 36 };
  };
  for (let pass = 0; pass < 300; pass++) {
    let clean = true;
    for (let i = 0; i < areas.length; i++) {
      for (let j = i + 1; j < areas.length; j++) {
        const A = areaBox(areas[i]);
        const B = areaBox(areas[j]);
        const ox = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0);
        const oy = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0);
        if (ox <= 0 || oy <= 0) continue;
        clean = false;
        // empurra para longe do centro do mapa, cada uma no seu lado
        const away = (a: MapAreaNode, f: number) => {
          const dx = a.x - cx;
          const dy = a.y - cy;
          const d = Math.hypot(dx, dy) || 1;
          a.x += (dx / d) * f;
          a.y += (dy / d) * f;
        };
        const push = Math.min(ox, oy) / 2 + 1;
        if (oy <= ox) {
          areas[i].y -= (areas[i].y <= areas[j].y ? 1 : -1) * push;
          areas[j].y += (areas[i].y <= areas[j].y ? 1 : -1) * push;
        } else {
          areas[i].x -= (areas[i].x <= areas[j].x ? 1 : -1) * push;
          areas[j].x += (areas[i].x <= areas[j].x ? 1 : -1) * push;
        }
        away(areas[i], 0.5);
        away(areas[j], 0.5);
      }
    }
    if (clean) break;
  }
  const all = areas.flatMap((a) => a.goals);
  // obstáculos que não se mexem: o ano no centro e as áreas (com o rótulo delas)
  const fixed: Box[] = [{ x0: cx - 72, x1: cx + 72, y0: cy - 72, y1: cy + 72 }];
  for (const a of areas) {
    const below = Math.sin(a.angle) > 0.2;
    fixed.push({ x0: a.x - 62, x1: a.x + 62, y0: below ? a.y - 36 : a.y - 66, y1: below ? a.y + 66 : a.y + 36 });
  }
  const margin = 24;
  for (let pass = 0; pass < 400; pass++) {
    let clean = true;
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const A = goalBox(all[i], cy);
        const B = goalBox(all[j], cy);
        const ox = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0);
        const oy = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0);
        if (ox <= 0 || oy <= 0) continue;
        clean = false;
        if (oy <= ox) {
          const dir = all[i].y <= all[j].y ? 1 : -1; // i sobe, j desce
          all[i].y -= (dir * (oy + 1)) / 2;
          all[j].y += (dir * (oy + 1)) / 2;
        } else {
          const dir = all[i].x <= all[j].x ? 1 : -1;
          all[i].x -= (dir * (ox + 1)) / 2;
          all[j].x += (dir * (ox + 1)) / 2;
        }
      }
      for (const F of fixed) {
        const A = goalBox(all[i], cy);
        const ox = Math.min(A.x1, F.x1) - Math.max(A.x0, F.x0);
        const oy = Math.min(A.y1, F.y1) - Math.max(A.y0, F.y0);
        if (ox <= 0 || oy <= 0) continue;
        clean = false;
        const fcx = (F.x0 + F.x1) / 2;
        const fcy = (F.y0 + F.y1) / 2;
        if (oy <= ox) all[i].y += (all[i].y >= fcy ? 1 : -1) * (oy + 1);
        else all[i].x += (all[i].x >= fcx ? 1 : -1) * (ox + 1);
      }
      all[i].x = Math.min(MAP_W - margin - all[i].r, Math.max(margin + all[i].r, all[i].x));
      all[i].y = Math.min(MAP_H - margin - all[i].r - (all[i].labeled && all[i].y >= cy ? LABEL_H : 0), Math.max(margin + all[i].r + (all[i].labeled && all[i].y < cy ? LABEL_H : 0), all[i].y));
    }
    if (clean) break;
  }
  // linhas: secundárias ligadas saem da principal; as demais, da área
  for (const a of areas) {
    const byId = new Map(a.goals.map((g) => [g.goal.id, g]));
    for (const g of a.goals) {
      const parent = g.goal.parentId ? byId.get(g.goal.parentId) : undefined;
      g.fromX = parent ? parent.x : a.x;
      g.fromY = parent ? parent.y : a.y;
    }
  }
}

export function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

/** "30 nov" a partir de AAAA-MM-DD. */
export function dueLabel(day: string): string {
  const [, m, d] = day.split('-').map(Number);
  return `${d} ${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][m - 1]}`;
}
