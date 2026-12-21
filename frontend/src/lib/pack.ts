export interface PackItem {
  id: number;
  r: number;
  /** largura estimada do rótulo abaixo da esfera */
  labelW?: number;
}
export interface Placed extends PackItem {
  x: number;
  y: number;
}

const LABEL_TOP = 12; // distância entre a borda da esfera e o topo do rótulo
const LABEL_H = 22;

/** O retângulo do rótulo de `a` colide com a esfera `b`? */
function labelHitsCircle(a: Placed, b: Placed, pad: number): boolean {
  const w = (a.labelW ?? 0) / 2 + pad;
  const top = a.y + a.r + LABEL_TOP - pad;
  const bottom = a.y + a.r + LABEL_TOP + LABEL_H + pad;
  const nx = Math.max(a.x - w, Math.min(b.x, a.x + w));
  const ny = Math.max(top, Math.min(b.y, bottom));
  return Math.hypot(b.x - nx, b.y - ny) < b.r + 10; // 10 = anel de progresso
}

/**
 * Posiciona círculos (e seus rótulos) sem sobreposição, em espiral a partir do centro.
 * Determinístico: o mesmo conjunto de tamanhos sempre gera o mesmo layout,
 * então o universo não "pula" a cada atualização.
 */
export function packCircles(items: PackItem[], width: number, height: number, gap = 34): Placed[] {
  const placed: Placed[] = [];
  const sorted = [...items].sort((a, b) => b.r - a.r || a.id - b.id);
  const labelSpace = LABEL_TOP + LABEL_H + 4;

  for (const item of sorted) {
    let pos: Placed | null = null;
    for (let step = 0; step < 8000 && !pos; step++) {
      const angle = step * 0.45;
      const rho = Math.sqrt(step) * 9;
      const wide = width >= height; // a espiral acompanha o formato do canvas
      const x = width / 2 + Math.cos(angle) * rho * (wide ? 1.7 : 0.8);
      const y = (height - labelSpace) / 2 + Math.sin(angle) * rho * (wide ? 0.9 : 1.5);
      const c: Placed = { ...item, x, y };
      const inside = x - c.r >= 14 && x + c.r <= width - 14 && y - c.r >= 14 && y + c.r + labelSpace <= height - 4 && x - (c.labelW ?? 0) / 2 >= 6 && x + (c.labelW ?? 0) / 2 <= width - 6;
      if (!inside) continue;
      const free = placed.every((p) => Math.hypot(p.x - x, p.y - y) >= p.r + c.r + gap && !labelHitsCircle(c, p, 4) && !labelHitsCircle(p, c, 4));
      if (free) pos = c;
    }
    // sem espaço: encolhe até caber (não deve ocorrer com até 10 hábitos)
    if (!pos) return packCircles(items.map((i) => ({ ...i, r: i.r * 0.92 })), width, height, gap);
    placed.push(pos);
  }
  return placed;
}
