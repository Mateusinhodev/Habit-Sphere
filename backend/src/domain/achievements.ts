export interface AchievementStats {
  /** maior sequência histórica entre os hábitos */
  bestStreak: number;
  /** maior tempo acumulado (segundos) em um único hábito */
  maxHabitSeconds: number;
  /** semanas (seg–dom) com todos os dias agendados concluídos */
  perfectWeeks: number;
  /** dias concluídos que usaram o cronômetro */
  timerCompletedDays: number;
  totalCompletedDays: number;
}

export interface AchievementDef {
  code: string;
  title: string;
  description: string;
  icon: string;
  target: number;
  unit: string;
  value: (s: AchievementStats) => number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    code: 'first_completion',
    title: 'Primeiro passo',
    description: 'Conclua um hábito pela primeira vez.',
    icon: '🌱',
    target: 1,
    unit: 'dia',
    value: (s) => s.totalCompletedDays,
  },
  {
    code: 'streak_7',
    title: 'Primeira semana consecutiva',
    description: 'Mantenha um hábito por 7 dias seguidos.',
    icon: '🔥',
    target: 7,
    unit: 'dias',
    value: (s) => s.bestStreak,
  },
  {
    code: 'streak_30',
    title: 'Trinta dias sem interrupções',
    description: 'Mantenha um hábito por 30 dias seguidos.',
    icon: '🏆',
    target: 30,
    unit: 'dias',
    value: (s) => s.bestStreak,
  },
  {
    code: 'hours_50',
    title: 'Cinquenta horas de dedicação',
    description: 'Acumule 50 horas em um único hábito.',
    icon: '⏳',
    target: 50,
    unit: 'h',
    value: (s) => Math.floor(s.maxHabitSeconds / 3600),
  },
  {
    code: 'perfect_week',
    title: 'Semana perfeita',
    description: 'Conclua todos os hábitos agendados de uma semana (seg–dom).',
    icon: '🌟',
    target: 1,
    unit: 'semana',
    value: (s) => s.perfectWeeks,
  },
  {
    code: 'timer_100',
    title: 'Mestre do cronômetro',
    description: 'Conclua 100 dias de hábito usando o cronômetro.',
    icon: '⏱️',
    target: 100,
    unit: 'sessões',
    value: (s) => s.timerCompletedDays,
  },
];

export interface AchievementProgress {
  code: string;
  title: string;
  description: string;
  icon: string;
  target: number;
  unit: string;
  value: number;
  unlocked: boolean;
}

export function evaluateAchievements(stats: AchievementStats): AchievementProgress[] {
  return ACHIEVEMENTS.map((def) => {
    const raw = def.value(stats);
    return {
      code: def.code,
      title: def.title,
      description: def.description,
      icon: def.icon,
      target: def.target,
      unit: def.unit,
      value: Math.min(raw, def.target),
      unlocked: raw >= def.target,
    };
  });
}
