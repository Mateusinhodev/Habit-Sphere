import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTodos } from '../api/hooks';
import { alertText, collectAlerts, notifyDeadlines, type Alert } from '../lib/todos';

const supported = typeof Notification !== 'undefined';
const TITLES = { late: 'Atrasadas', today: 'Vencem hoje', tomorrow: 'Vencem amanhã' } as const;
const TONE = { late: 'text-danger', today: 'text-gold', tomorrow: 'text-muted' } as const;

export function NotificationBell() {
  const { data } = useTodos();
  const [open, setOpen] = useState(false);
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(supported ? Notification.permission : 'unsupported');
  const box = useRef<HTMLDivElement>(null);
  const alerts = collectAlerts(data);
  const badge = alerts.filter((a) => a.state !== 'tomorrow').length;

  // avisos do navegador: valem enquanto o Habit Sphere estiver aberto (a lista é atualizada a cada minuto)
  useEffect(() => {
    if (data) notifyDeadlines(data.date, alerts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, perm]);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => (document.removeEventListener('mousedown', away), document.removeEventListener('keydown', esc));
  }, [open]);

  const enable = () => Notification.requestPermission().then(setPerm);
  const groups = (['late', 'today', 'tomorrow'] as const).map((s) => [s, alerts.filter((a) => a.state === s)] as [Alert['state'], Alert[]]);

  return (
    <div className="relative" ref={box}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={badge ? `Avisos de prazo: ${badge} pendentes` : 'Avisos de prazo'}
        className="relative h-9 w-9 rounded-lg border border-line text-muted hover:text-ink"
      >
        <span aria-hidden>🔔</span>
        {badge > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 font-mono text-[11px] font-bold text-[#2a0000]">{badge}</span>
        )}
      </button>

      {open && (
        <div role="dialog" aria-label="Avisos de prazo" className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-line bg-panel p-4 shadow-2xl">
          <h2 className="mb-3 font-display text-sm font-semibold">Prazos das tarefas</h2>
          {alerts.length === 0 ? (
            <p className="py-3 text-sm text-muted">Nenhuma tarefa atrasada ou vencendo hoje ou amanhã. 🎉</p>
          ) : (
            <div className="max-h-72 space-y-3 overflow-y-auto">
              {groups.map(([state, list]) =>
                list.length ? (
                  <section key={state}>
                    <h3 className={`mb-1 text-xs font-semibold uppercase tracking-wide ${TONE[state]}`}>{TITLES[state]} ({list.length})</h3>
                    <ul className="space-y-1">
                      {list.map((a) => (
                        <li key={a.item.id} className="rounded-lg bg-panel2 px-3 py-2 text-sm">
                          <div className="break-words">{a.item.title}</div>
                          <div className="font-mono text-xs text-muted">
                            {a.list.kind === 'work' && a.item.tag ? `${a.item.tag} · ` : `${a.list.name} · `}
                            {alertText(a)}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null,
              )}
            </div>
          )}
          <div className="mt-3 border-t border-line pt-3 text-xs text-muted">
            {perm === 'default' && (
              <button onClick={enable} className="rounded-lg border border-line px-3 py-1.5 font-semibold text-ink hover:bg-panel2">Ativar avisos no navegador</button>
            )}
            {perm === 'granted' && <p>Avisos do navegador ativados. Eles aparecem enquanto o Habit Sphere estiver aberto em alguma aba.</p>}
            {perm === 'denied' && <p>Os avisos estão bloqueados neste navegador. Libere nas permissões do site para recebê-los.</p>}
            {perm === 'unsupported' && <p>Este navegador não oferece avisos do sistema. Os prazos aparecem aqui no sino.</p>}
            <Link to="/" onClick={() => setOpen(false)} className="mt-2 inline-block underline">Ver afazeres</Link>
          </div>
        </div>
      )}
    </div>
  );
}
