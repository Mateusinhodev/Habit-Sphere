import { FormEvent, useState } from 'react';
import { ApiError } from '../api/client';
import { useAreas, useDeleteActivity, useSaveActivity } from '../api/hooks';
import type { ActivityInput } from '../api/types';

import { AreaSelect } from './AreaSelect';
import { btnGhost, btnPrimary, ConfirmDelete, ErrorNote, Field, IconPicker, inputCls, Modal } from './ui';

export function ActivityForm({ activity, onClose, onManageAreas }: { activity?: { id: number } & ActivityInput; onClose: () => void; onManageAreas?: () => void }) {
  const { data } = useAreas();
  const areas = data?.areas ?? [];
  const [name, setName] = useState(activity?.name ?? '');
  const [areaId, setAreaId] = useState<number | null>(activity?.areaId ?? null);
  const [icon, setIcon] = useState(activity?.icon ?? 'soccer');
  const [error, setError] = useState('');
  const save = useSaveActivity();
  const del = useDeleteActivity();
  const chosen = areaId ?? areas[0]?.id ?? null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (chosen === null) return setError('Escolha a área da vida deste hobby.');
    try {
      await save.mutateAsync({ id: activity?.id, input: { name: name.trim(), areaId: chosen, icon } });
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar. Tente novamente.');
    }
  }

  return (
    <Modal title={activity ? 'Editar hobby' : 'Novo hobby'} onClose={onClose}>
      <form onSubmit={submit}>
        <p className="mb-4 text-sm text-muted">Hobbies são o que você faz de vez em quando, sem meta nem dias fixos: futebol, videogame, vôlei… O tempo conta na esfera da área.</p>
        {error && <ErrorNote>{error}</ErrorNote>}
        <Field label="Nome">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required placeholder="Ex.: Futebol" />
        </Field>
        <Field label="Área da vida">
          <AreaSelect areas={areas} value={chosen} onChange={setAreaId} onManage={onManageAreas} />
        </Field>
        <IconPicker value={icon} onChange={setIcon} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          {activity ? (
            <ConfirmDelete
              label="Excluir hobby"
              warning="Isso apaga o hobby e todo o tempo registrado nela. Não dá para desfazer."
              pending={del.isPending}
              onConfirm={async () => {
                await del.mutateAsync(activity.id);
                onClose();
              }}
            />
          ) : (
            <span />
          )}
          <div className="ml-auto flex gap-2">
            <button type="button" className={btnGhost} onClick={onClose}>Cancelar</button>
            <button className={btnPrimary} disabled={save.isPending}>{save.isPending ? 'Salvando…' : activity ? 'Salvar hobby' : 'Criar hobby'}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

