import { useState } from 'react';
import { useDeleteReward, useProfile, useRedeem, useRefundRedemption, useShop, useUseRedemption } from '../api/hooks';
import type { Redemption, Reward } from '../api/types';
import { Link } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { Icon } from '../components/Icon';
import { RewardForm } from '../components/RewardForm';
import { RewardIdeas } from '../components/RewardIdeas';
import { btnGhost, btnPrimary, ErrorNote, Modal, Spinner } from '../components/ui';
import { shortDate } from '../lib/format';
import { affordability, nextReward, sortShop, splitRedemptions, xpLabel } from '../lib/game';
import { useAuth } from '../store/auth';
import { useToasts } from '../store/toast';

function XpDays({ days }: { days: { day: string; xp: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.xp));
  return (
    <div className="flex h-28 items-end gap-1" role="img" aria-label={`XP por dia nos últimos 14 dias: ${days.map((d) => `${shortDate(d.day)} ${d.xp}`).join('; ')}`}>
      {days.map((d, i) => (
        <div key={d.day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${shortDate(d.day)}: ${d.xp} XP`}>
          <div className={`w-full rounded-t ${i === days.length - 1 ? 'bg-gold' : 'bg-gold/60'}`} style={{ height: `${(d.xp / max) * 100}%`, minHeight: d.xp ? 3 : 0 }} />
          <span className="text-[10px] text-dim">{d.day.slice(8)}</span>
        </div>
      ))}
    </div>
  );
}

export function PlayerPage() {
  const profileQ = useProfile();
  const shopQ = useShop();
  const redeem = useRedeem();
  const useIt = useUseRedemption();
  const refund = useRefundRedemption();
  const del = useDeleteReward();
  const push = useToasts((s) => s.push);
  const user = useAuth((s) => s.user);
  const [editing, setEditing] = useState<Reward | 'new' | null>(null);
  const [confirm, setConfirm] = useState<Reward | null>(null);
  const [removing, setRemoving] = useState<Reward | null>(null);
  const [ideas, setIdeas] = useState(false);

  if (profileQ.isError || shopQ.isError) return <ErrorNote>Não foi possível carregar o nível.</ErrorNote>;
  const p = profileQ.data;
  const shop = shopQ.data;
  if (!p || !shop) return <Spinner />;

  const coins = p.coins;
  const rewards = sortShop(shop.rewards, coins);
  const next = nextReward(shop.rewards, coins);
  const { ready, used } = splitRedemptions(shop.redemptions);

  const doRedeem = (r: Reward) =>
    redeem.mutate(r, {
      onSuccess: () => {
        setConfirm(null);
        push('achievement', `Resgatado: ${r.name}! Está na sua mochila.`);
      },
      onError: () => setConfirm(null),
    });

  return (
    <>
      <div className="mb-5">
        <h1 className="font-display text-2xl font-semibold">Nível</h1>
        <p className="text-sm text-muted">Cada hábito, afazer e missão rende XP e moedas. Suba de nível e troque suas moedas por recompensas que você mesmo define.</p>
      </div>

      <section className="mb-6 grid gap-3 lg:grid-cols-3" aria-label="Perfil">
        <div className="rounded-2xl border border-gold/30 bg-panel p-5 lg:col-span-2">
          <div className="flex items-center gap-4">
            {user && <Avatar user={user} size={64} />}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-center gap-2 font-display text-2xl font-semibold text-gold"><Icon name="shield" size={24} />Nível {p.level} · {p.title}</div>
                <span className="font-mono text-sm text-muted">{xpLabel(p.xp)} no total</span>
              </div>
              <Link to="/configuracoes" className="text-xs text-muted underline hover:text-ink">Editar avatar</Link>
            </div>
          </div>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-panel2" role="progressbar" aria-valuenow={p.into} aria-valuemin={0} aria-valuemax={p.span} aria-label="Progresso para o próximo nível">
            <div className="h-full rounded-full bg-gold transition-[width] duration-500" style={{ width: `${(p.into / p.span) * 100}%` }} />
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-muted">
            <span>{p.span - p.into} XP para o nível {p.level + 1}</span>
            {p.nextTitle && <span>Próximo título: {p.nextTitle}</span>}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            {([['Hoje', `+${p.today}`], ['Últimos 7 dias', `+${p.week}`], ['Já gasto', `${p.spent.toLocaleString('pt-BR')}`]] as const).map(([l, v]) => (
              <div key={l} className="rounded-xl bg-panel2 px-2 py-2.5"><div className="font-mono text-lg font-bold">{v}</div><div className="text-[11px] text-muted">{l}{l === 'Já gasto' ? ' (moedas)' : ' XP'}</div></div>
            ))}
          </div>
        </div>
        <div className="flex flex-col justify-between rounded-2xl border border-line bg-panel p-5">
          <div>
            <div className="text-xs font-semibold text-muted">Suas moedas</div>
            <div className="mt-1 flex items-center gap-2 font-mono text-4xl font-bold text-gold"><Icon name="coins" size={30} />{coins.toLocaleString('pt-BR')}</div>
          </div>
          <p className="mt-3 text-sm text-muted">
            {next ? <>Faltam <strong className="text-ink">{(next.cost - coins).toLocaleString('pt-BR')}</strong> moedas para <strong className="text-ink">{next.name}</strong>.</> : shop.rewards.length ? 'Você já pode trocar qualquer recompensa da loja!' : 'Crie sua primeira recompensa na loja.'}
          </p>
        </div>
      </section>

      <section className="mb-8" aria-label="Loja de recompensas">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold">Loja de recompensas</h2>
            <p className="text-xs text-muted">Você manda no cardápio: crie, edite e dê o preço que achar justo.</p>
          </div>
          <div className="flex gap-2">
            <button className={btnGhost} onClick={() => setIdeas(true)}>Ideias de recompensas</button>
            <button className={btnPrimary} onClick={() => setEditing('new')} disabled={shop.rewards.length >= shop.max}>+ Nova recompensa</button>
          </div>
        </div>
        {rewards.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line px-6 py-10 text-center text-sm text-muted">Nenhuma recompensa ainda. Crie uma: pizza, jogo novo, um rolê…</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {rewards.map((r) => {
              const a = affordability(coins, r.cost);
              return (
                <li key={r.id} className={`flex flex-col rounded-2xl border p-4 ${a.canBuy ? 'border-gold/40 bg-panel' : 'border-line bg-panel/60'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className={`flex h-11 w-11 items-center justify-center rounded-full ${a.canBuy ? 'bg-gold/15 text-gold' : 'bg-panel2 text-dim'}`} aria-hidden><Icon name={r.icon} size={22} /></div>
                    <div className="flex gap-1">
                      <button aria-label={`Editar ${r.name}`} className="rounded-md p-1.5 text-dim hover:text-ink" onClick={() => setEditing(r)}><Icon name="edit" size={15} /></button>
                      <button aria-label={`Remover ${r.name}`} className="rounded-md p-1.5 text-dim hover:text-danger" onClick={() => setRemoving(r)}><Icon name="close" size={15} /></button>
                    </div>
                  </div>
                  <h3 className="mt-3 font-display font-semibold leading-tight">{r.name}</h3>
                  {r.notes && <p className="mt-0.5 text-xs text-muted">{r.notes}</p>}
                  <div className="mt-auto pt-3">
                    <div className="mb-1 flex items-center justify-between font-mono text-xs"><span className="flex items-center gap-1 text-gold"><Icon name="coins" size={13} />{r.cost.toLocaleString('pt-BR')}</span>{!a.canBuy && <span className="text-dim">faltam {a.missing.toLocaleString('pt-BR')}</span>}</div>
                    <div className="mb-2.5 h-1.5 overflow-hidden rounded-full bg-panel2" role="progressbar" aria-valuenow={Math.round(a.ratio * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Moedas para ${r.name}`}><div className="h-full rounded-full bg-gold" style={{ width: `${a.ratio * 100}%` }} /></div>
                    <button className={`w-full rounded-lg px-3 py-2 text-sm font-semibold ${a.canBuy ? 'bg-gold text-bg hover:brightness-110' : 'cursor-not-allowed bg-panel2 text-dim'}`} disabled={!a.canBuy || redeem.isPending} onClick={() => setConfirm(r)}>{a.canBuy ? 'Trocar' : 'Bloqueada'}</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mb-8" aria-label="Mochila">
        <h2 className="mb-3 font-display text-lg font-semibold">Mochila</h2>
        {ready.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line px-6 py-8 text-center text-sm text-muted">Nada guardado. Troque moedas por uma recompensa e ela aparece aqui para você aproveitar.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ready.map((r: Redemption) => (
              <li key={r.id} className="flex items-center gap-3 rounded-2xl border border-ok/40 bg-panel p-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ok/15 text-ok" aria-hidden><Icon name={r.icon} size={22} /></div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display font-semibold">{r.name}</div>
                  <div className="text-xs text-muted">Resgatada em {shortDate(r.createdAt.slice(0, 10))} · {r.cost} moedas</div>
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <button className="rounded-lg bg-ok/20 px-3 py-1 text-xs font-semibold text-ok hover:bg-ok/30" onClick={() => useIt.mutate(r)}>Usar</button>
                  <button className="rounded-lg px-3 py-1 text-xs text-dim hover:text-ink" onClick={() => refund.mutate(r)}>Desfazer</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {used.length > 0 && (
          <details className="mt-3 rounded-2xl border border-line bg-panel px-5 py-3">
            <summary className="cursor-pointer text-sm font-semibold text-muted">Já aproveitadas ({used.length})</summary>
            <ul className="mt-3 space-y-2 text-sm">
              {used.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2"><Icon name={r.icon} size={15} className="shrink-0 text-dim" /><span className="truncate">{r.name}</span></span>
                  <span className="shrink-0 font-mono text-xs text-dim">{shortDate((r.usedAt ?? r.createdAt).slice(0, 10))}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="mb-8 grid gap-4 lg:grid-cols-2" aria-label="Atividade">
        <div className="rounded-2xl border border-line bg-panel p-5">
          <h2 className="mb-3 font-display text-base font-semibold">XP nos últimos 14 dias</h2>
          <XpDays days={p.last14} />
        </div>
        <div className="rounded-2xl border border-line bg-panel p-5">
          <h2 className="mb-3 font-display text-base font-semibold">De onde vem seu XP</h2>
          {p.byKind.length === 0 ? <p className="text-sm text-dim">Ainda sem XP. Conclua um hábito para começar!</p> : (
            <ul className="space-y-2.5">
              {p.byKind.map((k) => (
                <li key={k.kind}>
                  <div className="mb-1 flex justify-between text-sm"><span>{k.label}</span><span className="font-mono text-xs text-muted">{k.xp.toLocaleString('pt-BR')} XP · {k.count}×</span></div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-panel2"><div className="h-full rounded-full bg-gold" style={{ width: `${(k.xp / p.byKind[0].xp) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-2xl border border-line bg-panel p-5">
          <h2 className="mb-3 font-display text-base font-semibold">Como ganhar XP</h2>
          <ul className="space-y-2 text-sm">
            {p.rules.map((r) => (
              <li key={r.kind} className="flex items-baseline justify-between gap-3"><span><span className="font-semibold">{r.label}</span> <span className="text-xs text-muted">{r.hint}</span></span><span className="shrink-0 font-mono text-xs text-gold">+{r.xp}</span></li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-dim">1 XP vira 1 moeda. XP e moedas ganhos nunca se perdem, mesmo se você desmarcar algo depois.</p>
        </div>
        <div className="rounded-2xl border border-line bg-panel p-5">
          <h2 className="mb-3 font-display text-base font-semibold">Últimos ganhos</h2>
          {p.recent.length === 0 ? <p className="text-sm text-dim">Nada ainda.</p> : (
            <ul className="space-y-2 text-sm">
              {p.recent.map((r, i) => (
                <li key={i} className="flex items-center justify-between gap-3"><span>{r.label}{r.count > 1 && <span className="text-muted"> ×{r.count}</span>}</span><span className="font-mono text-xs text-muted">{shortDate(r.day)} · <span className="text-gold">+{r.xp} XP</span></span></li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {ideas && <RewardIdeas rewards={shop.rewards} max={shop.max} onClose={() => setIdeas(false)} />}
      {editing && <RewardForm reward={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {removing && (
        <Modal title="Remover recompensa" onClose={() => setRemoving(null)}>
          <p className="mb-4 text-sm">Remover <strong>{removing.name}</strong> da loja? O que você já resgatou continua na mochila e no histórico.</p>
          <div className="flex justify-end gap-2">
            <button className={btnGhost} onClick={() => setRemoving(null)}>Cancelar</button>
            <button className="rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-on-danger disabled:opacity-50" disabled={del.isPending} onClick={() => del.mutate(removing.id, { onSuccess: () => setRemoving(null) })}>{del.isPending ? 'Removendo…' : 'Remover'}</button>
          </div>
        </Modal>
      )}
      {confirm && (
        <Modal title="Trocar moedas" onClose={() => setConfirm(null)}>
          <p className="mb-4 text-sm">Trocar <strong>{confirm.cost.toLocaleString('pt-BR')} moedas</strong> por <strong>{confirm.name}</strong>? Você ficará com {(coins - confirm.cost).toLocaleString('pt-BR')}.</p>
          <div className="flex justify-end gap-2">
            <button className={btnGhost} onClick={() => setConfirm(null)}>Cancelar</button>
            <button className={btnPrimary} disabled={redeem.isPending} onClick={() => doRedeem(confirm)}>Trocar agora</button>
          </div>
        </Modal>
      )}
    </>
  );
}
