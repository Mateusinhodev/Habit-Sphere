import { useState } from 'react';
import type { Reward } from '../api/types';
import { useSaveReward } from '../api/hooks';
import { REWARD_ICONS } from './Icon';
import { btnGhost, btnPrimary, ErrorNote, Field, IconPicker, inputCls, Modal } from './ui';

export function RewardForm({ reward, onClose }: { reward?: Reward; onClose: () => void }) {
  const [name, setName] = useState(reward?.name ?? '');
  const [icon, setIcon] = useState(reward?.icon ?? 'gift');
  const [cost, setCost] = useState(String(reward?.cost ?? 300));
  const [notes, setNotes] = useState(reward?.notes ?? '');
  const [error, setError] = useState('');
  const save = useSaveReward();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(cost);
    if (!name.trim()) return setError('Dê um nome para a recompensa.');
    if (!Number.isInteger(n) || n < 10) return setError('O custo precisa ser um número inteiro de, no mínimo, 10 moedas.');
    setError('');
    save.mutate({ id: reward?.id, input: { name: name.trim(), icon, cost: n, notes: notes.trim() || null } }, { onSuccess: onClose, onError: () => undefined });
  };

  return (
    <Modal title={reward ? 'Editar recompensa' : 'Nova recompensa'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="O que você quer ganhar?">
          <input className={inputCls} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Pizza no sábado" autoFocus />
        </Field>
        <Field label="Custo em moedas" hint="1 XP ganho = 1 moeda. Uma Coca-Cola ~150, uma pizza ~700, um dia de folga ~2000.">
          <input className={inputCls} type="number" min={10} step={10} value={cost} onChange={(e) => setCost(e.target.value)} />
        </Field>
        <Field label="Observação (opcional)">
          <input className={inputCls} value={notes} maxLength={200} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: só nos fins de semana" />
        </Field>
        <IconPicker value={icon} onChange={setIcon} icons={REWARD_ICONS} />
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancelar</button>
          <button type="submit" className={btnPrimary} disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Salvar'}</button>
        </div>
      </form>
    </Modal>
  );
}
