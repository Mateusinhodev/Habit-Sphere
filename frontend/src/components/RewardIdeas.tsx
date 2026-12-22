import { useSaveReward } from '../api/hooks';
import type { Reward } from '../api/types';
import { availableIdeas, REWARD_IDEAS, type RewardIdea } from '../lib/rewardIdeas';
import { Icon } from './Icon';
import { Modal } from './ui';

/** Sugestões prontas: um clique adiciona à loja (o preço pode ser ajustado depois, no lápis). */
export function RewardIdeas({ rewards, max, onClose }: { rewards: Reward[]; max: number; onClose: () => void }) {
  const save = useSaveReward();
  const groups = availableIdeas(REWARD_IDEAS, rewards.map((r) => r.name));
  const full = rewards.length >= max;
  const add = (i: RewardIdea) => save.mutate({ input: { name: i.name, icon: i.icon, cost: i.cost } });

  return (
    <Modal title="Ideias de recompensas" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Toque em <strong className="text-ink">+</strong> para levar uma ideia para a sua loja. Depois você ajusta o preço como quiser. ({rewards.length}/{max} na loja)</p>
      {full && <p role="alert" className="mb-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">Sua loja está cheia. Remova alguma recompensa para adicionar outras.</p>}
      {groups.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">Você já adicionou todas as ideias.</p>
      ) : (
        <div className="max-h-[60vh] space-y-5 overflow-y-auto pr-1">
          {groups.map((g) => (
            <section key={g.key} aria-label={g.label}>
              <h3 className="mb-2 text-xs font-semibold text-muted">{g.label}</h3>
              <ul className="space-y-1.5">
                {g.items.map((i) => (
                  <li key={i.name} className="flex items-center gap-3 rounded-xl border border-line bg-panel2 px-3 py-2">
                    <span className="text-gold" aria-hidden><Icon name={i.icon} size={18} /></span>
                    <span className="min-w-0 flex-1 truncate text-sm">{i.name}</span>
                    <span className="flex items-center gap-1 font-mono text-xs text-gold"><Icon name="coins" size={13} />{i.cost.toLocaleString('pt-BR')}</span>
                    <button type="button" aria-label={`Adicionar ${i.name} por ${i.cost} moedas`} disabled={full || save.isPending} onClick={() => add(i)} className="flex h-8 w-8 items-center justify-center rounded-lg bg-gold/15 text-lg font-bold text-gold hover:bg-gold/25 disabled:opacity-40">+</button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Modal>
  );
}
