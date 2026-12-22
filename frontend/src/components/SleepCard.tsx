import { FormEvent, useState } from 'react';
import { useDeleteSleep, useSaveSleep, useSleep } from '../api/hooks';
import type { Night } from '../api/types';
import { formatDuration, shortDate } from '../lib/format';
import { btnPrimary, inputCls } from './ui';
import { Icon } from './Icon';

const pad = (n: number) => String(n).padStart(2, '0');
const toLocalInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const clock = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dur = (min: number) => formatDuration(min * 60);

/** "30 min mais tarde" / "20 min mais cedo" / "no horário" */
function delta(min: number, what: 'dormiu' | 'acordou'): string {
  if (Math.abs(min) < 5) return `${what} no horário`;
  return `${what} ${dur(Math.abs(min))} ${min > 0 ? 'mais tarde' : 'mais cedo'}`;
}

function defaults(goal: { wakeTime: string; bedTime: string }, today: string) {
  const [wh, wm] = goal.wakeTime.split(':').map(Number);
  const now = new Date();
  const wake = new Date(now);
  wake.setHours(wh, wm, 0, 0);
  if (wake > now) wake.setTime(now.getTime()); // ainda não deu o horário de acordar: usa agora
  const [bh, bm] = goal.bedTime.split(':').map(Number);
  const bed = new Date(wake);
  bed.setHours(bh, bm, 0, 0);
  if (bed >= wake) bed.setDate(bed.getDate() - 1); // dormiu na noite anterior
  void today;
  return { sleptAt: toLocalInput(bed), wokeAt: toLocalInput(wake) };
}

function NightRow({ n, goalMin, onDelete }: { n: Night; goalMin: number; onDelete: () => void }) {
  const w = Math.min(130, (n.minutes / goalMin) * 100);
  return (
    <li className="rounded-xl bg-panel2 px-3 py-2.5">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-semibold">{shortDate(n.day)}</span>
        <span className={`font-mono text-sm ${n.metGoal ? 'text-ok' : 'text-gold'}`}>{dur(n.minutes)}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-panel3" aria-hidden>
        <div className="h-full rounded-full" style={{ width: `${(w / 130) * 100}%`, background: n.metGoal ? '#6EE7B7' : '#F2B84B' }} />
      </div>
      <div className="mt-1.5 flex items-start justify-between gap-2 text-xs text-muted">
        <span>
          {clock(n.sleptAt)} → {clock(n.wokeAt)} · {delta(n.bedDelta, 'dormiu')} · {delta(n.wakeDelta, 'acordou')}
        </span>
        <button className="shrink-0 underline hover:text-danger" onClick={onDelete} aria-label={`Excluir sono de ${shortDate(n.day)}`}>excluir</button>
      </div>
    </li>
  );
}

export function SleepCard() {
  const { data } = useSleep();
  const save = useSaveSleep();
  const del = useDeleteSleep();
  const [vals, setVals] = useState<{ sleptAt: string; wokeAt: string } | null>(null);

  if (!data) return <section className="rounded-2xl border border-line bg-panel p-5 text-sm text-muted">Carregando sono…</section>;
  const v = vals ?? (() => {
    const last = data.nights.find((n) => n.day === data.today);
    return last ? { sleptAt: toLocalInput(new Date(last.sleptAt)), wokeAt: toLocalInput(new Date(last.wokeAt)) } : defaults(data.goal, data.today);
  })();
  const registered = data.nights.some((n) => n.day === data.today);
  const s = data.summary;

  async function submit(e: FormEvent) {
    e.preventDefault();
    await save.mutateAsync({ sleptAt: new Date(v.sleptAt).toISOString(), wokeAt: new Date(v.wokeAt).toISOString() }).then(() => setVals(null), () => {});
  }

  return (
    <section className="rounded-2xl border border-line bg-panel p-5" aria-label="Sono">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-display text-base font-semibold"><Icon name="sleep" size={18} className="mr-1.5 inline align-text-bottom text-violet" />Sono</h2>
        <span className="font-mono text-xs text-muted">meta {data.goal.bedTime} → {data.goal.wakeTime} ({dur(data.goal.minutes)})</span>
      </div>

      <form onSubmit={submit} className="mb-4 rounded-xl border border-line p-3">
        <p className="mb-2 text-xs font-semibold text-muted">{registered ? 'Noite de hoje (editar)' : 'Registrar a noite passada'}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-xs text-muted">
            Dormi em
            <input type="datetime-local" required className={`${inputCls} mt-1`} value={v.sleptAt} max={v.wokeAt} onChange={(e) => setVals({ ...v, sleptAt: e.target.value })} />
          </label>
          <label className="text-xs text-muted">
            Acordei em
            <input type="datetime-local" required className={`${inputCls} mt-1`} value={v.wokeAt} min={v.sleptAt} max={toLocalInput(new Date())} onChange={(e) => setVals({ ...v, wokeAt: e.target.value })} />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted" aria-live="polite">
            {new Date(v.wokeAt) > new Date(v.sleptAt) ? `Duração: ${dur(Math.round((new Date(v.wokeAt).getTime() - new Date(v.sleptAt).getTime()) / 60000))}` : 'Acordar precisa ser depois de dormir.'}
          </span>
          <button className={btnPrimary} disabled={save.isPending}>{save.isPending ? 'Salvando…' : registered ? 'Atualizar sono' : 'Registrar sono'}</button>
        </div>
      </form>

      {s.nights > 0 ? (
        <div className="mb-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-panel2 p-2.5">
            <div className="font-mono text-lg font-bold">{dur(s.avgMinutes ?? 0)}</div>
            <div className="text-[11px] text-muted">média de {s.nights} {s.nights === 1 ? 'noite' : 'noites'}</div>
          </div>
          <div className="rounded-xl bg-panel2 p-2.5">
            <div className="font-mono text-lg font-bold">{s.metGoal}/{s.nights}</div>
            <div className="text-[11px] text-muted">metas cumpridas</div>
          </div>
          <div className="rounded-xl bg-panel2 p-2.5">
            <div className={`font-mono text-lg font-bold ${s.debtMinutes > 0 ? 'text-gold' : 'text-ok'}`}>{s.debtMinutes > 0 ? dur(s.debtMinutes) : '0'}</div>
            <div className="text-[11px] text-muted">dívida de sono (7 dias)</div>
          </div>
        </div>
      ) : (
        <p className="mb-3 text-sm text-dim">Registre suas noites para ver médias e a dívida de sono.</p>
      )}
      {s.nights > 0 && s.avgBedDelta !== null && s.avgWakeDelta !== null && (
        <p className="mb-3 text-xs text-muted">Em média, você {delta(s.avgBedDelta, 'dormiu')} e {delta(s.avgWakeDelta, 'acordou')} em relação à meta.</p>
      )}

      {data.nights.length > 0 && (
        <details open={data.nights.length <= 3}>
          <summary className="mb-2 cursor-pointer text-sm text-muted">Últimas noites ({data.nights.length})</summary>
          <ul className="space-y-2">
            {data.nights.slice(0, 7).map((n) => (
              <NightRow key={n.id} n={n} goalMin={data.goal.minutes} onDelete={() => del.mutate(n.id)} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
