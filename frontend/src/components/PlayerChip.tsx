import { Link } from 'react-router-dom';
import { useProfile } from '../api/hooks';
import { Icon } from './Icon';

/** Nível e moedas no cabeçalho; leva para a página do jogador. */
export function PlayerChip() {
  const { data } = useProfile();
  if (!data) return null;
  return (
    <Link to="/jogador" className="flex items-center gap-2.5 rounded-xl border border-line bg-panel px-3 py-1.5 hover:border-gold/50" title={`${data.title} · ${data.into}/${data.span} XP para o próximo nível`} aria-label={`Nível ${data.level}, ${data.coins} moedas. Abrir página do jogador`}>
      <span className="font-display text-sm font-bold text-gold">Nv {data.level}</span>
      <span className="hidden h-1.5 w-12 overflow-hidden rounded-full bg-panel2 sm:block" aria-hidden><span className="block h-full rounded-full bg-gold" style={{ width: `${(data.into / data.span) * 100}%` }} /></span>
      <span className="flex items-center gap-1 font-mono text-xs text-muted"><Icon name="coins" size={14} className="text-gold" />{data.coins.toLocaleString('pt-BR')}</span>
    </Link>
  );
}
