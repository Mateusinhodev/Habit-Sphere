import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Icon } from './Icon';
import { Shortcuts } from './Shortcuts';
import { PeakBanner } from './PeakBanner';
import { Logo } from './Logo';
import { NotificationBell } from './NotificationBell';
import { PlayerChip } from './PlayerChip';
import { Toasts } from './ui';
import { UserMenu } from './UserMenu';

const links = [
  { to: '/', label: 'Painel', icon: 'home', end: true },
  { to: '/rotina', label: 'Rotina', icon: 'clock' },
  { to: '/missoes', label: 'Missões', icon: 'crown' },
  { to: '/universo', label: 'Universo', icon: 'sparkles' },
  { to: '/relatorios', label: 'Relatórios', icon: 'chart' },
  { to: '/conquistas', label: 'Conquistas', icon: 'trophy' },
  { to: '/jogador', label: 'Jogador', icon: 'shield' },
];

export function Layout() {
  const { pathname } = useLocation();
  // no celular o menu rola de lado: mantém a aba atual à vista
  useEffect(() => {
    document.querySelector('nav[aria-label="Principal"] [aria-current="page"]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [pathname]);

  return (
    <>
    <PeakBanner />
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-5 sm:px-6">
      {/* até 1360px: logo e ferramentas em cima, menu embaixo; acima disso, tudo numa linha só */}
      <header className="mb-8 flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line pb-4 min-[1360px]:flex-nowrap">
        <Link to="/" aria-label="Habit Sphere, ir para o painel" className="shrink-0"><Logo /></Link>
        <nav aria-label="Principal" className="order-last flex w-full gap-1 overflow-x-auto rounded-xl border border-line bg-panel p-1 [scrollbar-width:none] min-[1360px]:order-none min-[1360px]:mx-auto min-[1360px]:w-auto [&::-webkit-scrollbar]:hidden">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition ${isActive ? 'bg-panel3 text-ink shadow-[inset_0_-2px_0_var(--color-gold)]' : 'text-muted hover:text-ink'}`}>
              <Icon name={l.icon} size={15} className="min-[1360px]:hidden" />
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-2 min-[1360px]:ml-0">
          <PlayerChip />
          <NotificationBell />
          <UserMenu />
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <Toasts />
      <Shortcuts />
    </div>
    </>
  );
}
