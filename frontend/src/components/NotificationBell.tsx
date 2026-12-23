import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDashboard, useMedDay, useTodos, useWater } from '../api/hooks';
import { notifyOnce } from '../lib/browserNotify';
import { nowHHMM } from '../lib/habitAlerts';
import { buildReminders, LATE_AFTER, minutesLate, spanText } from '../lib/reminders';
import { useNotifyPrefs } from '../store/notifyPrefs';
import { alertText, type Alert } from '../lib/todos';
import { useAuth } from '../store/auth';
import { Icon } from './Icon';

const supported = typeof Notification !== 'undefined';
const TITLES = { late: 'Atrasadas', today: 'Vencem hoje', tomorrow: 'Vencem amanhã' } as const;
const TONE = { late: 'text-danger', today: 'text-gold', tomorrow: 'text-muted' } as const;

export function NotificationBell() {
  const { data: todos } = useTodos();
  const { data: dash } = useDashboard();
  const { data: meds } = useMedDay();
  const tz = useAuth((s) => s.user?.timezone) ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [open, setOpen] = useState(false);
  const { data: water } = useWater();
  const [now, setNow] = useState(() => nowHHMM(tz)); // reavalia os avisos a cada 30 s
  const prefs = useNotifyPrefs((st) => st.prefs);
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(supported ? Notification.permission : 'unsupported');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(nowHHMM(tz)), 30_000);
    return () => clearInterval(id);
  }, [tz]);

  const rem = useMemo(
    () => buildReminders({ habits: dash?.habits, doses: meds?.doses, todos, water, now, tz, prefs }),
    [dash, meds, todos, water, now, tz, prefs],
  );
  const alerts = rem.tasks;
  const habitDue = rem.habits;
  const doseDue = rem.doses;
  const badge = alerts.filter((a) => a.state !== 'tomorrow').length + habitDue.length + doseDue.length + (rem.water ? 1 : 0);

  // avisos do navegador: valem enquanto o Habit Sphere estiver aberto (dados atualizados a cada minuto)
  useEffect(() => {
    const date = dash?.date ?? todos?.date;
    if (date) notifyOnce(date, rem.notices);
  }, [rem, dash?.date, todos?.date, perm]);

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
  const empty = alerts.length === 0 && habitDue.length === 0 && doseDue.length === 0 && !rem.water;

  return (
    <div className="relative" ref={box}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={badge ? `Avisos: ${badge} pendentes` : 'Avisos'}
        className="relative h-9 w-9 rounded-lg border border-line text-muted hover:text-ink"
      >
        <Icon name="bell" size={18} className="mx-auto" />
        {badge > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 font-mono text-[11px] font-bold text-on-danger">{badge}</span>
        )}
      </button>

      {open && (
        <div role="dialog" aria-label="Avisos" className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-line bg-panel p-4 shadow-2xl">
          <h2 className="mb-3 font-display text-sm font-semibold">Avisos</h2>
          {empty ? (
            <p className="py-3 text-sm text-muted">Nenhum hábito na hora e nenhuma tarefa atrasada ou vencendo hoje ou amanhã.</p>
          ) : (
            <div className="max-h-72 space-y-3 overflow-y-auto">
              {doseDue.length > 0 && (
                <section>
                  <h3 className="mb-1 text-xs font-semibold text-gold">Medicamentos e vitaminas ({doseDue.length})</h3>
                  <ul className="space-y-1">
                    {doseDue.map((d) => (
                      <li key={`${d.medId}-${d.slot}`} className="rounded-lg bg-panel2 px-3 py-2 text-sm">
                        <div className="break-words">
                          <Icon name={d.icon} size={14} className="mr-1.5 inline align-text-bottom" />
                          {d.name}
                        </div>
                        <div className="font-mono text-xs text-muted">
                          {d.state === 'late' ? `Atrasada há ${spanText(minutesLate(d.time, now))} · era às` : 'Hora da dose ·'} {d.time}
                          {d.dose ? ` · ${d.dose}` : ''}
                        </div>
                      </li>
                    ))}
                  </ul>
                  <Link to="/#saude" onClick={() => setOpen(false)} className="mt-1 inline-block text-xs underline">Marcar em Saúde e foco</Link>
                </section>
              )}
              {rem.water && (
                <section>
                  <h3 className="mb-1 text-xs font-semibold text-gold">Água</h3>
                  <div className="rounded-lg bg-panel2 px-3 py-2 text-sm">
                    <div><Icon name="water" size={14} className="mr-1.5 inline align-text-bottom" />Hora de beber água</div>
                    <div className="font-mono text-xs text-muted">{rem.water.totalMl} de {rem.water.goalMl} ml · último registro há {spanText(rem.water.sinceMin)}</div>
                  </div>
                  <Link to="/rotina#agua" onClick={() => setOpen(false)} className="mt-1 inline-block text-xs underline">Registrar água</Link>
                </section>
              )}
              {habitDue.length > 0 && (
                <section>
                  <h3 className="mb-1 text-xs font-semibold text-gold">Hábitos na hora ou atrasados ({habitDue.length})</h3>
                  <ul className="space-y-1">
                    {habitDue.map((h) => (
                      <li key={h.habit.id} className="rounded-lg bg-panel2 px-3 py-2 text-sm">
                        <div className="break-words">
                          <Icon name={h.habit.icon} size={14} className="mr-1.5 inline align-text-bottom" />
                          {h.habit.name}
                        </div>
                        <div className="font-mono text-xs text-muted">
                          {minutesLate(h.time, now) >= LATE_AFTER ? <span className="text-danger">Atrasado há {spanText(minutesLate(h.time, now))} · </span> : null}Previsto às {h.time} · {h.habit.timesDone}/{h.habit.times.length} {h.habit.times.length === 1 ? 'vez' : 'vezes'} hoje
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {groups.map(([state, list]) =>
                list.length ? (
                  <section key={state}>
                    <h3 className={`mb-1 text-xs font-semibold ${TONE[state]}`}>Tarefas · {TITLES[state]} ({list.length})</h3>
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
            <Link to="/configuracoes#avisos" onClick={() => setOpen(false)} className="mt-2 inline-block underline">Escolher o que avisar</Link>
          </div>
        </div>
      )}
    </div>
  );
}
