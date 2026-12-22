import type { NextFunction, Request, Response } from 'express';
import { syncGame } from '../services/game';
import { userOf } from './auth';

/**
 * Depois de qualquer escrita bem-sucedida, confere as conquistas e paga o XP. Conquistas novas vão na resposta em
 * `newAchievements` e o XP ganho em `gain` (o app mostra os avisos). Falhas aqui nunca derrubam a requisição.
 */
export function achievementsOnWrite(req: Request, res: Response, next: NextFunction) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  const json = res.json.bind(res);
  res.json = (body?: unknown) => {
    if (res.statusCode >= 400 || !body || typeof body !== 'object' || Array.isArray(body)) return json(body);
    const user = userOf(req);
    syncGame(user)
      .then(({ newAchievements, ...gain }) => {
        const extra: Record<string, unknown> = {};
        if (newAchievements.length) extra.newAchievements = [...(((body as any).newAchievements as unknown[]) ?? []), ...newAchievements];
        if (gain.xp > 0) extra.gain = gain;
        return json(Object.keys(extra).length ? { ...(body as object), ...extra } : body);
      })
      .catch(() => json(body));
    return res;
  };
  next();
}
