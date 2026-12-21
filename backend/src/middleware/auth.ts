import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { HttpError } from '../errors';

export interface AuthUser {
  id: number;
  tz: string;
}

export type AuthedRequest = Request & { user: AuthUser };

export function signToken(user: AuthUser): string {
  return jwt.sign({ tz: user.tz }, config.JWT_SECRET, { subject: String(user.id), expiresIn: '7d' });
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw new HttpError(401, 'UNAUTHENTICATED', 'Entre para continuar.');
  try {
    const payload = jwt.verify(header.slice(7), config.JWT_SECRET) as jwt.JwtPayload;
    (req as AuthedRequest).user = { id: Number(payload.sub), tz: String(payload.tz) };
    next();
  } catch {
    throw new HttpError(401, 'INVALID_TOKEN', 'Sessão expirada. Entre novamente.');
  }
}

export function userOf(req: Request): AuthUser {
  return (req as unknown as AuthedRequest).user;
}
