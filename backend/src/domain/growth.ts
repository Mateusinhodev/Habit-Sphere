export interface GrowthInput {
  daysCompleted: number;
  streak: number;
  totalSeconds: number;
  /** 0..1 — dias concluídos / dias agendados nas últimas 4 semanas */
  frequency: number;
  /** 0..1 — fatia do tempo registrada com o cronômetro nativo */
  timerShare: number;
  /** dias agendados perdidos desde a última conclusão (folgas não contam) */
  missedDays: number;
}

export interface GrowthResult {
  score: number;
  /** 0..1 — usado pelo frontend para definir o raio da esfera */
  size: number;
  /** 1 = sem perda; menor que 1 = hábito negligenciado encolhendo */
  decay: number;
}

/** Score no qual a esfera atinge metade do tamanho máximo. */
export const SIZE_HALF_POINT = 30;
/** Dias de tolerância antes de a esfera começar a encolher. */
export const DECAY_GRACE_DAYS = 2;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function growth(input: GrowthInput): GrowthResult {
  const hours = input.totalSeconds / 3600;
  // raiz quadrada: o começo rende rápido, a curva suaviza com o tempo
  const raw =
    3 * Math.sqrt(input.daysCompleted) + 4 * Math.sqrt(hours) + 2.5 * Math.sqrt(input.streak);
  const consistency = 0.6 + 0.4 * clamp01(input.frequency);
  const timerBonus = 1 + 0.1 * clamp01(input.timerShare);
  const idle = Math.max(0, input.missedDays - DECAY_GRACE_DAYS);
  const decay = Math.max(0.4, 1 - 0.04 * idle);
  const score = raw * consistency * timerBonus * decay;
  return { score, size: score / (score + SIZE_HALF_POINT), decay };
}
