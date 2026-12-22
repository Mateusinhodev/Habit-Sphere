import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../store/auth';
import { NotificationBell } from './NotificationBell';
import { Toasts } from './ui';

const links = [
  { to: '/', label: 'Painel', end: true },
  { to: '/universo', label: 'Universo' },
  { to: '/relatorios', label: 'Relatórios' },
  { to: '/conquistas', label: 'Conquistas' },
];

export function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-full shadow-[0_0_18px_rgb(242_184_75/0.55)]" style={{ background: 'radial-gradient(circle at 32% 28%, #ffe9b8, #f2b84b 45%, #b5791f 100%)' }} aria-hidden />
          <span className="font-display text-xl font-bold">Habit Sphere</span>
        </div>
        <nav className="order-3 flex w-full gap-1 overflow-x-auto rounded-xl border border-line bg-panel p-1 sm:order-none sm:w-auto" aria-label="Principal">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition ${isActive ? 'bg-panel3 text-ink' : 'text-muted hover:text-ink'}`}>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-3 text-sm">
          <NotificationBell />
          <span className="hidden text-muted sm:inline">{user?.name}</span>
          <button onClick={logout} className="rounded-lg border border-line px-3 py-1.5 text-muted hover:text-ink">Sair</button>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <Toasts />
    </div>
  );
}
