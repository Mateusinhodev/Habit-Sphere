import type { ColorKey, NamedColor } from '../api/types';

const NAMED: Record<NamedColor, string> = {
  coral: '#FF6B6B',
  teal: '#4ECDC4',
  violet: '#A78BFA',
  sky: '#60A5FA',
  pink: '#F97BA0',
  mint: '#6EE7B7',
  gold: '#F2B84B',
  orange: '#FB923C',
};

const HEX = /^#[0-9a-fA-F]{6}$/;
export const isHexColor = (v: string) => HEX.test(v);

/** Converte a chave salva (nome clássico ou #rrggbb) em cor CSS. Valores desconhecidos viram violeta. */
export const colorOf = (key: string): string => (key in NAMED ? NAMED[key as NamedColor] : HEX.test(key) ? key : NAMED.violet);

/** COLORS[x] funciona com os nomes clássicos e com qualquer cor hexadecimal. */
export const COLORS = new Proxy(NAMED as Record<string, string>, {
  get: (target, key) => (typeof key === 'string' ? colorOf(key) : target[key as never]),
}) as Record<ColorKey, string>;

/** Cor para TEXTO e ícones sobre o fundo do tema: no claro escurece o tom para manter contraste (fundo e bordas usam a cor pura). */
export const tone = (hex: string) => `color-mix(in srgb, ${hex} var(--text-mix, 100%), #000)`;

/** Paleta clássica (as 8 cores iniciais). */
export const COLOR_KEYS = Object.keys(NAMED) as NamedColor[];

export const COLOR_NAMES: Record<NamedColor, string> = {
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

function hslToHex(h: number, s: number, l: number): string {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * c).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

const HUES: [number, string][] = [
  [0, 'Vermelho'], [14, 'Coral'], [28, 'Laranja'], [42, 'Âmbar'], [52, 'Amarelo'], [75, 'Lima'], [110, 'Verde'], [150, 'Esmeralda'],
  [172, 'Turquesa'], [190, 'Ciano'], [208, 'Céu'], [222, 'Azul'], [245, 'Índigo'], [265, 'Violeta'], [285, 'Roxo'], [310, 'Magenta'], [335, 'Rosa'], [350, 'Carmim'],
];
const SHADES: [number, number, string][] = [[78, 85, 'claro'], [64, 80, 'vivo'], [50, 72, 'médio'], [36, 65, 'escuro']];

export interface Swatch { hex: string; name: string }

/** ~80 cores: 18 matizes em 4 tons, mais cinzas e neutros. */
export const SWATCHES: Swatch[] = [
  ...SHADES.flatMap(([l, s, tomName]) => HUES.map(([h, name]) => ({ hex: hslToHex(h, s, l), name: `${name} ${tomName}` }))),
  ...[
    ['#F8FAFC', 'Branco gelo'], ['#CBD5E1', 'Cinza claro'], ['#94A3B8', 'Cinza'], ['#64748B', 'Cinza azulado'], ['#475569', 'Grafite'], ['#1E293B', 'Chumbo'],
    ['#D6B58B', 'Areia'], ['#A47551', 'Caramelo'], ['#7C4A2D', 'Marrom'], ['#F2B84B', 'Ouro'],
  ].map(([hex, name]) => ({ hex, name })),
];
