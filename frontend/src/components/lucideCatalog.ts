import type { LucideIcon } from 'lucide-react';

/** Prefixo das chaves da biblioteca completa no banco: lucide:graduation-cap. */
export const LUCIDE_PREFIX = 'lucide:';

export const isLucideKey = (raw: string) => raw.startsWith(LUCIDE_PREFIX);

/** GraduationCap -> graduation-cap (mesma regra que o seletor usa para gravar). */
export const toKebab = (pascal: string) => pascal.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

export interface Catalog {
  names: string[];
  get: (kebab: string) => LucideIcon | undefined;
}

let loading: Promise<Catalog> | null = null;
let ready: Catalog | null = null;

/** Carrega os ~2.200 ícones só quando alguém usa um ícone fora da lista clássica (arquivo separado no build). */
export function loadCatalog(): Promise<Catalog> {
  loading ??= import('lucide-react/icons/index' as string).then((m: Record<string, unknown>) => {
    const map = new Map<string, LucideIcon>();
    for (const [pascal, cmp] of Object.entries(m)) if (/^[A-Z]/.test(pascal) && typeof cmp === 'object') map.set(toKebab(pascal), cmp as LucideIcon);
    ready = { names: [...map.keys()].sort(), get: (k) => map.get(k) };
    return ready;
  });
  return loading;
}

export const catalogIfReady = () => ready;
