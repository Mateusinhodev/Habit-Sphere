import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useProfile } from '../api/hooks';
import { useAuth } from '../store/auth';
import { useUi } from '../store/ui';
import { Avatar } from './Avatar';
import { Icon } from './Icon';

const item = 'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-ink hover:bg-panel2';

/** Botão com o avatar; abre o cartão do perfil com nível, atalhos para configurações e ajuda, e a saída da conta. */
export function UserMenu() {
  const { user, logout } = useAuth();
  const { openTour, setShortcuts } = useUi();
  const { data: p } = useProfile();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => (document.removeEventListener('mousedown', away), document.removeEventListener('keydown', esc));
  }, [open]);

  if (!user) return null;
  const go = () => setOpen(false);
  const act = (fn: () => void) => () => (setOpen(false), fn());

  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={`Conta de ${user.name}`} className="rounded-full hover:brightness-110">
        <Avatar user={user} size={36} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-72 rounded-2xl border border-line bg-panel p-4 shadow-2xl">
          <div className="mb-3 flex items-center gap-3">
            <Avatar user={user} size={44} />
            <div className="min-w-0">
              <div className="truncate font-display font-semibold">{user.name}</div>
              <div className="truncate text-xs text-muted">{user.email}</div>
            </div>
          </div>
          {p && (
            <Link to="/jogador" role="menuitem" onClick={go} className="mb-3 block rounded-xl border border-line bg-panel2 p-3 hover:border-gold/50">
              <div className="flex items-baseline justify-between">
                <span className="font-display text-sm font-bold text-gold">Nível {p.level} · {p.title}</span>
                <span className="flex items-center gap-1 font-mono text-xs text-muted"><Icon name="coins" size={13} className="text-gold" />{p.coins.toLocaleString('pt-BR')}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-panel3" role="progressbar" aria-valuenow={Math.round((p.into / p.span) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso para o próximo nível">
                <div className="h-full rounded-full bg-gold" style={{ width: `${(p.into / p.span) * 100}%` }} />
              </div>
              <div className="mt-1 font-mono text-[11px] text-muted">{p.xp.toLocaleString('pt-BR')} XP · faltam {(p.span - p.into).toLocaleString('pt-BR')} para o próximo nível</div>
            </Link>
          )}
          <div className="space-y-0.5">
            <Link to="/configuracoes" role="menuitem" onClick={go} className={item}><Icon name="settings" size={15} className="text-gold" />Configurações</Link>
            <Link to="/ajuda" role="menuitem" onClick={go} className={item}><Icon name="help" size={15} className="text-gold" />Central de ajuda</Link>
            <button type="button" role="menuitem" onClick={act(openTour)} className={item}><Icon name="star" size={15} className="text-gold" />Rever o passeio</button>
            <button type="button" role="menuitem" onClick={act(() => setShortcuts(true))} className={`${item} justify-between`}><span className="flex items-center gap-2"><Icon name="code" size={15} className="text-gold" />Atalhos de teclado</span><kbd className="rounded border border-line px-1.5 font-mono text-xs text-muted">?</kbd></button>
            <Link to="/sobre" role="menuitem" onClick={go} className={item}><Icon name="mountain" size={15} className="text-gold" />Sobre o app</Link>
          </div>
          <button type="button" role="menuitem" onClick={logout} className="mt-3 flex w-full items-center gap-2 rounded-lg border border-line bg-panel2 px-3 py-2 text-sm font-semibold text-ink hover:bg-panel3">
            <Icon name="close" size={15} />Sair da conta
          </button>
        </div>
      )}
    </div>
  );
}
