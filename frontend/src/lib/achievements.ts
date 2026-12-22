import type { Achievement, AchievementCategory } from '../api/types';

export const CATEGORIES: { key: AchievementCategory; label: string; hint: string; icon: string }[] = [
  { key: 'constancy', label: 'Constância', hint: 'Sequências, conclusões e semanas perfeitas', icon: 'flame' },
  { key: 'dedication', label: 'Dedicação', hint: 'Horas investidas e uso do cronômetro', icon: 'hourglass' },
  { key: 'balance', label: 'Equilíbrio', hint: 'Variedade de hábitos, áreas e hobbies', icon: 'heart' },
  { key: 'wellbeing', label: 'Bem-estar', hint: 'Água e sono', icon: 'water' },
  { key: 'todos', label: 'Afazeres', hint: 'Tarefas concluídas e no prazo', icon: 'check' },
  { key: 'missions', label: 'Missões de 2027', hint: 'Missões, níveis e áreas dominadas', icon: 'crown' },
  { key: 'health', label: 'Saúde e foco', hint: 'Medicamentos, vitaminas e tempo de tela', icon: 'pill' },
];

export interface CategoryGroup {
  key: AchievementCategory;
  label: string;
  hint: string;
  icon: string;
  items: Achievement[];
  unlocked: number;
}

/** Agrupa por categoria. Dentro de cada uma, as conquistas já obtidas vêm por último e as mais próximas de sair, primeiro. */
export function groupAchievements(list: Achievement[]): CategoryGroup[] {
  return CATEGORIES.map((c) => {
    const items = list.filter((a) => a.category === c.key);
    const open = items.filter((a) => !a.unlocked).sort((a, b) => b.value / b.target - a.value / a.target || a.target - b.target);
    const done = items.filter((a) => a.unlocked).sort((a, b) => (b.unlockedAt ?? '').localeCompare(a.unlockedAt ?? ''));
    return { ...c, items: [...open, ...done], unlocked: done.length };
  }).filter((g) => g.items.length > 0);
}

/** As próximas conquistas a bater: as não desbloqueadas com maior progresso. */
export function nextUp(list: Achievement[], n = 3): Achievement[] {
  return list
    .filter((a) => !a.unlocked && a.value > 0)
    .sort((a, b) => b.value / b.target - a.value / a.target)
    .slice(0, n);
}
