import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { allow, invalidate as dropCache } from '../cache';
import { exec, q } from '../db';
import { MAX_PHOTO_CHARS, photoProblem } from '../domain/avatar';
import { isValidTimezone } from '../domain/dates';
import { HttpError } from '../errors';
import { colorSchema, createDefaultAreas, iconSchema } from '../services/areas';
import { sendMail } from '../services/mailer';
import { createDefaultRewards } from '../services/game';
import { forgetUser, rememberVersion, requireAuth, signToken, userOf } from '../middleware/auth';
import { appUrl, config } from '../config';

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
  token_version: number;
  avatar_color: string | null;
  avatar_icon: string | null;
  avatar_photo: string | null;
}

const COLS = 'id,name,email,password_hash,timezone,token_version,avatar_color,avatar_icon,avatar_photo';

const publicUser = (u: UserRow) => ({ id: u.id, name: u.name, email: u.email, timezone: u.timezone, avatarColor: u.avatar_color ?? null, avatarIcon: u.avatar_icon ?? null, avatarPhoto: u.avatar_photo ?? null });
const tokenFor = (u: UserRow) => signToken({ id: u.id, tz: u.timezone, tv: u.token_version });
const loadUser = async (id: number): Promise<UserRow> => {
  const [u] = await q<UserRow>(`SELECT ${COLS} FROM users WHERE id=?`, [id]);
  if (!u) throw new HttpError(401, 'INVALID_TOKEN', 'Sessão expirada. Entre novamente.');
  return u;
};
/** Custo do bcrypt. Contas antigas (custo menor) são atualizadas no próximo login. */
const BCRYPT_COST = config.BCRYPT_COST;
/** Hash de uma senha aleatória, comparado quando o e-mail não existe, para o login levar o mesmo tempo nos dois casos. */
const DUMMY_HASH = bcrypt.hashSync(randomBytes(16).toString('hex'), BCRYPT_COST);

const checkPassword = async (u: UserRow, password: string) => {
  if (!(await allow(`password:${u.id}`, 8, 15 * 60))) throw new HttpError(429, 'TOO_MANY_ATTEMPTS', 'Muitas tentativas. Aguarde alguns minutos.');
  if (!(await bcrypt.compare(password, u.password_hash))) throw new HttpError(400, 'WRONG_PASSWORD', 'A senha atual está incorreta.');
};
/** Invalida todos os tokens antigos e devolve o novo número de versão. */
async function bumpVersion(u: UserRow): Promise<UserRow> {
  await exec('UPDATE users SET token_version=token_version+1 WHERE id=?', [u.id]);
  const next = { ...u, token_version: u.token_version + 1 };
  rememberVersion(u.id, next.token_version);
  return next;
}

authRouter.post('/register', async (req, res) => {
  if (!(await allow(`register:${req.ip}`, 10, 60 * 60))) throw new HttpError(429, 'TOO_MANY_ATTEMPTS', 'Muitos cadastros deste endereço. Tente de novo mais tarde.');
  const body = registerSchema.parse(req.body);
  const hash = await bcrypt.hash(body.password, BCRYPT_COST);
  try {
    const r = await exec('INSERT INTO users (name,email,password_hash,timezone) VALUES (?,?,?,?)', [
      body.name,
      body.email,
      hash,
      body.timezone,
    ]);
    await createDefaultAreas(r.insertId);
    await createDefaultRewards(r.insertId);
    const user = await loadUser(r.insertId);
    res.status(201).json({ token: tokenFor(user), user: publicUser(user) });
  } catch (err: any) {
    if (err?.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'EMAIL_TAKEN', 'Este e-mail já está cadastrado.');
    throw err;
  }
});

authRouter.post('/login', async (req, res) => {
  const body = loginSchema.parse(req.body);
  // dois limites: por IP (barra quem testa muitos e-mails) e por IP + e-mail (barra quem insiste em uma conta)
  if (!(await allow(`login-ip:${req.ip}`, 40, 15 * 60)) || !(await allow(`login:${req.ip}:${body.email}`, 10, 15 * 60))) {
    throw new HttpError(429, 'TOO_MANY_ATTEMPTS', 'Muitas tentativas. Aguarde alguns minutos.');
  }
  const [user] = await q<UserRow>(`SELECT ${COLS} FROM users WHERE email=?`, [body.email]);
  const same = await bcrypt.compare(body.password, user?.password_hash ?? DUMMY_HASH); // sempre compara: o tempo não revela se o e-mail existe
  if (!user || !same) throw new HttpError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha incorretos.');
  if (bcrypt.getRounds(user.password_hash) < BCRYPT_COST) {
    await exec('UPDATE users SET password_hash=? WHERE id=?', [await bcrypt.hash(body.password, BCRYPT_COST), user.id]); // sobe o custo do hash
  }
  res.json({ token: tokenFor(user), user: publicUser(user) });
});

authRouter.get('/me', requireAuth, async (req, res) => {
  res.json({ user: publicUser(await loadUser(userOf(req).id)) });
});

const profileSchema = z
  .object({
    name: z.string().trim().min(1, 'informe seu nome').max(60).optional(),
    timezone: z.string().refine(isValidTimezone, 'fuso horário inválido').optional(),
    avatarColor: colorSchema.nullable().optional(),
    avatarIcon: iconSchema.nullable().optional(),
    /** só aceita null: remove a foto (para enviar uma, use PUT /auth/photo) */
    avatarPhoto: z.null().optional(),
  })
  .refine((b) => Object.values(b).some((v) => v !== undefined), { message: 'nada para alterar' });

/** Altera nome, fuso e avatar. Devolve um token novo, porque o fuso viaja dentro dele. */
authRouter.patch('/me', requireAuth, async (req, res) => {
  const body = profileSchema.parse(req.body);
  const cur = await loadUser(userOf(req).id);
  const next: UserRow = {
    ...cur,
    name: body.name ?? cur.name,
    timezone: body.timezone ?? cur.timezone,
    avatar_color: body.avatarColor === undefined ? cur.avatar_color : body.avatarColor,
    avatar_icon: body.avatarIcon === undefined ? cur.avatar_icon : body.avatarIcon,
    avatar_photo: body.avatarPhoto === undefined ? cur.avatar_photo : null,
  };
  await exec('UPDATE users SET name=?, timezone=?, avatar_color=?, avatar_icon=?, avatar_photo=? WHERE id=?', [next.name, next.timezone, next.avatar_color, next.avatar_icon, next.avatar_photo, cur.id]);
  await dropCache(cur.id);
  res.json({ token: tokenFor(next), user: publicUser(next) });
});

/** Envia a foto do avatar (data URL já reduzida pelo navegador). Ela passa a valer no lugar do ícone. */
authRouter.put('/photo', requireAuth, async (req, res) => {
  const body = z.object({ photo: z.string().max(MAX_PHOTO_CHARS + 1000, 'A foto é grande demais. Escolha outra imagem.') }).parse(req.body);
  const problem = photoProblem(body.photo);
  if (problem) throw new HttpError(400, 'INVALID_PHOTO', problem);
  const cur = await loadUser(userOf(req).id);
  await exec('UPDATE users SET avatar_photo=? WHERE id=?', [body.photo, cur.id]);
  res.json({ user: publicUser({ ...cur, avatar_photo: body.photo }) });
});

authRouter.delete('/photo', requireAuth, async (req, res) => {
  const cur = await loadUser(userOf(req).id);
  await exec('UPDATE users SET avatar_photo=NULL WHERE id=?', [cur.id]);
  res.json({ user: publicUser({ ...cur, avatar_photo: null }) });
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'informe a senha atual'),
  newPassword: z.string().min(8, 'use pelo menos 8 caracteres').max(72),
});

/** Troca a senha e encerra as sessões dos outros aparelhos; esta continua com um token novo. */
authRouter.post('/password', requireAuth, async (req, res) => {
  const body = passwordSchema.parse(req.body);
  const user = await loadUser(userOf(req).id);
  await checkPassword(user, body.currentPassword);
  if (body.currentPassword === body.newPassword) throw new HttpError(400, 'SAME_PASSWORD', 'A nova senha precisa ser diferente da atual.');
  await exec('UPDATE users SET password_hash=? WHERE id=?', [await bcrypt.hash(body.newPassword, BCRYPT_COST), user.id]);
  const next = await bumpVersion(user);
  res.json({ ok: true, token: tokenFor(next) });
});

const emailSchema = z.object({
  email: z.string().trim().toLowerCase().email('e-mail inválido').max(190),
  password: z.string().min(1, 'informe a senha'),
});

authRouter.patch('/email', requireAuth, async (req, res) => {
  const body = emailSchema.parse(req.body);
  const user = await loadUser(userOf(req).id);
  await checkPassword(user, body.password);
  try {
    await exec('UPDATE users SET email=? WHERE id=?', [body.email, user.id]);
  } catch (err: any) {
    if (err?.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'EMAIL_TAKEN', 'Este e-mail já está cadastrado.');
    throw err;
  }
  res.json({ user: publicUser({ ...user, email: body.email }) });
});

/** Sair de todos os aparelhos: invalida todos os tokens e devolve um novo para este aparelho. */
authRouter.post('/logout-all', requireAuth, async (req, res) => {
  const next = await bumpVersion(await loadUser(userOf(req).id));
  res.json({ token: tokenFor(next) });
});

const EXPORT_TABLES = [
  'user_settings', 'areas', 'habits', 'habit_days', 'habit_sessions', 'activities', 'activity_days', 'todo_lists', 'todo_items', 'goals',
  'sleep_logs', 'water_logs', 'meds', 'med_doses', 'screen_logs', 'xp_events', 'user_achievements', 'rewards', 'reward_redemptions',
] as const;

/** Cópia de todos os dados do usuário em JSON (portabilidade). Não inclui a senha. */
authRouter.get('/export', requireAuth, async (req, res) => {
  const user = await loadUser(userOf(req).id);
  if (!(await allow(`export:${user.id}`, 5, 60 * 60))) throw new HttpError(429, 'TOO_MANY_ATTEMPTS', 'Muitos pedidos de exportação. Tente de novo mais tarde.');
  const data: Record<string, unknown> = {};
  for (const t of EXPORT_TABLES) data[t] = await q(`SELECT * FROM ${t} WHERE user_id=?`, [user.id]);
  res.setHeader('content-disposition', 'attachment; filename="habit-sphere-meus-dados.json"');
  res.json({ exportedAt: new Date().toISOString(), app: 'Habit Sphere', user: { ...publicUser(user) }, data });
});

/** Exclui a conta e tudo o que está ligado a ela (as tabelas apagam em cascata). */
authRouter.delete('/account', requireAuth, async (req, res) => {
  const body = z.object({ password: z.string().min(1, 'informe a senha') }).parse(req.body);
  const user = await loadUser(userOf(req).id);
  await checkPassword(user, body.password);
  await exec('DELETE FROM users WHERE id=?', [user.id]);
  forgetUser(user.id);
  await dropCache(user.id);
  res.status(204).end();
});

const sha = (t: string) => createHash('sha256').update(t).digest('hex');
const RESET_MINUTES = 60;

/** Pede o link de redefinição. A resposta é sempre a mesma, exista ou não o e-mail. */
authRouter.post('/forgot', async (req, res) => {
  const { email } = z.object({ email: z.string().trim().toLowerCase().email('e-mail inválido') }).parse(req.body);
  if (!(await allow(`forgot-ip:${req.ip}`, 10, 60 * 60)) || !(await allow(`forgot:${req.ip}:${email}`, 3, 60 * 60))) throw new HttpError(429, 'TOO_MANY_ATTEMPTS', 'Muitos pedidos. Tente de novo mais tarde.');
  const [user] = await q<UserRow>(`SELECT ${COLS} FROM users WHERE email=?`, [email]);
  if (user) {
    const token = randomBytes(32).toString('hex');
    await exec('DELETE FROM password_resets WHERE user_id=?', [user.id]);
    await exec('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? MINUTE))', [user.id, sha(token), RESET_MINUTES]);
    void sendMail({ // sem await: a resposta demora o mesmo com e sem conta, e não revela se o e-mail existe
      to: user.email,
      subject: 'Redefinir sua senha do Habit Sphere',
      text: `Olá, ${user.name}!\n\nPara criar uma nova senha, abra o link abaixo (vale por ${RESET_MINUTES} minutos):\n${appUrl}/redefinir-senha?token=${token}\n\nSe não foi você, ignore este e-mail: nada muda na sua conta.`,
    }).catch((err) => console.error('falha ao enviar e-mail de redefinição:', err));
  }
  res.json({ ok: true });
});

authRouter.post('/reset', async (req, res) => {
  const body = z.object({ token: z.string().min(20).max(200), password: z.string().min(8, 'use pelo menos 8 caracteres').max(72) }).parse(req.body);
  if (!(await allow(`reset:${req.ip}`, 10, 60 * 60))) throw new HttpError(429, 'TOO_MANY_ATTEMPTS', 'Muitas tentativas. Tente de novo mais tarde.');
  const [row] = await q<{ id: number; user_id: number }>('SELECT id, user_id FROM password_resets WHERE token_hash=? AND expires_at > UTC_TIMESTAMP()', [sha(body.token)]);
  if (!row) throw new HttpError(400, 'INVALID_RESET', 'Este link expirou ou já foi usado. Peça um novo.');
  await exec('UPDATE users SET password_hash=? WHERE id=?', [await bcrypt.hash(body.password, BCRYPT_COST), row.user_id]);
  await exec('DELETE FROM password_resets WHERE user_id=?', [row.user_id]);
  await bumpVersion(await loadUser(row.user_id));
  res.json({ ok: true });
});
