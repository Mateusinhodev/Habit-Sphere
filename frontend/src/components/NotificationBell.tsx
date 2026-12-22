import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDashboard, useTodos } from '../api/hooks';
import { notifyOnce, type Notice } from '../lib/browserNotify';
import { dueHabitSlots, nowHHMM } from '../lib/habitAlerts';
import { alertText, collectAlerts, type Alert } from '../lib/todos';
import { useAuth } from '../store/auth';

const supported = typeof Notification !== 'undefined';
const TITLES = { late: 'Atrasadas', today: 'Vencem hoje', tomorrow: 'Vencem amanhã' } as const;
const TONE = { late: 'text-danger', today: 'text-gold', tomorrow: 'text-muted' } as const;

export function NotificationBell() {
  const { data: todos } = useTodos();
  const { data: dash } = useDashboard();
  const tz = useAuth((s) => s.user?.timezone) ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [open, setOpen] = useState(false);
  const [tick, setTick] = useState(0); // reavalia os horários dos hábitos a cada 30 s
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(supported ? Notification.permission : 'unsupported');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  const alerts = useMemo(() => collectAlerts(todos), [todos]);
  const habitDue = useMemo(() => (dash ? dueHabitSlots(dash.habits, nowHHMM(tz)) : []), [dash, tz, tick]);
  const badge = alerts.filter((a) => a.state !== 'tomorrow').length + habitDue.length;

  // avisos do navegador: valem enquanto o Habit Sphere estiver aberto (dados atualizados a cada minuto)
  useEffect(() => {
    const notices: Notice[] = [
      ...habitDue.map((h) => ({
        key: `h|${h.habit.id}|${h.slot}`,
        title: `${h.habit.icon} ${h.habit.name}`,
        body: `Hora do hábito (${h.time}) · meta de ${h.habit.minMinutes} min${h.habit.times.length > 1 ? ` · vez ${h.slot} de ${h.habit.times.length}` : ''}`,
      })),
      ...alerts.map((a) => ({ key: `t|${a.item.id}|${a.state}`, title: a.item.title, body: `${alertText(a)} · ${a.list.kind === 'work' && a.item.tag ? a.item.tag : a.list.name}` })),
    ];
    const date = dash?.date ?? todos?.date;
    if (date) notifyOnce(date, notices);
  }, [habitDue, alerts, dash?.date, todos?.date, perm]);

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
  const empty = alerts.length === 0 && habitDue.length === 0;

  return (
    <div className="relative" ref={box}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={badge ? `Avisos: ${badge} pendentes` : 'Avisos'}
        className="relative h-9 w-9 rounded-lg border border-line text-muted hover:text-ink"
      >
        <span aria-hidden>🔔</span>
        {badge > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 font-mono text-[11px] font-bold text-[#2a0000]">{badge}</span>
        )}
      </button>

      {open && (
        <div role="dialog" aria-label="Avisos" className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-line bg-panel p-4 shadow-2xl">
          <h2 className="mb-3 font-display text-sm font-semibold">Avisos</h2>
          {empty ? (
            <p className="py-3 text-sm text-muted">Nenhum hábito na hora e nenhuma tarefa atrasada ou vencendo hoje ou amanhã. 🎉</p>
          ) : (
            <div className="max-h-72 space-y-3 overflow-y-auto">
              {habitDue.length > 0 && (
                <section>
                  <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gold">Hábitos na hora ({habitDue.length})</h3>
                  <ul className="space-y-1">
                    {habitDue.map((h) => (
                      <li key={h.habit.id} className="rounded-lg bg-panel2 px-3 py-2 text-sm">
                        <div className="break-words">
                          <span aria-hidden>{h.habit.icon} </span>
                          {h.habit.name}
                        </div>
                        <div className="font-mono text-xs text-muted">
                          Previsto às {h.time} · {h.habit.timesDone}/{h.habit.times.length} {h.habit.times.length === 1 ? 'vez' : 'vezes'} hoje
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {groups.map(([state, list]) =>
                list.length ? (
                  <section key={state}>
                    <h3 className={`mb-1 text-xs font-semibold uppercase tracking-wide ${TONE[state]}`}>Tarefas · {TITLES[state]} ({list.length})</h3>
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
            {perm === 'unsupported' && <p>Este navegador não oferece avisos do sistema. Os lembretes aparecem aqui no sino.</p>}
            <Link to="/" onClick={() => setOpen(false)} className="mt-2 inline-block underline">Ir para o Painel</Link>
          </div>
        </div>
      )}
    </div>
  );
}
