import { FormEvent, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useDeleteScreen, useDose, useMedDay, useMedHistory, useMeds, useSaveScreen, useSaveSettings, useScreen, useSettings } from '../api/hooks';
import type { DoseItem, Med, ScreenApp, ScreenData } from '../api/types';
import { Icon } from './Icon';
import { MedForm } from './MedForm';
import { BarChart, Card, ProgressRow, Section, StatCard } from './ReportParts';
import { btnGhost, btnPrimary, inputCls, Spinner } from './ui';
import { shortDate } from '../lib/format';
import { DOSE_STATE, KIND_LABEL, minutesLabel, scheduleLabel, stockLabel, toPoints } from '../lib/health';
import { COLORS, tone } from '../lib/palette';
import type { ColorKey } from '../api/types';

const colorOf = (c: string) => COLORS[c as ColorKey] ?? COLORS.violet;
const pctText = (n: number | null) => (n === null ? '—' : `${Math.round(n * 100)}%`);

// ---------------------------------------------------------------- medicamentos
function DoseRow({ d, date }: { d: DoseItem; date: string }) {
  const dose = useDose();
  const st = DOSE_STATE[d.state];
  const color = colorOf(d.color);
  const done = d.state === 'taken' || d.state === 'skipped';
  const act = (status: 'taken' | 'skipped' | null) => dose.mutate({ medId: d.medId, slot: d.slot, status, day: date });
  return (
    <li className={`rounded-xl border bg-panel px-3.5 py-3 ${d.state === 'due' ? 'border-gold/60' : d.state === 'late' ? 'border-danger/50' : 'border-line'} ${done ? 'opacity-75' : ''}`}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: `${color}33`, color: tone(color) }} aria-hidden><Icon name={d.icon} size={18} /></span>
        <div className="min-w-0 flex-1 basis-40">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{d.name}</span>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${st.cls}`}>{st.label}</span>
          </div>
          <div className="font-mono text-xs text-muted">
            {d.time}
            {d.dose && ` · ${d.dose}`}
            {d.total > 1 && ` · dose ${d.slot + 1} de ${d.total}`}
          </div>
          {d.notes && <div className="mt-0.5 text-xs text-dim">{d.notes}</div>}
        </div>
        <div className="flex shrink-0 gap-2">
          {done ? (
            <button className={`${btnGhost} !px-3 !py-2`} disabled={dose.isPending} onClick={() => act(null)} aria-label={`Desfazer registro de ${d.name} às ${d.time}`}>
              <Icon name="undo" size={15} className="mr-1 inline align-text-bottom" />Desfazer
            </button>
          ) : (
            <>
              <button className={`${btnPrimary} !px-3.5 !py-2`} disabled={dose.isPending} onClick={() => act('taken')} aria-label={`Marcar ${d.name} das ${d.time} como tomada`}>
                <Icon name="check" size={15} className="mr-1 inline align-text-bottom" />Tomei
              </button>
              <button className={`${btnGhost} !px-3 !py-2`} disabled={dose.isPending} onClick={() => act('skipped')} aria-label={`Pular ${d.name} das ${d.time}`}>Pular</button>
            </>
          )}
        </div>
      </div>
    </li>
  );
}

function MedCard({ med, rate, onEdit }: { med: Med; rate: number | null | undefined; onEdit: () => void }) {
  const color = colorOf(med.color);
  const stock = stockLabel(med);
  return (
    <li className={`rounded-xl border border-line bg-panel px-3.5 py-3 ${med.ended ? 'opacity-60' : ''}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: `${color}33`, color: tone(color) }} aria-hidden><Icon name={med.icon} size={18} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{med.name}</span>
            <span className="rounded-full bg-panel2 px-2 py-0.5 text-[11px] text-muted">{KIND_LABEL[med.kind]}</span>
            {med.ended && <span className="rounded-full bg-panel3 px-2 py-0.5 text-[11px] text-muted">tratamento encerrado</span>}
            {!med.ended && !med.active && <span className="rounded-full bg-panel3 px-2 py-0.5 text-[11px] text-muted">começa em {shortDate(med.startDay)}</span>}
          </div>
          <div className="mt-0.5 text-xs text-muted">{med.dose ? `${med.dose} · ` : ''}{scheduleLabel(med)}</div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
            {med.endDay && <span className="text-dim">até {shortDate(med.endDay)}</span>}
            {stock && <span className={stock.low ? 'font-semibold text-danger' : 'text-dim'}>{stock.low && <Icon name="warning" size={12} className="mr-1 inline align-text-bottom" />}estoque: {stock.text}</span>}
            {rate !== null && rate !== undefined && <span className="text-dim">adesão em 30 dias: {pctText(rate)}</span>}
          </div>
        </div>
        <button onClick={onEdit} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-muted hover:text-ink" aria-label={`Editar ${med.name}`} title="Editar"><Icon name="edit" size={15} /></button>
      </div>
    </li>
  );
}

function MedsTab() {
  const [date, setDate] = useState('');
  const day = useMedDay(date || undefined);
  const list = useMeds();
  const hist = useMedHistory(30);
  const [form, setForm] = useState<{ med?: Med } | null>(null);

  if (!day.data || !list.data) return <Spinner />;
  const today = list.data.today;
  const viewing = day.data.date;
  const s = day.data.summary;
  const rates = new Map((hist.data?.perMed ?? []).map((m) => [m.medId, m.rate]));
  const hasMeds = list.data.meds.length > 0;
  const pct = s.scheduled ? s.taken / s.scheduled : 0;

  return (
    <>
      <Section title={viewing === today ? 'Doses de hoje' : `Doses de ${shortDate(viewing)}`} subtitle="Marque cada dose quando tomar. Você pode corrigir um registro a qualquer momento.">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-muted">
            Dia
            <input type="date" className={`${inputCls} !w-auto`} value={viewing} max={today} onChange={(e) => setDate(e.target.value === today ? '' : e.target.value)} aria-label="Escolher o dia" />
          </label>
          {viewing !== today && <button className="text-xs underline text-muted" onClick={() => setDate('')}>Voltar para hoje</button>}
        </div>

        {s.scheduled > 0 && (
          <div className="mb-4 rounded-2xl border border-line bg-panel p-4">
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <span className="font-mono text-2xl font-bold">{s.taken}/{s.scheduled}</span>
              <span className="text-xs text-muted">
                {s.taken === s.scheduled ? 'Todas as doses tomadas!' : day.data.next && viewing === today ? `Próxima: ${day.data.next.name} às ${day.data.next.time}` : `${s.pending} ${s.pending === 1 ? 'dose pendente' : 'doses pendentes'}`}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-panel2" role="progressbar" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Doses tomadas">
              <div className="h-full rounded-full bg-ok transition-[width] duration-500" style={{ width: `${pct * 100}%` }} />
            </div>
            {s.late > 0 && viewing === today && <p className="mt-2 text-xs text-danger">{s.late} {s.late === 1 ? 'dose atrasada' : 'doses atrasadas'}. Se já tomou, marque agora; se não, confira a orientação do seu médico antes de tomar fora do horário.</p>}
          </div>
        )}

        {s.scheduled === 0 ? (
          <div className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted">
            {hasMeds ? 'Nenhuma dose prevista para este dia.' : 'Você ainda não cadastrou nenhum medicamento ou vitamina.'}
            {!hasMeds && <div className="mt-3"><button className={btnPrimary} onClick={() => setForm({})}>Cadastrar o primeiro</button></div>}
          </div>
        ) : (
          <ul className="space-y-2">{day.data.doses.map((d) => <DoseRow key={`${d.medId}-${d.slot}`} d={d} date={viewing} />)}</ul>
        )}
      </Section>

      <Section title="Meus medicamentos e vitaminas" subtitle={`${list.data.meds.length} de ${list.data.max} cadastrados`}>
        {hasMeds && (
          <ul className="mb-3 space-y-2">
            {list.data.meds.map((m) => <MedCard key={m.id} med={m} rate={rates.get(m.id)} onEdit={() => setForm({ med: m })} />)}
          </ul>
        )}
        <button className={btnGhost} onClick={() => setForm({})} disabled={list.data.meds.length >= list.data.max}>
          <Icon name="pill" size={16} className="mr-1.5 inline align-text-bottom" />Adicionar medicamento ou vitamina
        </button>
      </Section>

      {hist.data && hist.data.summary.scheduled > 0 && (
        <Section title="Adesão nos últimos 30 dias" subtitle="Doses tomadas em relação às previstas.">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard value={pctText(hist.data.summary.rate)} label="de adesão" hint={`${hist.data.summary.taken} de ${hist.data.summary.scheduled} doses`} />
            <StatCard value={hist.data.streak.current} label="dias seguidos com tudo tomado" hint={`recorde: ${hist.data.streak.best}`} />
            <StatCard value={hist.data.days.filter((d) => d.scheduled > 0 && d.taken === d.scheduled).length} label="dias completos" hint={`de ${hist.data.days.filter((d) => d.scheduled > 0).length} com doses`} />
          </div>
          <Card className="mt-3" title="Dia a dia">
            <div className="flex flex-wrap gap-1" role="img" aria-label="Adesão dia a dia nos últimos 30 dias">
              {hist.data.days.map((d) => {
                const r = d.scheduled ? d.taken / d.scheduled : null;
                const cls = r === null ? 'bg-panel2' : r === 1 ? 'bg-ok' : r >= 0.5 ? 'bg-gold' : r > 0 ? 'bg-orange' : 'bg-danger/70';
                return <span key={d.day} className={`h-5 w-5 rounded ${cls}`} title={`${shortDate(d.day)}: ${d.scheduled ? `${d.taken}/${d.scheduled} doses` : 'sem doses previstas'}`} />;
              })}
            </div>
            <p className="mt-2 text-xs text-dim">Verde: tudo tomado · dourado: metade ou mais · vermelho: quase nada · cinza: sem doses previstas.</p>
          </Card>
          {hist.data.perMed.length > 1 && (
            <Card className="mt-3" title="Por medicamento">
              <ul className="space-y-3">
                {hist.data.perMed.map((m) => <ProgressRow key={m.medId} label={m.name} value={m.taken} max={m.scheduled} color={colorOf(m.color)} right={`${m.taken}/${m.scheduled} · ${pctText(m.rate)}`} />)}
              </ul>
            </Card>
          )}
        </Section>
      )}

      {form && <MedForm med={form.med} today={today} onClose={() => setForm(null)} />}
    </>
  );
}

// ---------------------------------------------------------------- tempo de tela
function ScreenForm({ data, day, onDone }: { data: ScreenData; day: string; onDone: () => void }) {
  const existing = data.logs.find((l) => l.day === day);
  const [hours, setHours] = useState('');
  const [mins, setMins] = useState('');
  const [pickups, setPickups] = useState('');
  const [apps, setApps] = useState<{ name: string; minutes: string }[]>([]);
  const [error, setError] = useState('');
  const save = useSaveScreen();

  // carrega o registro do dia escolhido
  useEffect(() => {
    const l = data.logs.find((x) => x.day === day);
    setHours(l ? String(Math.floor(l.minutes / 60)) : '');
    setMins(l ? String(l.minutes % 60) : '');
    setPickups(l?.pickups != null ? String(l.pickups) : '');
    setApps(l ? l.apps.map((a) => ({ name: a.name, minutes: String(a.minutes) })) : []);
    setError('');
  }, [day, data.logs]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const total = (Number(hours) || 0) * 60 + (Number(mins) || 0);
    if (hours === '' && mins === '') return setError('Informe quanto tempo de tela foi.');
    if (total > 1440) return setError('Um dia tem no máximo 24 horas.');
    const cleaned: ScreenApp[] = apps.filter((a) => a.name.trim()).map((a) => ({ name: a.name.trim(), minutes: Math.max(0, Math.round(Number(a.minutes) || 0)) }));
    await save.mutateAsync({ day, minutes: total, pickups: pickups === '' ? null : Math.round(Number(pickups)), apps: cleaned.length ? cleaned : null }).then(onDone, () => {});
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col text-xs text-muted">Horas
          <input type="number" min={0} max={24} inputMode="numeric" className={`${inputCls} mt-1 !w-24`} value={hours} onChange={(e) => setHours(e.target.value)} placeholder="2" />
        </label>
        <label className="flex flex-col text-xs text-muted">Minutos
          <input type="number" min={0} max={59} inputMode="numeric" className={`${inputCls} mt-1 !w-24`} value={mins} onChange={(e) => setMins(e.target.value)} placeholder="30" />
        </label>
        <label className="flex flex-col text-xs text-muted">Vezes que pegou o celular (opcional)
          <input type="number" min={0} max={5000} inputMode="numeric" className={`${inputCls} mt-1 !w-28`} value={pickups} onChange={(e) => setPickups(e.target.value)} placeholder="60" />
        </label>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold text-muted">Apps que mais usou (opcional, até 5)</legend>
        <div className="space-y-2">
          {apps.map((a, i) => (
            <div key={i} className="flex gap-2">
              <input className={`${inputCls} min-w-0 flex-1`} maxLength={30} value={a.name} onChange={(e) => setApps((cur) => cur.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="Instagram" aria-label={`Nome do app ${i + 1}`} />
              <input type="number" min={0} max={1440} className={`${inputCls} !w-24`} value={a.minutes} onChange={(e) => setApps((cur) => cur.map((x, j) => (j === i ? { ...x, minutes: e.target.value } : x)))} placeholder="min" aria-label={`Minutos no app ${i + 1}`} />
              <button type="button" className="rounded-lg border border-line px-2.5 text-muted hover:text-ink" onClick={() => setApps((cur) => cur.filter((_, j) => j !== i))} aria-label={`Remover app ${i + 1}`}><Icon name="close" size={14} /></button>
            </div>
          ))}
        </div>
        {apps.length < 5 && <button type="button" className="mt-2 text-xs underline text-muted" onClick={() => setApps((cur) => [...cur, { name: '', minutes: '' }])}>+ Adicionar app</button>}
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <button className={btnPrimary} disabled={save.isPending}>{save.isPending ? 'Salvando…' : existing ? 'Atualizar dia' : 'Salvar dia'}</button>
        <span className="text-xs text-dim">Meta: {minutesLabel(data.goalMinutes)} por dia.</span>
      </div>
    </form>
  );
}

function ScreenTab() {
  const data = useScreen(30);
  const { data: settings } = useSettings();
  const saveSettings = useSaveSettings();
  const del = useDeleteScreen();
  const [day, setDay] = useState('');
  const [goalH, setGoalH] = useState('');
  const [goalM, setGoalM] = useState('');

  useEffect(() => {
    if (!data.data) return;
    setGoalH(String(Math.floor(data.data.goalMinutes / 60)));
    setGoalM(String(data.data.goalMinutes % 60));
  }, [data.data?.goalMinutes]);

  if (!data.data) return <Spinner />;
  const d = data.data;
  const chosen = day || d.today;
  const byDay = new Map(d.logs.map((l) => [l.day, l]));
  const today = byDay.get(d.today);
  const points = toPoints(d.days, d.today);
  const s = d.summary;
  const ratio = today ? today.minutes / d.goalMinutes : 0;
  const newGoal = (Number(goalH) || 0) * 60 + (Number(goalM) || 0);

  return (
    <>
      <Section title="Hoje" subtitle="O navegador não consegue ler o uso do seu celular. Abra o “Tempo de uso” (iPhone) ou o “Bem-estar digital” (Android) e digite aqui o total do dia.">
        <div className="mb-4 rounded-2xl border border-line bg-panel p-4">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <span className="font-mono text-2xl font-bold">{today ? minutesLabel(today.minutes) : '—'}</span>
            <span className="text-xs text-muted">
              {!today ? `Ainda sem registro hoje · meta ${minutesLabel(d.goalMinutes)}` : today.under ? `Dentro da meta (${minutesLabel(d.goalMinutes)}) · sobram ${minutesLabel(d.goalMinutes - today.minutes)}` : `${minutesLabel(today.minutes - today.goalMin)} acima da meta de ${minutesLabel(today.goalMin)}`}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-panel2" role="progressbar" aria-valuenow={Math.min(100, Math.round(ratio * 100))} aria-valuemin={0} aria-valuemax={100} aria-label="Tempo de tela em relação à meta">
            <div className={`h-full rounded-full transition-[width] duration-500 ${ratio > 1 ? 'bg-danger' : ratio > 0.8 ? 'bg-gold' : 'bg-ok'}`} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
          </div>
        </div>

        <Card title={chosen === d.today ? 'Registrar hoje' : `Registrar ${shortDate(chosen)}`}>
          <label className="mb-4 flex items-center gap-2 text-xs text-muted">
            Dia
            <input type="date" className={`${inputCls} !w-auto`} value={chosen} max={d.today} min={d.from} onChange={(e) => setDay(e.target.value === d.today ? '' : e.target.value)} aria-label="Escolher o dia" />
          </label>
          <ScreenForm data={d} day={chosen} onDone={() => setDay('')} />
        </Card>
      </Section>

      {s.logged > 0 && (
        <Section title="Últimos 30 dias">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard value={minutesLabel(s.avg7)} label="média dos últimos 7 dias" hint={`meta ${minutesLabel(d.goalMinutes)}`} />
            <StatCard value={`${s.underDays}/${s.logged}`} label="dias dentro da meta" hint={pctText(s.underRate)} />
            <StatCard value={s.streak.current} label="dias seguidos na meta" hint={`recorde: ${s.streak.best}`} />
            <StatCard value={s.best ? minutesLabel(s.best.minutes) : '—'} label="melhor dia" hint={s.best ? shortDate(s.best.day) : undefined} />
          </div>
          <Card className="mt-3" title="Tempo de tela por dia">
            <BarChart days={points} value={(p) => byDay.get(p.day)?.minutes ?? null} color={COLORS.sky} format={minutesLabel} goal={d.goalMinutes} agg="avg" label="Tempo de tela por dia" />
          </Card>
          {s.topApps.length > 0 && (
            <Card className="mt-3" title="Apps que mais consumiram nos últimos 7 dias">
              <ul className="space-y-3">
                {s.topApps.map((a) => <ProgressRow key={a.name} label={a.name} value={a.minutes} max={s.topApps[0].minutes} color={COLORS.pink} right={minutesLabel(a.minutes)} />)}
              </ul>
            </Card>
          )}
        </Section>
      )}

      <Section title="Minha meta diária" subtitle="Um dia conta como “na meta” quando o total fica igual ou abaixo dela. Mudar a meta vale daqui para frente: os dias já registrados mantêm a meta que valia neles.">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            saveSettings.mutate({ screenGoalMin: newGoal });
          }}
        >
          <label className="flex flex-col text-xs text-muted">Horas
            <input type="number" min={0} max={12} className={`${inputCls} mt-1 !w-24`} value={goalH} onChange={(e) => setGoalH(e.target.value)} />
          </label>
          <label className="flex flex-col text-xs text-muted">Minutos
            <input type="number" min={0} max={59} className={`${inputCls} mt-1 !w-24`} value={goalM} onChange={(e) => setGoalM(e.target.value)} />
          </label>
          <button className={btnGhost} disabled={saveSettings.isPending || newGoal === settings?.screenGoalMin || newGoal < 30 || newGoal > 720}>Salvar meta</button>
          <span className="text-xs text-dim">entre 30 min e 12 h</span>
        </form>
      </Section>

      {d.logs.length > 0 && (
        <Section title="Registros">
          <ul className="divide-y divide-line rounded-2xl border border-line bg-panel">
            {[...d.logs].reverse().slice(0, 14).map((l) => (
              <li key={l.day} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
                <span className="w-24 shrink-0 font-mono text-xs text-muted">{shortDate(l.day)}</span>
                <span className="font-mono font-semibold">{minutesLabel(l.minutes)}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${l.under ? 'bg-ok/15 text-ok' : 'bg-danger/15 text-danger'}`}>{l.under ? 'na meta' : 'acima da meta'}</span>
                {l.pickups !== null && <span className="text-xs text-dim">{l.pickups} desbloqueios</span>}
                <span className="ml-auto flex gap-2">
                  <button className="text-xs underline text-muted" onClick={() => setDay(l.day === d.today ? '' : l.day)}>Editar</button>
                  <button className="text-xs underline text-danger" disabled={del.isPending} onClick={() => del.mutate(l.day)} aria-label={`Apagar registro de ${shortDate(l.day)}`}>Apagar</button>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

// ---------------------------------------------------------------- seção do Painel
/** Saúde e foco no Painel: medicamentos, vitaminas e tempo de tela. O link `/#saude` (sino) rola até aqui. */
export function HealthSection() {
  const [tab, setTab] = useState<'meds' | 'screen'>('meds');
  const { hash } = useLocation();
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (hash === '#saude') box.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash]);
  const tabs = [
    { key: 'meds', label: 'Medicamentos e vitaminas', icon: 'pill' },
    { key: 'screen', label: 'Tempo de tela', icon: 'phone' },
  ] as const;
  return (
    <section ref={box} id="saude" className="mb-8 mt-10 scroll-mt-4" aria-label="Saúde e foco">
      <h2 className="font-display text-xl font-semibold">Saúde e foco</h2>
      <p className="mb-4 text-sm text-muted">Doses no horário certo e um celular sob controle.</p>
      <div role="tablist" aria-label="Seções de saúde" className="mb-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold ${tab === t.key ? 'border-gold bg-gold/15 text-gold' : 'border-line bg-panel2 text-muted hover:text-ink'}`}>
            <Icon name={t.icon} size={16} />{t.label}
          </button>
        ))}
      </div>
      {tab === 'meds' ? <MedsTab /> : <ScreenTab />}
    </section>
  );
}
