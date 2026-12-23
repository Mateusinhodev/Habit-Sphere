export type NamedColor = 'coral' | 'teal' | 'violet' | 'sky' | 'pink' | 'mint' | 'gold' | 'orange';
/** Nome da paleta clássica ou qualquer cor hexadecimal (#rrggbb) escolhida pelo usuário. */
export type ColorKey = NamedColor | `#${string}`;

export interface User {
  id: number;
  name: string;
  email: string;
  timezone: string;
  avatarColor: ColorKey | null;
  avatarIcon: string | null;
  /** foto do avatar (data URL JPEG/PNG/WebP), quando existir */
  avatarPhoto: string | null;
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
  /** segundos da sessão em andamento (0 se parado) */
  sessionSeconds: number;
  /** últimos 14 dias (o último é hoje), um caractere por dia: d, m, o, p */
  recent: string;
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

export type ReportPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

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
  /** um caractere por dia do período: d concluído, m perdido, o sem agenda, p hoje pendente, f futuro */
  calendar: string;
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

export type AchievementCategory = 'constancy' | 'dedication' | 'balance' | 'wellbeing' | 'todos' | 'missions' | 'health';

export interface Achievement {
  code: string;
  category: AchievementCategory;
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

// ---------- rotina: metas, sono e água ----------
export interface Settings {
  wakeTime: string;
  bedTime: string;
  waterGoalMl: number;
  screenGoalMin: number;
  sleepGoalMinutes: number;
}

export interface SettingsInput {
  wakeTime?: string;
  bedTime?: string;
  waterGoalMl?: number;
  screenGoalMin?: number;
}

export interface Night {
  id: number;
  /** dia (local) em que a pessoa acordou */
  day: string;
  sleptAt: string;
  wokeAt: string;
  minutes: number;
  /** minutos em relação à meta de dormir (positivo = dormiu mais tarde) */
  bedDelta: number;
  /** minutos em relação à meta de acordar (positivo = acordou mais tarde) */
  wakeDelta: number;
  metGoal: boolean;
}

export interface SleepData {
  today: string;
  goal: { wakeTime: string; bedTime: string; minutes: number };
  nights: Night[];
  summary: {
    nights: number;
    avgMinutes: number | null;
    avgBedDelta: number | null;
    avgWakeDelta: number | null;
    metGoal: number;
    debtMinutes: number;
  };
}

export interface WaterData {
  day: string;
  goalMl: number;
  totalMl: number;
  remainingMl: number;
  entries: { id: number; ml: number; at: string }[];
  week: { day: string; ml: number }[];
}

// ---------- metas do ano ----------
export type MissionKind = 'main' | 'side';

export interface Goal {
  id: number;
  areaId: number;
  /** missão principal a que esta secundária pertence (null = não ligada) */
  parentId: number | null;
  /** hobby a que esta secundária se liga (null = não ligada) */
  activityId: number | null;
  title: string;
  notes: string | null;
  kind: MissionKind;
  dueDay: string | null;
  done: boolean;
  doneAt: string | null;
  createdAt: string;
}

export interface GoalInput {
  title: string;
  areaId: number;
  kind: MissionKind;
  notes?: string | null;
  dueDay?: string | null;
  parentId?: number | null;
  activityId?: number | null;
}

export interface GoalsData {
  year: number;
  goals: Goal[];
  summary: { total: number; done: number; percent: number; byKind: Record<MissionKind, { total: number; done: number }> };
}

export interface RangeSummary {
  days: number;
  habits: { scheduled: number; completed: number; rate: number | null; seconds: number };
  hobbiesSeconds: number;
  slots: { planned: number; done: number; onTime: number; avgDelayMinutes: number | null };
  sleep: { nights: number; avgMinutes: number | null; metGoal: number; debtMinutes: number; avgBedDelta: number | null; avgWakeDelta: number | null; goalMinutes: number };
  water: { days: number; loggedDays: number; daysMet: number; avgMl: number; totalMl: number; goalMl: number };
  todos: { done: number; onTime: number; late: number; overdueOpen: number; byList: { kind: string; done: number }[] };
  missions: { done: number; main: number; side: number; xp: number };
}

export interface DayPoint {
  day: string;
  future: boolean;
  scheduled: number;
  completed: number;
  seconds: number;
  waterMl: number;
  sleepMinutes: number | null;
  todosDone: number;
  missionsDone: number;
}

export interface Overview {
  today: string;
  from: string;
  to: string;
  previous: { from: string; to: string } | null;
  summary: RangeSummary;
  previousSummary: RangeSummary | null;
  days: DayPoint[];
  doneMissions: { id: number; title: string; kind: MissionKind; areaId: number; day: string }[];
  slotsByHabit: { id: number; name: string; icon: string; color: ColorKey; planned: number; done: number; onTime: number; avgDelayMinutes: number | null }[];
  year: { total: number; done: number; byKind: Record<MissionKind, { total: number; done: number }> };
}

export interface Scorecard {
  today: string;
  ranges: Record<'day' | 'week' | 'month', { from: string; to: string; summary: RangeSummary }>;
}

export interface ReportQuery {
  period: ReportPeriod;
  date?: string;
  from?: string;
  to?: string;
}

export interface PlayerProfile {
  level: number;
  title: string;
  xp: number;
  into: number;
  span: number;
  nextTitle: string | null;
  coins: number;
  spent: number;
  today: number;
  week: number;
  last14: { day: string; xp: number }[];
  byKind: { kind: string; label: string; xp: number; count: number }[];
  rules: { kind: string; label: string; hint: string; xp: number }[];
  recent: { day: string; kind: string; label: string; xp: number; count: number }[];
}

export interface Reward {
  id: number;
  name: string;
  icon: string;
  cost: number;
  notes: string | null;
}

export interface RewardInput {
  name: string;
  icon: string;
  cost: number;
  notes?: string | null;
}

export interface Redemption {
  id: number;
  rewardId: number | null;
  name: string;
  icon: string;
  cost: number;
  createdAt: string;
  usedAt: string | null;
}

export interface Shop {
  coins: number;
  max: number;
  rewards: Reward[];
  redemptions: Redemption[];
}

// ---------- saúde: medicamentos, vitaminas e tempo de tela ----------
export type MedKind = 'medicine' | 'vitamin' | 'supplement';
export type DoseState = 'taken' | 'skipped' | 'late' | 'due' | 'upcoming';

export interface Med {
  id: number;
  name: string;
  kind: MedKind;
  dose: string | null;
  times: string[];
  weekdays: number[];
  startDay: string;
  endDay: string | null;
  stock: number | null;
  notes: string | null;
  icon: string;
  color: ColorKey;
  active: boolean;
  ended: boolean;
  /** dias que o estoque ainda dura (null = sem controle ou dura até o fim do tratamento) */
  stockDays: number | null;
}

export interface MedList {
  today: string;
  max: number;
  meds: Med[];
}

export interface MedInput {
  name: string;
  kind: MedKind;
  dose: string | null;
  times: string[];
  weekdays: number[];
  startDay?: string;
  endDay: string | null;
  stock: number | null;
  notes: string | null;
  icon: string;
  color: ColorKey;
}

export interface DoseItem {
  medId: number;
  name: string;
  kind: MedKind;
  dose: string | null;
  icon: string;
  color: ColorKey;
  notes: string | null;
  slot: number;
  time: string;
  total: number;
  state: DoseState;
  takenAt: string | null;
}

export interface MedDay {
  date: string;
  today: string;
  doses: DoseItem[];
  summary: { scheduled: number; taken: number; skipped: number; pending: number; late: number };
  next: DoseItem | null;
}

export interface MedHistory {
  from: string;
  to: string;
  today: string;
  days: { day: string; scheduled: number; taken: number; skipped: number }[];
  perMed: { medId: number; name: string; icon: string; color: ColorKey; scheduled: number; taken: number; rate: number | null }[];
  summary: { scheduled: number; taken: number; rate: number | null };
  streak: { best: number; current: number };
}

export interface ScreenApp {
  name: string;
  minutes: number;
}

export interface ScreenLog {
  day: string;
  minutes: number;
  pickups: number | null;
  apps: ScreenApp[];
  goalMin: number;
  under: boolean;
}

export interface ScreenData {
  today: string;
  goalMinutes: number;
  from: string;
  to: string;
  days: string[];
  logs: ScreenLog[];
  summary: {
    logged: number;
    avg7: number | null;
    avgPeriod: number | null;
    underDays: number;
    underRate: number | null;
    best: { day: string; minutes: number } | null;
    worst: { day: string; minutes: number } | null;
    streak: { best: number; current: number };
    topApps: ScreenApp[];
  };
}

export interface ScreenInput {
  day?: string;
  minutes: number;
  pickups: number | null;
  apps: ScreenApp[] | null;
}
