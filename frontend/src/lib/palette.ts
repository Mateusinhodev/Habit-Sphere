import type { ColorKey } from '../api/types';

export const COLORS: Record<ColorKey, string> = {
  coral: '#FF6B6B',
  teal: '#4ECDC4',
  violet: '#A78BFA',
  sky: '#60A5FA',
  pink: '#F97BA0',
  mint: '#6EE7B7',
  gold: '#F2B84B',
  orange: '#FB923C',
};

export const COLOR_KEYS = Object.keys(COLORS) as ColorKey[];

export const COLOR_NAMES: Record<ColorKey, string> = {
  coral: 'Coral',
  teal: 'Turquesa',
  violet: 'Violeta',
  sky: 'Azul',
  pink: 'Rosa',
  mint: 'Menta',
  gold: 'Dourado',
  orange: 'Laranja',
};

export const ICONS = [
  '📖', '🧠', '📚', '🗣️', '💻', '🎓', '✍️', '🎨',
  '🏋️', '🧘', '🏃', '💧', '🍎', '💤', '🩺', '🌿',
  '⚽', '🏐', '🏓', '🏊', '🚴', '🥊', '🎾', '🏀',
  '🎮', '🎬', '🎸', '🎲', '📺', '🎧', '💼', '💰',
];

export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
