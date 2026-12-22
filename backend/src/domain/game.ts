/** Regras da gamificação: quanto vale cada ação, como o XP vira nível e título. Tudo aqui é puro e testável. */

export type XpKind = 'habit_day' | 'hobby_day' | 'perfect_day' | 'water_day' | 'sleep_night' | 'todo' | 'mission_main' | 'mission_side' | 'achievement' | 'dose' | 'screen_day';

export const XP_VALUES: Record<XpKind, number> = {
  habit_day: 15, // cada hábito concluído em um dia
  hobby_day: 8, // cada hobby com 10+ minutos em um dia
  perfect_day: 25, // bônus: todos os hábitos agendados do dia concluídos
  water_day: 8, // meta de água batida
  sleep_night: 8, // meta de sono cumprida
  todo: 8, // afazer concluído (metade se for depois do prazo)
  mission_main: 100,
  mission_side: 30,
  achievement: 50,
  dose: 3, // cada dose de medicamento ou vitamina tomada
  screen_day: 10, // dia com o tempo de tela dentro da meta
};

export const KIND_LABELS: Record<XpKind, string> = {
  habit_day: 'Hábitos concluídos',
  hobby_day: 'Hobbies',
  perfect_day: 'Dias perfeitos',
  water_day: 'Meta de água',
  sleep_night: 'Meta de sono',
  todo: 'Afazeres',
  mission_main: 'Missões principais',
  mission_side: 'Missões secundárias',
  achievement: 'Conquistas',
  dose: 'Doses tomadas',
  screen_day: 'Tempo de tela na meta',
};

export const KIND_HINTS: Record<XpKind, string> = {
  habit_day: 'por hábito concluído no dia',
  hobby_day: 'por hobby com 10+ minutos no dia',
  perfect_day: 'bônus por dia com todos os hábitos concluídos',
  water_day: 'por dia com a meta de água batida',
  sleep_night: 'por noite com a meta de sono cumprida',
  todo: 'por afazer concluído (metade se atrasado; até 6 por dia)',
  mission_main: 'por missão principal cumprida',
  mission_side: 'por missão secundária cumprida',
  achievement: 'por conquista desbloqueada',
  dose: 'por dose de medicamento ou vitamina tomada',
  screen_day: 'por dia com o tempo de tela dentro da meta',
};

/** Máximo de afazeres que rendem XP por dia (evita criar tarefas só para fechar). */
export const TODO_XP_PER_DAY = 6;
/** Minutos mínimos de um hobby no dia para render XP. */
export const HOBBY_MIN_SECONDS = 600;

/** XP total necessário para ALCANÇAR o nível L: 50·L·(L−1) → 100, 300, 600, 1000… */
export const xpToReach = (level: number) => 50 * level * (level - 1);

export const TITLES: { from: number; title: string }[] = [
  { from: 1, title: 'Novato' },
  { from: 5, title: 'Aprendiz' },
  { from: 10, title: 'Aventureiro' },
  { from: 15, title: 'Veterano' },
  { from: 20, title: 'Herói' },
  { from: 30, title: 'Lenda' },
  { from: 45, title: 'Mestre da Esfera' },
];

export const titleFor = (level: number) => [...TITLES].reverse().find((t) => level >= t.from)!.title;

export interface LevelInfo {
  level: number;
  title: string;
  xp: number;
  /** XP acumulado dentro do nível atual */
  into: number;
  /** XP que o nível atual exige para o próximo */
  span: number;
  nextTitle: string | null;
}

export function levelInfo(xp: number): LevelInfo {
  const total = Math.max(0, Math.floor(xp));
  let level = 1;
  while (xpToReach(level + 1) <= total) level += 1;
  const next = TITLES.find((t) => t.from > level);
  return { level, title: titleFor(level), xp: total, into: total - xpToReach(level), span: xpToReach(level + 1) - xpToReach(level), nextTitle: next ? next.title : null };
}
