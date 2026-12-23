import { z } from 'zod';
import { exec, q, Queryable } from '../db';

export const COLORS = ['coral', 'teal', 'violet', 'sky', 'pink', 'mint', 'gold', 'orange'] as const;
export const MAX_AREAS = 12;

/** Cor da área ou do medicamento: um nome da paleta clássica ou qualquer cor hexadecimal (#rrggbb). */
export const colorSchema = z
  .string()
  .trim()
  .refine((v) => (COLORS as readonly string[]).includes(v) || /^#[0-9a-fA-F]{6}$/.test(v), 'cor inválida')
  .transform((v) => v.toLowerCase());

/** Ícone: chave da lista clássica (book) ou da biblioteca completa (lucide:graduation-cap). */
export const iconSchema = z.string().trim().min(1, 'escolha um ícone').max(64);

export const DEFAULT_AREAS = [
  { name: 'Estudo', color: 'violet', icon: 'library' },
  { name: 'Saúde', color: 'coral', icon: 'dumbbell' },
  { name: 'Esportes', color: 'teal', icon: 'soccer' },
  { name: 'Entretenimento', color: 'pink', icon: 'game' },
  { name: 'Trabalho', color: 'sky', icon: 'work' },
  { name: 'Bem-estar', color: 'mint', icon: 'lotus' },
] as const;

export async function createDefaultAreas(userId: number, db?: Queryable) {
  for (const a of DEFAULT_AREAS) {
    await exec('INSERT IGNORE INTO areas (user_id,name,color,icon) VALUES (?,?,?,?)', [userId, a.name, a.color, a.icon], db);
  }
}

export interface AreaItem {
  id: number;
  name: string;
  color: string;
  icon: string;
  habitCount: number;
  activityCount: number;
}

export async function listAreas(userId: number): Promise<AreaItem[]> {
  const rows = await q<any>(
    `SELECT a.id, a.name, a.color, a.icon,
            (SELECT COUNT(*) FROM habits h WHERE h.area_id = a.id AND h.archived_at IS NULL) AS habit_count,
            (SELECT COUNT(*) FROM activities x WHERE x.area_id = a.id) AS activity_count
       FROM areas a WHERE a.user_id = ? ORDER BY a.id`,
    [userId],
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    color: r.color,
    icon: r.icon,
    habitCount: Number(r.habit_count),
    activityCount: Number(r.activity_count),
  }));
}
