import { FormEvent, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAddWater, useDeleteWater, useWater } from '../api/hooks';
import { shortDate } from '../lib/format';
import { WEEKDAY_SHORT } from '../lib/palette';
import { Icon } from './Icon';

const QUICK = [200, 300, 500];
const fmtMl = (ml: number) => (ml >= 1000 ? `${(ml / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} L` : `${ml} ml`);
const time = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

export function WaterCard() {
  const { data } = useWater();
  const add = useAddWater();
  const del = useDeleteWater();
  const [custom, setCustom] = useState('');
  const { hash } = useLocation();
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (hash === '#agua') box.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash, data]);

  if (!data) return <section className="rounded-2xl border border-line bg-panel p-5 text-sm text-muted">Carregando água…</section>;
  const pct = Math.min(1, data.totalMl / data.goalMl);
  const max = Math.max(data.goalMl, ...data.week.map((d) => d.ml));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const ml = Number(custom);
    if (!Number.isFinite(ml) || ml <= 0) return;
    await add.mutateAsync(Math.round(ml)).then(() => setCustom(''), () => {});
  }

  return (
    <section ref={box} id="agua" className="scroll-mt-4 rounded-2xl border border-line bg-panel p-5" aria-label="Água">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-display text-base font-semibold"><Icon name="water" size={18} className="mr-1.5 inline align-text-bottom text-[#2f7de1]" />Água hoje</h2>
        <span className="font-mono text-xs text-muted">meta {fmtMl(data.goalMl)}</span>
      </div>

      <div className="mb-1 flex items-end justify-between">
        <span className="font-mono text-2xl font-bold">{fmtMl(data.totalMl)}</span>
        <span className="text-xs text-muted">{pct >= 1 ? 'Meta batida!' : `faltam ${fmtMl(data.remainingMl)}`}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-panel2" role="progressbar" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso da água">
        <div className="h-full rounded-full bg-sky transition-[width] duration-500" style={{ width: `${pct * 100}%`, background: '#60A5FA' }} />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {QUICK.map((ml) => (
          <button key={ml} className="rounded-lg border border-line bg-panel2 px-3.5 py-2 text-sm font-semibold hover:bg-panel3 disabled:opacity-50" disabled={add.isPending} onClick={() => add.mutate(ml)} aria-label={`Adicionar ${ml} ml de água`}>
            +{ml} ml
          </button>
        ))}
        <form onSubmit={submit} className="flex min-w-0 flex-1 basis-36 gap-2">
          <input type="number" inputMode="numeric" min={50} max={2000} step={50} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Outro (ml)" aria-label="Quantidade de água em ml" className="min-w-0 flex-1 rounded-lg border border-line bg-panel2 px-3 py-2 text-sm placeholder:text-dim focus:border-gold focus:outline-none" />
          <button className="rounded-lg bg-gold px-3 text-sm font-semibold text-on-gold disabled:opacity-50" disabled={!custom || add.isPending} aria-label="Adicionar quantidade informada">+</button>
        </form>
      </div>

      {data.entries.length > 0 && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-muted">Registros de hoje ({data.entries.length})</summary>
          <ul className="mt-2 space-y-1">
            {data.entries.map((e) => (
              <li key={e.id} className="flex items-center justify-between rounded-lg bg-panel2 px-3 py-1.5">
                <span className="font-mono text-xs">{time(e.at)} · {e.ml} ml</span>
                <button className="text-xs text-muted underline hover:text-danger" onClick={() => del.mutate(e.id)} aria-label={`Desfazer ${e.ml} ml às ${time(e.at)}`}>desfazer</button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="mt-4 flex h-16 items-end gap-1.5" role="img" aria-label={`Últimos 7 dias: ${data.week.map((d) => `${shortDate(d.day)} ${fmtMl(d.ml)}`).join('; ')}`}>
        {data.week.map((d) => (
          <div key={d.day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${shortDate(d.day)}: ${fmtMl(d.ml)}`}>
            <div className="w-full rounded-t" style={{ height: `${(d.ml / max) * 100}%`, minHeight: d.ml ? 3 : 0, background: d.ml >= data.goalMl ? '#6EE7B7' : '#60A5FA99' }} />
            <span className="text-[10px] text-dim">{WEEKDAY_SHORT[new Date(`${d.day}T12:00:00Z`).getUTCDay()]}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
