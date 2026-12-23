/** 4500 -> "1h 15min"; 90 -> "1min"; 20 -> "20s" */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return m ? `${h}h ${String(m).padStart(2, '0')}min` : `${h}h`;
  if (m > 0) return `${m}min`;
  return `${s}s`;
}

/** Relógio do cronômetro: 3725 -> "1:02:05"; 65 -> "01:05" */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

/** "2026-12-21" -> "21 dez" */
export function shortDate(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');
}

export function longDate(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

export const pct = (n: number | null) => (n === null ? '—' : `${Math.round(n * 100)}%`);

/** Minutos de cada vez: a meta diária é (minutos por vez × vezes ao dia). */
export const perTimeMinutes = (totalMinutes: number, timesPerDay: number) => Math.max(1, Math.round(totalMinutes / Math.max(1, timesPerDay)));

/** Hábitos em ordem de horário: pelo primeiro horário do dia; sem horário vão para o fim. */
export function byTime<T extends { name: string; times: string[] }>(list: T[]): T[] {
  return [...list].sort((a, b) => (a.times[0] ?? '99:99').localeCompare(b.times[0] ?? '99:99') || a.name.localeCompare(b.name, 'pt-BR'));
}

/** Ano da frase "Busque o seu auge em ...": o ano corrente, mas a partir de 1º de dezembro já convida para o próximo. */
export const peakYear = (d: Date = new Date()): number => d.getFullYear() + (d.getMonth() === 11 ? 1 : 0);
