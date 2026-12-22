import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../store/auth';
import { Icon } from './Icon';

/** Botão com a inicial do usuário; abre um cartão com nome, e-mail e a saída da conta. */
export function UserMenu() {
  const { user, logout } = useAuth();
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
  const initial = user.name.trim().charAt(0).toLocaleUpperCase('pt-BR') || '?';

  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={`Conta de ${user.name}`} className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-violet to-[#4a2fb0] font-display text-sm font-bold text-white ring-2 ring-gold/70 hover:ring-gold">
        {initial}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-64 rounded-2xl border border-line bg-panel p-4 shadow-2xl">
          <div className="mb-3 flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet to-[#4a2fb0] font-display text-lg font-bold text-white ring-2 ring-gold/70" aria-hidden>{initial}</span>
            <div className="min-w-0">
              <div className="truncate font-display font-semibold">{user.name}</div>
              <div className="truncate text-xs text-muted">{user.email}</div>
            </div>
          </div>
          <button type="button" role="menuitem" onClick={logout} className="flex w-full items-center gap-2 rounded-lg border border-line bg-panel2 px-3 py-2 text-sm font-semibold text-ink hover:bg-panel3">
            <Icon name="close" size={15} />Sair da conta
          </button>
        </div>
      )}
    </div>
  );
}
