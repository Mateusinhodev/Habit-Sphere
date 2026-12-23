export type AchievementCategory = 'constancy' | 'dedication' | 'balance' | 'wellbeing' | 'todos' | 'missions' | 'health';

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
  /** tempo total em hábitos e hobbies (segundos) */
  totalSeconds: number;
  hobbySeconds: number;
  /** maior tempo investido em um único dia (segundos) */
  maxDaySeconds: number;
  /** dias com qualquer tempo registrado */
  activeDays: number;
  /** maior sequência de dias com 100% dos hábitos agendados */
  overallBestStreak: number;
  habitCount: number;
  hobbyCount: number;
  /** áreas da vida diferentes com tempo registrado */
  areasWithTime: number;
  waterGoalDays: number;
  waterBestStreak: number;
  waterTotalMl: number;
  sleepNights: number;
  sleepGoalNights: number;
  sleepBestStreak: number;
  todosDone: number;
  todosOnTime: number;
  maxTodosInDay: number;
  missionsDone: number;
  mainDone: number;
  /** XP ganho só com missões cumpridas (100 por principal, 30 por secundária) */
  missionXp: number;
  /** áreas com 3+ missões e todas cumpridas */
  areasCompleted: number;
  /** doses de medicamentos e vitaminas marcadas como tomadas */
  dosesTaken: number;
  /** maior sequência de dias com todas as doses tomadas */
  medPerfectBest: number;
  screenLogDays: number;
  screenUnderDays: number;
  screenUnderBest: number;
}

export const emptyAchievementStats = (): AchievementStats => ({
  bestStreak: 0, maxHabitSeconds: 0, perfectWeeks: 0, timerCompletedDays: 0, totalCompletedDays: 0,
  totalSeconds: 0, hobbySeconds: 0, maxDaySeconds: 0, activeDays: 0, overallBestStreak: 0, habitCount: 0, hobbyCount: 0, areasWithTime: 0,
  waterGoalDays: 0, waterBestStreak: 0, waterTotalMl: 0, sleepNights: 0, sleepGoalNights: 0, sleepBestStreak: 0,
  todosDone: 0, todosOnTime: 0, maxTodosInDay: 0, missionsDone: 0, mainDone: 0, missionXp: 0, areasCompleted: 0,
  dosesTaken: 0, medPerfectBest: 0, screenLogDays: 0, screenUnderDays: 0, screenUnderBest: 0,
});

export interface AchievementDef {
  code: string;
  category: AchievementCategory;
  title: string;
  description: string;
  icon: string;
  target: number;
  unit: string;
  value: (s: AchievementStats) => number;
}

type Tier = [code: string, target: number, title: string, description: string, icon: string];

/** Gera uma "trilha" de conquistas do mesmo tipo, com metas crescentes. */
function track(category: AchievementCategory, unit: string, value: (s: AchievementStats) => number, tiers: Tier[]): AchievementDef[] {
  return tiers.map(([code, target, title, description, icon]) => ({ code, category, title, description, icon, target, unit, value }));
}

const hours = (sec: number) => Math.floor(sec / 3600);

export const ACHIEVEMENTS: AchievementDef[] = [
  // ----- Constância: sequências de um hábito, conclusões e semanas perfeitas
  ...track('constancy', 'dias', (s) => s.bestStreak, [
    ['streak_3', 3, 'Pegando o ritmo', 'Mantenha um hábito por 3 dias seguidos.', 'sprout'],
    ['streak_7', 7, 'Primeira semana consecutiva', 'Mantenha um hábito por 7 dias seguidos.', 'flame'],
    ['streak_14', 14, 'Duas semanas firmes', 'Mantenha um hábito por 14 dias seguidos.', 'flame'],
    ['streak_30', 30, 'Trinta dias sem interrupções', 'Mantenha um hábito por 30 dias seguidos.', 'trophy'],
    ['streak_60', 60, 'Dois meses de disciplina', 'Mantenha um hábito por 60 dias seguidos.', 'shield'],
    ['streak_100', 100, 'Centenário', 'Mantenha um hábito por 100 dias seguidos.', 'award'],
    ['streak_365', 365, 'Um ano inteiro', 'Mantenha um hábito por 365 dias seguidos: o ano todo de 2027.', 'crown'],
  ]),
  ...track('constancy', 'dias', (s) => s.totalCompletedDays, [
    ['first_completion', 1, 'Primeiro passo', 'Conclua um hábito pela primeira vez.', 'sprout'],
    ['completed_10', 10, 'Dez dias de foco', 'Some 10 conclusões de hábito.', 'check'],
    ['completed_50', 50, 'Cinquenta conclusões', 'Some 50 conclusões de hábito.', 'done'],
    ['completed_100', 100, 'Cem conclusões', 'Some 100 conclusões de hábito.', 'star'],
    ['completed_250', 250, 'Duzentas e cinquenta', 'Some 250 conclusões de hábito.', 'award'],
    ['completed_500', 500, 'Meio milhar', 'Some 500 conclusões de hábito.', 'trophy'],
  ]),
  ...track('constancy', 'semanas', (s) => s.perfectWeeks, [
    ['perfect_week', 1, 'Semana perfeita', 'Conclua todos os hábitos agendados de uma semana (seg–dom).', 'star'],
    ['perfect_weeks_4', 4, 'Mês impecável', 'Faça 4 semanas perfeitas.', 'sparkles'],
    ['perfect_weeks_12', 12, 'Trimestre de ouro', 'Faça 12 semanas perfeitas.', 'crown'],
  ]),
  ...track('constancy', 'dias', (s) => s.overallBestStreak, [
    ['overall_3', 3, 'Dias perfeitos', 'Conclua 100% dos hábitos agendados por 3 dias seguidos.', 'flame'],
    ['overall_7', 7, 'Semana de 100%', 'Conclua 100% dos hábitos agendados por 7 dias seguidos.', 'flame'],
    ['overall_30', 30, 'Mês de 100%', 'Conclua 100% dos hábitos agendados por 30 dias seguidos.', 'trophy'],
  ]),

  // ----- Dedicação: horas investidas e uso do cronômetro
  ...track('dedication', 'h', (s) => hours(s.maxHabitSeconds), [
    ['hours_10', 10, 'Dez horas num hábito', 'Acumule 10 horas em um único hábito.', 'hourglass'],
    ['hours_50', 50, 'Cinquenta horas de dedicação', 'Acumule 50 horas em um único hábito.', 'hourglass'],
    ['hours_100', 100, 'Cem horas de prática', 'Acumule 100 horas em um único hábito.', 'brain'],
    ['hours_250', 250, 'Duzentas e cinquenta horas', 'Acumule 250 horas em um único hábito.', 'school'],
    ['hours_500', 500, 'Quinhentas horas de maestria', 'Acumule 500 horas em um único hábito.', 'crown'],
  ]),
  ...track('dedication', 'h', (s) => hours(s.totalSeconds), [
    ['total_100', 100, 'Cem horas em você', 'Some 100 horas entre todos os hábitos e hobbies.', 'clock'],
    ['total_500', 500, 'Quinhentas horas em você', 'Some 500 horas entre todos os hábitos e hobbies.', 'clock'],
    ['total_1000', 1000, 'Mil horas', 'Some 1000 horas entre todos os hábitos e hobbies.', 'award'],
  ]),
  ...track('dedication', 'h', (s) => hours(s.maxDaySeconds), [
    ['day_3h', 3, 'Dia de foco', 'Invista 3 horas em um único dia.', 'target'],
    ['day_6h', 6, 'Dia de maratona', 'Invista 6 horas em um único dia.', 'sparkles'],
  ]),
  ...track('dedication', 'dias', (s) => s.activeDays, [
    ['active_30', 30, 'Presença constante', 'Registre tempo em 30 dias diferentes.', 'clock'],
    ['active_100', 100, 'Cem dias de ação', 'Registre tempo em 100 dias diferentes.', 'star'],
    ['active_250', 250, 'Quase todo dia', 'Registre tempo em 250 dias diferentes.', 'crown'],
  ]),
  ...track('dedication', 'sessões', (s) => s.timerCompletedDays, [
    ['timer_10', 10, 'Cronometrista', 'Conclua 10 dias de hábito usando o cronômetro.', 'timer'],
    ['timer_100', 100, 'Mestre do cronômetro', 'Conclua 100 dias de hábito usando o cronômetro.', 'timer'],
    ['timer_300', 300, 'Relógio suíço', 'Conclua 300 dias de hábito usando o cronômetro.', 'alarm'],
  ]),

  // ----- Equilíbrio: variedade de hábitos, áreas e hobbies
  ...track('balance', 'hábitos', (s) => s.habitCount, [
    ['habits_3', 3, 'Rotina montada', 'Tenha 3 hábitos ativos.', 'check'],
    ['habits_6', 6, 'Rotina completa', 'Tenha 6 hábitos ativos.', 'done'],
  ]),
  ...track('balance', 'áreas', (s) => s.areasWithTime, [
    ['areas_3', 3, 'Vida em equilíbrio', 'Invista tempo em 3 áreas da vida diferentes.', 'heart'],
    ['areas_5', 5, 'Universo completo', 'Invista tempo em 5 áreas da vida diferentes.', 'sparkles'],
  ]),
  ...track('balance', 'hobbies', (s) => s.hobbyCount, [
    ['hobbies_1', 1, 'Tempo para si', 'Cadastre seu primeiro hobby.', 'game'],
    ['hobbies_3', 3, 'Vários interesses', 'Cadastre 3 hobbies.', 'music'],
  ]),
  ...track('balance', 'h', (s) => hours(s.hobbySeconds), [
    ['hobby_hours_20', 20, 'Diversão também conta', 'Dedique 20 horas aos seus hobbies.', 'party'],
    ['hobby_hours_100', 100, 'Hobby de verdade', 'Dedique 100 horas aos seus hobbies.', 'trophy'],
  ]),

  // ----- Bem-estar: água e sono
  ...track('wellbeing', 'dias', (s) => s.waterGoalDays, [
    ['water_1', 1, 'Hidratado', 'Bata a meta de água em um dia.', 'water'],
    ['water_7', 7, 'Semana hidratada', 'Bata a meta de água em 7 dias.', 'water'],
    ['water_30', 30, 'Mês bem hidratado', 'Bata a meta de água em 30 dias.', 'water'],
    ['water_100', 100, 'Rio que não seca', 'Bata a meta de água em 100 dias.', 'award'],
  ]),
  ...track('wellbeing', 'dias', (s) => s.waterBestStreak, [
    ['water_streak_7', 7, 'Sete dias de água', 'Bata a meta de água por 7 dias seguidos.', 'flame'],
    ['water_streak_21', 21, 'Hábito da água', 'Bata a meta de água por 21 dias seguidos.', 'flame'],
  ]),
  ...track('wellbeing', 'L', (s) => Math.floor(s.waterTotalMl / 1000), [
    ['water_liters_100', 100, 'Cem litros', 'Beba 100 litros de água registrados.', 'water'],
    ['water_liters_500', 500, 'Meia tonelada', 'Beba 500 litros de água registrados.', 'water'],
  ]),
  ...track('wellbeing', 'noites', (s) => s.sleepNights, [
    ['sleep_log_7', 7, 'Diário do sono', 'Registre 7 noites de sono.', 'bed'],
    ['sleep_log_30', 30, 'Mês de sono acompanhado', 'Registre 30 noites de sono.', 'bed'],
  ]),
  ...track('wellbeing', 'noites', (s) => s.sleepGoalNights, [
    ['sleep_goal_7', 7, 'Sono em dia', 'Cumpra a meta de sono em 7 noites.', 'sleep'],
    ['sleep_goal_30', 30, 'Dorminhoco exemplar', 'Cumpra a meta de sono em 30 noites.', 'sleep'],
    ['sleep_goal_100', 100, 'Descanso de campeão', 'Cumpra a meta de sono em 100 noites.', 'crown'],
  ]),
  ...track('wellbeing', 'noites', (s) => s.sleepBestStreak, [
    ['sleep_streak_7', 7, 'Semana de sono perfeito', 'Cumpra a meta de sono por 7 noites seguidas.', 'sunrise'],
  ]),

  // ----- Afazeres
  ...track('todos', 'afazeres', (s) => s.todosDone, [
    ['todo_1', 1, 'Mãos à obra', 'Conclua seu primeiro afazer.', 'check'],
    ['todo_10', 10, 'Dez a menos', 'Conclua 10 afazeres.', 'done'],
    ['todo_50', 50, 'Cinquenta riscados', 'Conclua 50 afazeres.', 'done'],
    ['todo_100', 100, 'Centena produtiva', 'Conclua 100 afazeres.', 'star'],
    ['todo_250', 250, 'Máquina de resolver', 'Conclua 250 afazeres.', 'trophy'],
  ]),
  ...track('todos', 'afazeres', (s) => s.todosOnTime, [
    ['todo_ontime_25', 25, 'Pontual', 'Conclua 25 afazeres dentro do prazo.', 'alarm'],
    ['todo_ontime_100', 100, 'Sempre no prazo', 'Conclua 100 afazeres dentro do prazo.', 'shield'],
  ]),
  ...track('todos', 'afazeres', (s) => s.maxTodosInDay, [
    ['todo_day_5', 5, 'Dia produtivo', 'Conclua 5 afazeres em um único dia.', 'sparkles'],
    ['todo_day_10', 10, 'Faxina geral', 'Conclua 10 afazeres em um único dia.', 'party'],
  ]),

  // ----- Missões de 2027
  ...track('missions', 'missões', (s) => s.missionsDone, [
    ['mission_1', 1, 'Primeira missão', 'Cumpra sua primeira missão.', 'scroll'],
    ['mission_5', 5, 'Aventureiro em ação', 'Cumpra 5 missões.', 'scroll'],
    ['mission_10', 10, 'Dez missões', 'Cumpra 10 missões.', 'scroll'],
    ['mission_25', 25, 'Veterano de missões', 'Cumpra 25 missões.', 'shield'],
    ['mission_50', 50, 'Cinquenta missões', 'Cumpra 50 missões.', 'award'],
  ]),
  ...track('missions', 'missões', (s) => s.mainDone, [
    ['main_1', 1, 'Grande conquista', 'Cumpra uma missão principal.', 'crown'],
    ['main_3', 3, 'Três grandes feitos', 'Cumpra 3 missões principais.', 'crown'],
    ['main_5', 5, 'Lenda do ano', 'Cumpra 5 missões principais.', 'trophy'],
  ]),
  ...track('missions', 'XP', (s) => s.missionXp, [
    ['level_2', 150, 'Caçador de missões', 'Ganhe 150 XP cumprindo missões.', 'sprout'],
    ['level_4', 450, 'Veterano de missões', 'Ganhe 450 XP cumprindo missões.', 'shield'],
    ['level_6', 750, 'Lenda das missões', 'Ganhe 750 XP cumprindo missões.', 'crown'],
  ]),
  ...track('missions', 'áreas', (s) => s.areasCompleted, [
    ['area_complete_1', 1, 'Área dominada', 'Cumpra todas as missões de uma área (mínimo de 3).', 'target'],
    ['area_complete_3', 3, 'Mestre de várias áreas', 'Domine 3 áreas cumprindo todas as suas missões.', 'sparkles'],
  ]),


  // ----- Saúde e foco: medicamentos, vitaminas e tempo de tela
  ...track('health', 'doses', (s) => s.dosesTaken, [
    ['dose_1', 1, 'Primeira dose', 'Marque sua primeira dose de medicamento ou vitamina.', 'pill'],
    ['dose_30', 30, 'Cuidado em dia', 'Marque 30 doses como tomadas.', 'pill'],
    ['dose_100', 100, 'Cem doses', 'Marque 100 doses como tomadas.', 'pill'],
    ['dose_365', 365, 'Disciplina de saúde', 'Marque 365 doses como tomadas.', 'shield'],
  ]),
  ...track('health', 'dias', (s) => s.medPerfectBest, [
    ['med_streak_7', 7, 'Semana sem esquecer', 'Tome todas as doses por 7 dias seguidos.', 'check'],
    ['med_streak_30', 30, 'Mês sem esquecer', 'Tome todas as doses por 30 dias seguidos.', 'star'],
    ['med_streak_90', 90, 'Trimestre sem falhas', 'Tome todas as doses por 90 dias seguidos.', 'crown'],
  ]),
  ...track('health', 'dias', (s) => s.screenLogDays, [
    ['screen_log_7', 7, 'De olho na tela', 'Registre o tempo de tela em 7 dias.', 'phone'],
    ['screen_log_30', 30, 'Mês de tela acompanhado', 'Registre o tempo de tela em 30 dias.', 'phone'],
  ]),
  ...track('health', 'dias', (s) => s.screenUnderDays, [
    ['screen_under_7', 7, 'Celular sob controle', 'Fique dentro da meta de tela em 7 dias.', 'target'],
    ['screen_under_30', 30, 'Foco de verdade', 'Fique dentro da meta de tela em 30 dias.', 'target'],
    ['screen_under_100', 100, 'Mestre do foco', 'Fique dentro da meta de tela em 100 dias.', 'trophy'],
  ]),
  ...track('health', 'dias', (s) => s.screenUnderBest, [
    ['screen_streak_7', 7, 'Semana desconectada', 'Fique dentro da meta de tela por 7 dias seguidos.', 'sunrise'],
    ['screen_streak_21', 21, 'Novo hábito digital', 'Fique dentro da meta de tela por 21 dias seguidos.', 'flame'],
  ]),
];

export interface AchievementProgress {
  code: string;
  category: AchievementCategory;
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
      category: def.category,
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
