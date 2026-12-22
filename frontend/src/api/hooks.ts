import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToasts } from '../store/toast';
import { api, ApiError } from './client';
import type {
  Achievement,
  Activity,
  ActivityInput,
  Area,
  AreaInput,
  Dashboard,
  Habit,
  HabitInput,
  RecordResult,
  Report,
  ReportPeriod,
  Target,
  Todos,
  Universe,
} from './types';

export const useDashboard = () =>
  useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('/dashboard'), refetchInterval: 60_000 });

export const useUniverse = () => useQuery({ queryKey: ['universe'], queryFn: () => api<Universe>('/universe') });

export const useReport = (period: ReportPeriod, date?: string) =>
  useQuery({
    queryKey: ['reports', period, date ?? 'now'],
    queryFn: () => api<Report>(`/reports?period=${period}${date ? `&date=${date}` : ''}`),
    placeholderData: (prev) => prev,
  });

export const useAchievements = () =>
  useQuery({ queryKey: ['achievements'], queryFn: () => api<{ achievements: Achievement[] }>('/achievements') });

export const useAreas = () => useQuery({ queryKey: ['areas'], queryFn: () => api<{ areas: Area[] }>('/areas') });

export const useHabits = () => useQuery({ queryKey: ['habits'], queryFn: () => api<{ habits: Habit[] }>('/habits') });

function useRefresh() {
  const qc = useQueryClient();
  return () => Promise.all(['dashboard', 'universe', 'reports', 'achievements', 'habits', 'areas'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
}

function useOnError() {
  const push = useToasts((s) => s.push);
  return (err: unknown) => push('error', err instanceof ApiError ? err.message : 'Algo deu errado. Tente novamente.');
}

function useAnnounce() {
  const push = useToasts((s) => s.push);
  return (r: RecordResult, habitName?: string) => {
    if (r.justCompleted) push('success', `${habitName ?? 'Hábito'} concluído hoje.`);
    for (const a of r.newAchievements) push('achievement', `Conquista desbloqueada: ${a.title}`);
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
      push('success', 'Atividade excluída.');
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
