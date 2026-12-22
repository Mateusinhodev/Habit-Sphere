import { useAuth } from '../store/auth';
import { queryClient } from './queryClient';
import { useToasts } from '../store/toast';

// Em produção atrás do Nginx usa '/api'. Para hospedar o front na Vercel, defina VITE_API_URL.
const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = useAuth.getState().token;
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method: opts.method ?? 'GET',
      headers: {
        ...(opts.body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Sem conexão com o servidor. Verifique sua internet e tente de novo.');
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token && data?.error?.code !== 'INVALID_CREDENTIALS') useAuth.getState().logout();
    throw new ApiError(res.status, data?.error?.code ?? 'ERROR', data?.error?.message ?? 'Algo deu errado.');
  }
  // qualquer escrita que desbloqueia conquistas avisa na hora, em qualquer tela
  const fresh = (data as { newAchievements?: { title: string }[] } | null)?.newAchievements;
  if (Array.isArray(fresh)) for (const a of fresh) useToasts.getState().push('achievement', `Conquista desbloqueada: ${a.title}`);
  // XP ganho em qualquer escrita: avisa na hora e atualiza o nível/moedas do cabeçalho
  const gain = (data as { gain?: { xp: number; level: number; title: string; leveledUp: boolean } } | null)?.gain;
  if (gain && gain.xp > 0) {
    const t = useToasts.getState();
    t.push('success', `+${gain.xp} XP`);
    if (gain.leveledUp) t.push('achievement', `Subiu para o nível ${gain.level} · ${gain.title}!`);
    void queryClient.invalidateQueries({ queryKey: ['game'] });
  }
  return data as T;
}
