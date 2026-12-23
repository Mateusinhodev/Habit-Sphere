/** Personagem do avatar: cada peça é um número (índice na lista). O código salvo é "pele-cabelo-corCabelo-olhos-boca-barba-roupa-corRoupa-acessório". */
export const PARTS = ['skin', 'hair', 'hairColor', 'eyes', 'mouth', 'beard', 'outfit', 'outfitColor', 'accessory'] as const;
export type Part = (typeof PARTS)[number];
export type Look = Record<Part, number>;

export const SKIN = ['#FDE0CB', '#F6C9A0', '#E3A878', '#C98A5B', '#A66A3F', '#7C4A28', '#573219', '#3B2212'];
export const HAIR_COLORS = ['#1B1B1F', '#4A2C14', '#8A5A2B', '#E3C063', '#B5472A', '#A9A9B3', '#F1F1F1', '#3B82F6', '#EC4899', '#22C55E', '#8B5CF6'];
export const OUTFIT_COLORS = ['#DC2626', '#EA580C', '#EAB308', '#16A34A', '#0D9488', '#2563EB', '#7C3AED', '#DB2777', '#475569', '#1F2937'];

export const NAMES: Record<Part, string[]> = {
  skin: ['Pele 1', 'Pele 2', 'Pele 3', 'Pele 4', 'Pele 5', 'Pele 6', 'Pele 7', 'Pele 8'],
  hair: ['Careca', 'Curto', 'Longo', 'Coque', 'Cacheado', 'Moicano', 'Chanel', 'Tranças'],
  hairColor: ['Preto', 'Castanho', 'Castanho claro', 'Loiro', 'Ruivo', 'Grisalho', 'Branco', 'Azul', 'Rosa', 'Verde', 'Roxo'],
  eyes: ['Atentos', 'Felizes', 'Sonolentos', 'Brilhantes', 'Piscando'],
  mouth: ['Sorriso', 'Sorriso aberto', 'Sério', 'Sorriso de lado', 'Língua de fora'],
  beard: ['Sem barba', 'Bigode', 'Cavanhaque', 'Barba cheia'],
  outfit: ['Aventureiro', 'Guerreiro', 'Mago', 'Arqueiro', 'Monge', 'Cientista', 'Atleta', 'Ninja'],
  outfitColor: ['Vermelho', 'Laranja', 'Amarelo', 'Verde', 'Turquesa', 'Azul', 'Roxo', 'Rosa', 'Cinza', 'Preto'],
  accessory: ['Nenhum', 'Óculos', 'Óculos escuros', 'Chapéu de mago', 'Coroa', 'Fones', 'Bandana', 'Elmo'],
};

export const COUNTS: Record<Part, number> = Object.fromEntries(PARTS.map((p) => [p, NAMES[p].length])) as Record<Part, number>;

export const LABELS: Record<Part, string> = {
  skin: 'Pele', hair: 'Cabelo', hairColor: 'Cor do cabelo', eyes: 'Olhos', mouth: 'Boca', beard: 'Barba', outfit: 'Classe e roupa', outfitColor: 'Cor da roupa', accessory: 'Acessório',
};

export const DEFAULT_LOOK: Look = { skin: 2, hair: 1, hairColor: 1, eyes: 0, mouth: 0, beard: 0, outfit: 0, outfitColor: 5, accessory: 0 };

export const encodeLook = (l: Look) => PARTS.map((p) => l[p]).join('-');

/** Lê o código salvo; números fora da faixa voltam para dentro dela, então nunca quebra. */
export function decodeLook(code: string | null | undefined): Look {
  if (!code) return DEFAULT_LOOK;
  const nums = code.split('-').map(Number);
  const look = { ...DEFAULT_LOOK };
  PARTS.forEach((p, i) => {
    const n = nums[i];
    if (Number.isInteger(n) && n >= 0) look[p] = n % COUNTS[p];
  });
  return look;
}

export function randomLook(rnd: () => number = Math.random): Look {
  return Object.fromEntries(PARTS.map((p) => [p, Math.floor(rnd() * COUNTS[p])])) as Look;
}

/** Mistura a cor com preto (amount > 0) ou branco (amount < 0), para sombras e realces. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const to = amount >= 0 ? 0 : 255;
  const a = Math.abs(amount);
  const ch = (v: number) => Math.round(v + (to - v) * a);
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}
