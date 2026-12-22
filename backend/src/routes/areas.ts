import { Router } from 'express';
import { z } from 'zod';
import { invalidate } from '../cache';
import { exec, q } from '../db';
import { HttpError } from '../errors';
import { userOf } from '../middleware/auth';
import { COLORS, listAreas, MAX_AREAS } from '../services/areas';
import { idOf } from './habits';

export const areasRouter = Router();

const areaSchema = z.object({
  name: z.string().trim().min(1, 'informe o nome da área').max(40),
  color: z.enum(COLORS),
  icon: z.string().trim().min(1, 'escolha um ícone').max(16),
});

const dup = (err: any) => {
  if (err?.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'AREA_EXISTS', 'Você já tem uma área com esse nome.');
  throw err;
};

areasRouter.get('/', async (req, res) => {
  res.json({ areas: await listAreas(userOf(req).id) });
});

areasRouter.post('/', async (req, res) => {
  const user = userOf(req);
  const body = areaSchema.parse(req.body);
  const [{ n }] = await q<{ n: number }>('SELECT COUNT(*) n FROM areas WHERE user_id=?', [user.id]);
  if (n >= MAX_AREAS) throw new HttpError(409, 'AREA_LIMIT', `Você já tem ${MAX_AREAS} áreas. Exclua uma vazia para criar outra.`);
  try {
    const r = await exec('INSERT INTO areas (user_id,name,color,icon) VALUES (?,?,?,?)', [user.id, body.name, body.color, body.icon]);
    await invalidate(user.id);
    res.status(201).json({ area: (await listAreas(user.id)).find((a) => a.id === r.insertId) });
  } catch (err) {
    dup(err);
  }
});

areasRouter.patch('/:id', async (req, res) => {
  const user = userOf(req);
  const id = idOf(req);
  const body = areaSchema.partial().parse(req.body);
  const sets = (['name', 'color', 'icon'] as const).filter((k) => body[k] !== undefined);
  if (sets.length) {
    try {
      const r = await exec(`UPDATE areas SET ${sets.map((k) => `${k}=?`).join(', ')} WHERE id=? AND user_id=?`, [
        ...sets.map((k) => body[k]),
        id,
        user.id,
      ]);
      if (!r.affectedRows) throw new HttpError(404, 'AREA_NOT_FOUND', 'Área não encontrada.');
    } catch (err) {
      if (err instanceof HttpError) throw err;
      dup(err);
    }
  }
  await invalidate(user.id);
  const area = (await listAreas(user.id)).find((a) => a.id === id);
  if (!area) throw new HttpError(404, 'AREA_NOT_FOUND', 'Área não encontrada.');
  res.json({ area });
});

/** Só áreas vazias podem ser excluídas: mova ou exclua os hábitos e hobbies antes. */
areasRouter.delete('/:id', async (req, res) => {
  const user = userOf(req);
  const id = idOf(req);
  const area = (await listAreas(user.id)).find((a) => a.id === id);
  if (!area) throw new HttpError(404, 'AREA_NOT_FOUND', 'Área não encontrada.');
  if (area.habitCount || area.activityCount) {
    const parts = [
      area.habitCount ? `${area.habitCount} hábito${area.habitCount > 1 ? 's' : ''}` : '',
      area.activityCount ? `${area.activityCount} ${area.activityCount > 1 ? 'hobbies' : 'hobby'}` : '',
    ].filter(Boolean);
    throw new HttpError(409, 'AREA_NOT_EMPTY', `A área "${area.name}" ainda tem ${parts.join(' e ')}. Mova ou exclua antes de excluir a área.`);
  }
  const [{ goals }] = await q<{ goals: number }>('SELECT COUNT(*) goals FROM goals WHERE area_id=? AND user_id=?', [id, user.id]);
  if (goals) throw new HttpError(409, 'AREA_NOT_EMPTY', `A área "${area.name}" ainda tem ${goals} missão${goals > 1 ? 'ões' : ''} no mapa do ano. Mova ou exclua antes de excluir a área.`);
  // hábitos arquivados (invisíveis) não devem travar a exclusão
  await exec('DELETE FROM habits WHERE area_id=? AND user_id=? AND archived_at IS NOT NULL', [id, user.id]);
  await exec('DELETE FROM areas WHERE id=? AND user_id=?', [id, user.id]);
  await invalidate(user.id);
  res.status(204).end();
});
