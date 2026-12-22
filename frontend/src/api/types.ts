export type ColorKey = 'coral' | 'teal' | 'violet' | 'sky' | 'pink' | 'mint' | 'gold' | 'orange';

export interface User {
  id: number;
  name: string;
  email: string;
  timezone: string;
}

/** Alvo de um cronômetro ou registro manual: um hábito (com meta) ou uma atividade avulsa. */
export type Target = { kind: 'habit' | 'activity'; id: number };

/** Área da vida (Estudo, Saúde, Esportes…): cada uma vira uma esfera no universo. */
export interface AreaInput {
  name: string;
  color: ColorKey;
  icon: string;
}

export interface Area extends AreaInput {
  id: number;
  habitCount: number;
  activityCount: number;
}

export interface HabitInput {
  name: string;
  areaId: number;
  icon: string;
  minMinutes: number;
  weekdays: number[];
  /** horários do dia ('HH:MM'); a quantidade é o número de vezes ao dia. Vazio = sem horário */
  times: string[];
}

export interface Habit extends HabitInput {
  id: number;
  areaName: string;
  /** cor herdada da área */
  color: ColorKey;
  createdAt: string;
}

export interface ActivityInput {
  name: string;
  areaId: number;
  icon: string;
}

export interface Activity extends ActivityInput {
  id: number;
  areaName: string;
  color: ColorKey;
}

export type HabitStatus = 'done' | 'running' | 'partial' | 'pending' | 'rest';

export interface DashboardHabit {
  id: number;
  name: string;
  areaId: number;
  areaName: string;
  color: ColorKey;
  icon: string;
  minMinutes: number;
  weekdays: number[];
  times: string[];
  /** vezes praticadas hoje (sessões com pelo menos 1 min) */
  timesDone: number;
  scheduledToday: boolean;
  seconds: number;
  goalSeconds: number;
  progress: number;
  status: HabitStatus;
  running: boolean;
  streak: number;
}

export interface DashboardActivity {
  id: number;
  name: string;
  icon: string;
  areaId: number;
  areaName: string;
  color: ColorKey;
  seconds: number;
  running: boolean;
}

export interface Dashboard {
  date: string;
  streak: { current: number; best: number };
  summary: {
    scheduled: number;
    completed: number;
    pending: number;
    inProgress: number;
    totalSeconds: number;
    completionPercent: number;
  };
  habits: DashboardHabit[];
  activities: DashboardActivity[];
  activeSession: { kind: 'habit' | 'activity'; id: number; startedAt: string } | null;
}

export interface UniverseArea {
  id: number;
  name: string;
  color: ColorKey;
  icon: string;
  size: number;
  score: number;
  trend: 'growing' | 'steady' | 'shrinking';
  /** dias seguidos com atividade na área */
  streak: number;
  bestStreak: number;
  activeDays: number;
  totalSeconds: number;
  share: number;
  todayProgress: number;
  idleDays: number;
  habits: { id: number; name: string; icon: string; totalSeconds: number; streak: number }[];
  activities: { id: number; name: string; icon: string; totalSeconds: number }[];
}

export interface Universe {
  date: string;
  areas: UniverseArea[];
}

export type ReportPeriod = 'daily' | 'weekly' | 'monthly';

export interface ReportHabit {
  id: number;
  name: string;
  color: ColorKey;
  icon: string;
  totalSeconds: number;
  completedDays: number;
  scheduledDays: number;
  completionRate: number | null;
  currentStreak: number;
  bestStreak: number;
}

export interface ReportArea {
  id: number;
  name: string;
  color: ColorKey;
  icon: string;
  totalSeconds: number;
}

export interface ReportActivity {
  id: number;
  name: string;
  icon: string;
  areaId: number;
  color: ColorKey;
  totalSeconds: number;
}

export interface Report {
  period: ReportPeriod;
  today: string;
  from: string;
  to: string;
  totals: { totalSeconds: number; completionRate: number | null; currentStreak: number; bestStreak: number };
  habits: ReportHabit[];
  areas: ReportArea[];
  activities: ReportActivity[];
  byDay: { day: string; seconds: number }[];
  byWeekday: { weekday: number; seconds: number }[];
  mostConsistent: number[];
  leastExecuted: number[];
}

export interface Achievement {
  code: string;
  title: string;
  description: string;
  icon: string;
  target: number;
  unit: string;
  value: number;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface RecordResult {
  kind: Target['kind'];
  id: number;
  addedSeconds: number;
  totalSeconds: number;
  goalSeconds: number;
  completed: boolean;
  justCompleted: boolean;
  newAchievements: Achievement[];
}

export type TodoKind = 'personal' | 'home' | 'work';

export interface TodoItem {
  id: number;
  title: string;
  /** nome do trabalho (só na lista Trabalho) */
  tag: string | null;
  dueDay: string | null;
  /** dias até o prazo: 0 = hoje, negativo = atrasada, null = sem prazo */
  daysUntil: number | null;
  overdue: boolean;
}

export interface TodoList {
  id: number;
  kind: TodoKind;
  name: string;
  hidden: boolean;
  items: TodoItem[];
  doneToday: TodoItem[];
  pending: number;
  overdue: number;
}

export interface Todos {
  date: string;
  lists: TodoList[];
}
