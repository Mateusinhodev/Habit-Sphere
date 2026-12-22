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

/** Cor para TEXTO e ícones sobre o fundo do tema: no claro escurece o tom para manter contraste (fundo e bordas usam a cor pura). */
export const tone = (hex: string) => `color-mix(in srgb, ${hex} var(--text-mix, 100%), #000)`;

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

export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
