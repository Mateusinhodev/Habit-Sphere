import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { q } from '../db';
import { HttpError } from '../errors';

export interface AuthUser {
  id: number;
  tz: string;
}

export type AuthedRequest = Request & { user: AuthUser };

/** `tv` = versão das sessões do usuário: "sair de todos os aparelhos" aumenta o número e invalida os tokens antigos. */
export function signToken(user: AuthUser & { tv?: number }): string {
  return jwt.sign({ tz: user.tz, tv: user.tv ?? 0 }, config.JWT_SECRET, { subject: String(user.id), expiresIn: '7d' });
}

const versions = new Map<number, { v: number; at: number }>();
const TTL_MS = 10_000;

async function currentVersion(id: number): Promise<number | null> {
  const hit = versions.get(id);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.v;
  const [row] = await q<{ token_version: number }>('SELECT token_version FROM users WHERE id=?', [id]);
  if (!row) {
    versions.delete(id);
    return null;
  }
  versions.set(id, { v: row.token_version, at: Date.now() });
  return row.token_version;
}

/** Chamado depois de mudar token_version, para valer já neste processo. */
export function rememberVersion(id: number, v: number) {
  versions.set(id, { v, at: Date.now() });
}

export function forgetUser(id: number) {
  versions.delete(id);
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next(new HttpError(401, 'UNAUTHENTICATED', 'Entre para continuar.'));
  try {
    const payload = jwt.verify(header.slice(7), config.JWT_SECRET) as jwt.JwtPayload;
    const id = Number(payload.sub);
    const current = await currentVersion(id);
    if (current === null || current !== Number(payload.tv ?? 0)) throw new Error('sessão encerrada');
    (req as AuthedRequest).user = { id, tz: String(payload.tz) };
    next();
  } catch {
    next(new HttpError(401, 'INVALID_TOKEN', 'Sessão expirada. Entre novamente.'));
  }
}

export function userOf(req: Request): AuthUser {
  return (req as unknown as AuthedRequest).user;
}
