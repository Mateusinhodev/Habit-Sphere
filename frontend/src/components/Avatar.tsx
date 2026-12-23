import type { User } from '../api/types';
import { COLORS } from '../lib/palette';
import { Icon } from './Icon';

/** Avatar do usuário: a foto, ou o ícone escolhido, ou a inicial do nome, sobre a cor escolhida (ou o violeta padrão). */
export function Avatar({ user, size = 36 }: { user: Pick<User, 'name' | 'avatarColor' | 'avatarIcon' | 'avatarPhoto'>; size?: number }) {
  if (user.avatarPhoto) return <img src={user.avatarPhoto} alt="" aria-hidden width={size} height={size} style={{ width: size, height: size }} className="shrink-0 rounded-full object-cover ring-2 ring-gold/70" />;
  const initial = user.name.trim().charAt(0).toLocaleUpperCase('pt-BR') || '?';
  const bg = user.avatarColor ? { background: `linear-gradient(135deg, ${COLORS[user.avatarColor]}, color-mix(in srgb, ${COLORS[user.avatarColor]} 55%, #000))` } : undefined;
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.42, ...bg }}
      className={`flex shrink-0 items-center justify-center rounded-full font-display font-bold text-white ring-2 ring-gold/70 ${user.avatarColor ? '' : 'bg-gradient-to-br from-violet to-[#4a2fb0]'}`}
    >
      {user.avatarIcon ? <Icon name={user.avatarIcon} size={size * 0.5} /> : initial}
    </span>
  );
}
