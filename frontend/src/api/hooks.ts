import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../store/auth';
import { useToasts } from '../store/toast';
import { api, ApiError } from './client';
import type {
  Achievement,
  MedDay,
  MedHistory,
  MedInput,
  MedList,
  ScreenData,
  ScreenInput,
  Activity,
  ActivityInput,
  Area,
  AreaInput,
  Dashboard,
  Overview,
  PlayerProfile,
  Redemption,
  Reward,
  RewardInput,
  Shop,
  ReportQuery,
  Scorecard,
  Habit,
  HabitInput,
  RecordResult,
  Report,
  ReportPeriod,
  GoalInput,
  GoalsData,
  SleepData,
  Settings,
  SettingsInput,
  User,
  ColorKey,
  Target,
  Todos,
  WaterData,
  Universe,
} from './types';

export const useDashboard = () =>
  useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('/dashboard'), refetchInterval: 60_000 });

export const useUniverse = () => useQuery({ queryKey: ['universe'], queryFn: () => api<Universe>('/universe') });

const reportQs = (q: ReportQuery) => {
  const p = new URLSearchParams({ period: q.period });
  if (q.period === 'custom') {
    if (q.from) p.set('from', q.from);
    if (q.to) p.set('to', q.to);
  } else if (q.date) p.set('date', q.date);
  return p.toString();
};

export const useReport = (query: ReportQuery, enabled = true) =>
  useQuery({
    queryKey: ['reports', 'habits', query],
    queryFn: () => api<Report>(`/reports?${reportQs(query)}`),
    placeholderData: (prev) => prev,
    enabled,
  });

/** Sono, água, afazeres, missões e horários do período, já comparados com o anterior. */
export const useOverview = (query: ReportQuery, enabled = true) =>
  useQuery({
    queryKey: ['reports', 'overview', query],
    queryFn: () => api<Overview>(`/reports/overview?${reportQs(query)}`),
    placeholderData: (prev) => prev,
    enabled,
    refetchOnMount: 'always',
  });

export const useScorecard = () => useQuery({ queryKey: ['reports', 'scorecard'], queryFn: () => api<Scorecard>('/reports/scorecard'), refetchOnMount: 'always' });

export const useAchievements = () =>
  useQuery({ queryKey: ['achievements'], queryFn: () => api<{ achievements: Achievement[] }>('/achievements') });

export const useActivities = () => useQuery({ queryKey: ['activities'], queryFn: () => api<{ activities: Activity[] }>('/activities') });
export const useAreas = () => useQuery({ queryKey: ['areas'], queryFn: () => api<{ areas: Area[] }>('/areas') });

export const useHabits = () => useQuery({ queryKey: ['habits'], queryFn: () => api<{ habits: Habit[] }>('/habits') });

function useRefresh() {
  const qc = useQueryClient();
  return () => Promise.all(['dashboard', 'universe', 'reports', 'achievements', 'game', 'habits', 'areas', 'goals', 'activities'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
}

function useOnError() {
  const push = useToasts((s) => s.push);
  return (err: unknown) => push('error', err instanceof ApiError ? err.message : 'Algo deu errado. Tente novamente.');
}

function useAnnounce() {
  const push = useToasts((s) => s.push);
  return (r: RecordResult, habitName?: string) => {
    if (r.justCompleted) push('success', `${habitName ?? 'Hábito'} concluído hoje.`);
  };
}

const basePath = (t: Target) => (t.kind === 'habit' ? `/habits/${t.id}` : `/activities/${t.id}`);

export function useStartTimer() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (t: Target) => api(`${basePath(t)}/timer/start`, { method: 'POST' }),
    onSuccess: refresh,
    onError: useOnError(),
  });
}

export function useStopTimer() {
  const refresh = useRefresh();
  const announce = useAnnounce();
  return useMutation({
    mutationFn: (v: Target & { name?: string }) =>
      api<RecordResult>(`${basePath(v)}/timer/stop`, { method: 'POST' }).then((r) => ({ r, name: v.name })),
    onSuccess: ({ r, name }) => {
      announce(r, name);
      return refresh();
    },
    onError: useOnError(),
  });
}

export function useAddManual() {
  const refresh = useRefresh();
  const announce = useAnnounce();
  const push = useToasts((s) => s.push);
  return useMutation({
    mutationFn: (v: Target & { name?: string; startedAt: string; endedAt: string }) =>
      api<RecordResult>(`${basePath(v)}/manual`, { method: 'POST', body: { startedAt: v.startedAt, endedAt: v.endedAt } }).then((r) => ({ r, name: v.name })),
    onSuccess: ({ r, name }) => {
      if (!r.justCompleted) push('success', 'Tempo registrado.');
      announce(r, name);
      return refresh();
    },
  });
}

export function useSaveHabit() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (v: { id?: number; input: HabitInput }) =>
      v.id
        ? api<{ habit: Habit }>(`/habits/${v.id}`, { method: 'PATCH', body: v.input })
        : api<{ habit: Habit }>('/habits', { method: 'POST', body: v.input }),
    onSuccess: refresh,
  });
}

export function useDeleteHabit() {
  const refresh = useRefresh();
  const push = useToasts((s) => s.push);
  return useMutation({
    mutationFn: (id: number) => api(`/habits/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      push('success', 'Hábito excluído.');
      return refresh();
    },
    onError: useOnError(),
  });
}

export function useSaveActivity() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (v: { id?: number; input: ActivityInput }) =>
      v.id
        ? api<{ activity: Activity }>(`/activities/${v.id}`, { method: 'PATCH', body: v.input })
        : api<{ activity: Activity }>('/activities', { method: 'POST', body: v.input }),
    onSuccess: refresh,
  });
}

export function useDeleteActivity() {
  const refresh = useRefresh();
  const push = useToasts((s) => s.push);
  return useMutation({
    mutationFn: (id: number) => api(`/activities/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      push('success', 'Hobby excluído.');
      return refresh();
    },
    onError: useOnError(),
  });
}

export function useSaveArea() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (v: { id?: number; input: AreaInput }) =>
      v.id
        ? api<{ area: Area }>(`/areas/${v.id}`, { method: 'PATCH', body: v.input })
        : api<{ area: Area }>('/areas', { method: 'POST', body: v.input }),
    onSuccess: refresh,
  });
}

export function useDeleteArea() {
  const refresh = useRefresh();
  const push = useToasts((s) => s.push);
  return useMutation({
    mutationFn: (id: number) => api(`/areas/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      push('success', 'Área excluída.');
      return refresh();
    },
  });
}

// ---------- afazeres ----------
export const useTodos = () => useQuery({ queryKey: ['todos'], queryFn: () => api<Todos>('/todos'), refetchInterval: 60_000 });

/** Todas as rotas de /todos respondem com o estado completo das listas. */
export function useTodoAction<V>(request: (v: V) => { path: string; method: string; body?: unknown }) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: V) => {
      const r = request(v);
      return api<Todos>(r.path, { method: r.method, body: r.body });
    },
    onSuccess: (data) => qc.setQueryData(['todos'], data),
    onError: useOnError(),
  });
}

// ---------- rotina: metas, sono e água ----------
export const useSettings = () => useQuery({ queryKey: ['settings'], queryFn: () => api<Settings>('/settings') });
export const useSleep = () => useQuery({ queryKey: ['sleep'], queryFn: () => api<SleepData>('/sleep') });
export const useWater = () => useQuery({ queryKey: ['water'], queryFn: () => api<WaterData>('/water') });

export function useSaveSettings() {
  const qc = useQueryClient();
  const push = useToasts((s) => s.push);
  return useMutation({
    mutationFn: (input: SettingsInput) => api<Settings>('/settings', { method: 'PATCH', body: input }),
    onSuccess: (data) => {
      qc.setQueryData(['settings'], data);
      // a meta de sono e a de água alteram os resumos
      qc.invalidateQueries({ queryKey: ['sleep'] });
      qc.invalidateQueries({ queryKey: ['water'] });
      push('success', 'Metas salvas.');
    },
    onError: useOnError(),
  });
}

export function useSaveSleep() {
  const qc = useQueryClient();
  const push = useToasts((s) => s.push);
  return useMutation({
    mutationFn: (v: { sleptAt: string; wokeAt: string }) => api<SleepData>('/sleep', { method: 'PUT', body: v }),
    onSuccess: (data) => {
      qc.setQueryData(['sleep'], data);
      push('success', 'Sono registrado.');
    },
    onError: useOnError(),
  });
}

export function useDeleteSleep() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<SleepData>(`/sleep/${id}`, { method: 'DELETE' }),
    onSuccess: (data) => qc.setQueryData(['sleep'], data),
    onError: useOnError(),
  });
}

export function useAddWater() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ml: number) => api<WaterData>('/water', { method: 'POST', body: { ml } }),
    onSuccess: (data) => qc.setQueryData(['water'], data),
    onError: useOnError(),
  });
}

export function useDeleteWater() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<WaterData>(`/water/${id}`, { method: 'DELETE' }),
    onSuccess: (data) => qc.setQueryData(['water'], data),
    onError: useOnError(),
  });
}

// ---------- metas do ano ----------
export const useGoals = () => useQuery({ queryKey: ['goals'], queryFn: () => api<GoalsData>('/goals') });

export function useSaveGoal() {
  const qc = useQueryClient();
  const push = useToasts((s) => s.push);
  return useMutation({
    mutationFn: (v: { id?: number; input: Partial<GoalInput> & { done?: boolean } }) =>
      v.id ? api<GoalsData>(`/goals/${v.id}`, { method: 'PATCH', body: v.input }) : api<GoalsData>('/goals', { method: 'POST', body: v.input }),
    onSuccess: (data, v) => {
      qc.setQueryData(['goals'], data);
      qc.invalidateQueries({ queryKey: ['areas'] });
      if (v.input.done === true) {
        const kind = data.goals.find((g) => g.id === v.id)?.kind;
        push('achievement', `Missão cumprida!${kind === 'main' ? ' +100 XP' : kind === 'side' ? ' +30 XP' : ''}`);
      }
    },
  });
}

export function useDeleteGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<GoalsData>(`/goals/${id}`, { method: 'DELETE' }),
    onSuccess: (data) => qc.setQueryData(['goals'], data),
    onError: useOnError(),
  });
}

// ----- jogador e loja de recompensas
export const useProfile = () => useQuery({ queryKey: ['game', 'profile'], queryFn: () => api<PlayerProfile>('/game/profile'), refetchOnMount: 'always' });
export const useShop = () => useQuery({ queryKey: ['game', 'shop'], queryFn: () => api<Shop>('/game/rewards'), refetchOnMount: 'always' });

function useGameMutation<V, R = unknown>(fn: (v: V) => Promise<R>, okMsg?: string) {
  const qc = useQueryClient();
  const push = useToasts((s) => s.push);
  const onError = useOnError();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      if (okMsg) push('success', okMsg);
      return qc.invalidateQueries({ queryKey: ['game'] });
    },
    onError,
  });
}

export const useSaveReward = () =>
  useGameMutation((v: { id?: number; input: RewardInput }) =>
    v.id ? api<{ reward: Reward }>(`/game/rewards/${v.id}`, { method: 'PATCH', body: v.input }) : api<{ reward: Reward }>('/game/rewards', { method: 'POST', body: v.input }),
  );
export const useDeleteReward = () => useGameMutation((id: number) => api(`/game/rewards/${id}`, { method: 'DELETE' }), 'Recompensa removida.');
export const useRedeem = () => useGameMutation((r: Reward) => api<{ id: number; coins: number }>(`/game/rewards/${r.id}/redeem`, { method: 'POST' }).then((x) => ({ ...x, name: r.name })));
export const useUseRedemption = () => useGameMutation((r: Redemption) => api(`/game/redemptions/${r.id}/use`, { method: 'POST' }), 'Aproveite!');
export const useRefundRedemption = () => useGameMutation((r: Redemption) => api(`/game/redemptions/${r.id}`, { method: 'DELETE' }), 'Resgate desfeito: as moedas voltaram.');

// ---------- saúde: medicamentos e tempo de tela ----------
export const useMeds = () => useQuery({ queryKey: ['meds'], queryFn: () => api<MedList>('/meds') });
export const useMedDay = (date?: string) => useQuery({ queryKey: ['meds', 'day', date ?? 'today'], queryFn: () => api<MedDay>(`/meds/today${date ? `?date=${date}` : ''}`), refetchInterval: 60_000 });
export const useMedHistory = (days = 30) => useQuery({ queryKey: ['meds', 'history', days], queryFn: () => api<MedHistory>(`/meds/history?days=${days}`) });
export const useScreen = (days = 30) => useQuery({ queryKey: ['screen', days], queryFn: () => api<ScreenData>(`/screen?days=${days}`) });

/** Qualquer mudança em doses ou cadastro atualiza lista, dia e histórico. */
const refreshMeds = (qc: ReturnType<typeof useQueryClient>) => qc.invalidateQueries({ queryKey: ['meds'] });

export function useSaveMed() {
  const qc = useQueryClient();
  const push = useToasts((s) => s.push);
  return useMutation({
    mutationFn: (v: { id?: number; input: MedInput }) => (v.id ? api<unknown>(`/meds/${v.id}`, { method: 'PATCH', body: v.input }) : api<unknown>('/meds', { method: 'POST', body: v.input })),
    onSuccess: (_d, v) => {
      refreshMeds(qc);
      push('success', v.id ? 'Medicamento atualizado.' : 'Medicamento cadastrado.');
    },
    onError: useOnError(),
  });
}

export function useDeleteMed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<null>(`/meds/${id}`, { method: 'DELETE' }),
    onSuccess: () => refreshMeds(qc),
    onError: useOnError(),
  });
}

export function useDose() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { medId: number; slot: number; status: 'taken' | 'skipped' | null; day?: string }) =>
      v.status
        ? api<MedDay>(`/meds/${v.medId}/doses`, { method: 'POST', body: { slot: v.slot, status: v.status, day: v.day } })
        : api<MedDay>(`/meds/${v.medId}/doses?slot=${v.slot}${v.day ? `&day=${v.day}` : ''}`, { method: 'DELETE' }),
    onSuccess: () => refreshMeds(qc),
    onError: useOnError(),
  });
}

export function useSaveScreen() {
  const qc = useQueryClient();
  const push = useToasts((s) => s.push);
  return useMutation({
    mutationFn: (input: ScreenInput) => api<ScreenData>('/screen', { method: 'PUT', body: input }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['screen'] });
      push('success', 'Tempo de tela salvo.');
    },
    onError: useOnError(),
  });
}

export function useDeleteScreen() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (day: string) => api<ScreenData>(`/screen/${day}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['screen'] }),
    onError: useOnError(),
  });
}

// ---------- conta ----------
export function useUpdateProfile() {
  const qc = useQueryClient();
  const push = useToasts((s) => s.push);
  return useMutation({
    mutationFn: (input: { name?: string; timezone?: string; avatarColor?: ColorKey | null; avatarIcon?: string | null; avatarPhoto?: null }) => api<{ token: string; user: User }>('/auth/me', { method: 'PATCH', body: input }),
    onSuccess: (data) => {
      useAuth.getState().setSession(data.token, data.user);
      qc.invalidateQueries(); // o fuso muda o que é "hoje" em todas as telas
      push('success', 'Perfil atualizado.');
    },
    onError: useOnError(),
  });
}

/** Envia ou remove a foto do avatar. O token não muda: só o usuário guardado. */
function usePhotoMutation<V>(fn: (v: V) => Promise<{ user: User }>, okMsg: string) {
  const push = useToasts((s) => s.push);
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      const { token, setSession } = useAuth.getState();
      if (token) setSession(token, data.user);
      push('success', okMsg);
    },
    onError: useOnError(),
  });
}
export const useSavePhoto = () => usePhotoMutation((photo: string) => api<{ user: User }>('/auth/photo', { method: 'PUT', body: { photo } }), 'Foto atualizada.');
export const useRemovePhoto = () => usePhotoMutation((_: void) => api<{ user: User }>('/auth/photo', { method: 'DELETE' }), 'Foto removida.');

export function useChangePassword() {
  const push = useToasts((s) => s.push);
  return useMutation({
    mutationFn: (input: { currentPassword: string; newPassword: string }) => api<{ ok: true; token: string }>('/auth/password', { method: 'POST', body: input }),
    onSuccess: (data) => {
      const { user, setSession } = useAuth.getState();
      if (user) setSession(data.token, user); // este aparelho continua conectado; os outros saem
      push('success', 'Senha alterada. Os outros aparelhos foram desconectados.');
    },
  });
}

export function useChangeEmail() {
  const push = useToasts((s) => s.push);
  return useMutation({
    mutationFn: (input: { email: string; password: string }) => api<{ user: User }>('/auth/email', { method: 'PATCH', body: input }),
    onSuccess: (data) => {
      const { token, setSession } = useAuth.getState();
      if (token) setSession(token, data.user);
      push('success', 'E-mail alterado.');
    },
  });
}

export function useLogoutAll() {
  const push = useToasts((s) => s.push);
  return useMutation({
    mutationFn: () => api<{ token: string }>('/auth/logout-all', { method: 'POST', body: {} }),
    onSuccess: (data) => {
      const { user, setSession } = useAuth.getState();
      if (user) setSession(data.token, user);
      push('success', 'Todos os outros aparelhos foram desconectados.');
    },
    onError: useOnError(),
  });
}

export const useDeleteAccount = () => useMutation({ mutationFn: (password: string) => api<null>('/auth/account', { method: 'DELETE', body: { password } }) });
