import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { allow } from '../cache';
import { exec, q } from '../db';
import { isValidTimezone } from '../domain/dates';
import { HttpError } from '../errors';
import { createDefaultAreas } from '../services/areas';
import { createDefaultRewards } from '../services/game';
import { requireAuth, signToken, userOf } from '../middleware/auth';

export const authRouter = Router();

const registerSchema = z.object({
  name: z.string().trim().min(1, 'informe seu nome').max(60),
  email: z.string().trim().toLowerCase().email('e-mail inválido').max(190),
  password: z.string().min(8, 'use pelo menos 8 caracteres').max(72),
  timezone: z.string().refine(isValidTimezone, 'fuso horário inválido').default('America/Sao_Paulo'),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('e-mail inválido'),
  password: z.string().min(1, 'informe a senha'),
});

interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  timezone: string;
}

const publicUser = (u: UserRow) => ({ id: u.id, name: u.name, email: u.email, timezone: u.timezone });

authRouter.post('/register', async (req, res) => {
  const body = registerSchema.parse(req.body);
  const hash = await bcrypt.hash(body.password, 10);
  try {
    const r = await exec('INSERT INTO users (name,email,password_hash,timezone) VALUES (?,?,?,?)', [
      body.name,
      body.email,
      hash,
      body.timezone,
    ]);
    await createDefaultAreas(r.insertId);
    await createDefaultRewards(r.insertId);
    const user = { id: r.insertId, name: body.name, email: body.email, timezone: body.timezone, password_hash: hash };
    res.status(201).json({ token: signToken({ id: user.id, tz: user.timezone }), user: publicUser(user) });
  } catch (err: any) {
    if (err?.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'EMAIL_TAKEN', 'Este e-mail já está cadastrado.');
    throw err;
  }
});

authRouter.post('/login', async (req, res) => {
  const body = loginSchema.parse(req.body);
  if (!(await allow(`login:${req.ip}:${body.email}`, 10, 15 * 60))) {
    throw new HttpError(429, 'TOO_MANY_ATTEMPTS', 'Muitas tentativas. Aguarde alguns minutos.');
  }
  const [user] = await q<UserRow>('SELECT id,name,email,password_hash,timezone FROM users WHERE email=?', [body.email]);
  const ok = user && (await bcrypt.compare(body.password, user.password_hash));
  if (!ok) throw new HttpError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha incorretos.');
  res.json({ token: signToken({ id: user.id, tz: user.timezone }), user: publicUser(user) });
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const { id } = userOf(req);
  const [user] = await q<UserRow>('SELECT id,name,email,password_hash,timezone FROM users WHERE id=?', [id]);
  if (!user) throw new HttpError(401, 'INVALID_TOKEN', 'Sessão expirada. Entre novamente.');
  res.json({ user: publicUser(user) });
});
