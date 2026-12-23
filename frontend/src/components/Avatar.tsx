import type { User } from '../api/types';
import { COLORS } from '../lib/palette';
import { CharacterAvatar } from './CharacterAvatar';
import { Icon } from './Icon';

/** Avatar do usuário: personagem montado por ele, ou o ícone escolhido, ou a inicial, sobre a cor escolhida (ou o violeta padrão). */
export function Avatar({ user, size = 36 }: { user: Pick<User, 'name' | 'avatarColor' | 'avatarIcon' | 'avatarChar'>; size?: number }) {
  if (user.avatarChar) return <CharacterAvatar code={user.avatarChar} bg={user.avatarColor} size={size} />;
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
