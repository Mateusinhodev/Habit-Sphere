import { FormEvent, useState } from 'react';
import { ApiError } from '../api/client';
import { useAreas, useDeleteArea, useSaveArea } from '../api/hooks';
import type { Area, ColorKey } from '../api/types';
import { COLOR_KEYS, COLOR_NAMES, COLORS, tone } from '../lib/palette';
import { btnGhost, btnPrimary, ConfirmDelete, ErrorNote, Field, IconPicker, inputCls, Modal } from './ui';
import { Icon } from './Icon';

function AreaForm({ area, onDone }: { area: Area | null; onDone: () => void }) {
  const [name, setName] = useState(area?.name ?? '');
  const [color, setColor] = useState<ColorKey>(area?.color ?? 'sky');
  const [icon, setIcon] = useState(area?.icon ?? 'library');
  const [error, setError] = useState('');
  const save = useSaveArea();
  const del = useDeleteArea();
  const items = (area?.habitCount ?? 0) + (area?.activityCount ?? 0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await save.mutateAsync({ id: area?.id, input: { name: name.trim(), color, icon } });
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar a área.');
    }
  }

  return (
    <form onSubmit={submit}>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Field label="Nome da área">
        <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required placeholder="Ex.: Esportes" />
      </Field>
      <fieldset className="mb-4">
        <legend className="mb-1.5 text-xs font-semibold text-muted">Cor da esfera</legend>
        <div className="flex flex-wrap gap-2">
          {COLOR_KEYS.map((c) => (
            <button type="button" key={c} onClick={() => setColor(c)} aria-pressed={color === c} aria-label={COLOR_NAMES[c]} title={COLOR_NAMES[c]} style={{ background: COLORS[c] }} className={`h-8 w-8 rounded-full ${color === c ? 'ring-2 ring-ink ring-offset-2 ring-offset-panel' : ''}`} />
          ))}
        </div>
      </fieldset>
      <IconPicker value={icon} onChange={setIcon} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        {area ? (
          items > 0 ? (
            <span className="text-xs text-dim">Para excluir, mova ou exclua os {items} itens desta área.</span>
          ) : (
            <ConfirmDelete
              label="Excluir área"
              warning="Excluir esta área vazia. Não dá para desfazer."
              pending={del.isPending}
              onConfirm={async () => {
                try {
                  await del.mutateAsync(area.id);
                  onDone();
                } catch (err) {
                  setError(err instanceof ApiError ? err.message : 'Não foi possível excluir.');
                }
              }}
            />
          )
        ) : (
          <span />
        )}
        <div className="ml-auto flex gap-2">
          <button type="button" className={btnGhost} onClick={onDone}>Voltar</button>
          <button className={btnPrimary} disabled={save.isPending}>{save.isPending ? 'Salvando…' : area ? 'Salvar área' : 'Criar área'}</button>
        </div>
      </div>
    </form>
  );
}

/** Lista, cria, edita e exclui áreas da vida. */
export function AreaManager({ onClose }: { onClose: () => void }) {
  const { data, isLoading } = useAreas();
  const [editing, setEditing] = useState<Area | 'new' | null>(null);
  const areas = data?.areas ?? [];

  return (
    <Modal title={editing === null ? 'Áreas da vida' : editing === 'new' ? 'Nova área' : `Editar ${editing.name}`} onClose={onClose}>
      {editing !== null ? (
        <AreaForm area={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
      ) : (
        <>
          <p className="mb-4 text-sm text-muted">Cada área vira uma esfera no seu universo. Hábitos e hobbies dentro dela a fazem crescer.</p>
          {isLoading && <p className="py-6 text-center text-sm text-muted">Carregando…</p>}
          <ul className="mb-5 flex flex-col gap-2">
            {areas.map((a) => (
              <li key={a.id} className="flex items-center gap-3 rounded-xl border border-line bg-panel2 px-3 py-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: `${COLORS[a.color]}33`, color: tone(COLORS[a.color]) }} aria-hidden><Icon name={a.icon} size={18} /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{a.name}</div>
                  <div className="font-mono text-xs text-muted">
                    {a.habitCount} {a.habitCount === 1 ? 'hábito' : 'hábitos'} · {a.activityCount} {a.activityCount === 1 ? 'hobby' : 'hobbies'}
                  </div>
                </div>
                <button className="rounded-lg border border-line px-3 py-1.5 text-sm text-muted hover:text-ink" onClick={() => setEditing(a)} aria-label={`Editar área ${a.name}`}>Editar</button>
              </li>
            ))}
          </ul>
          <div className="flex justify-end gap-2">
            <button className={btnGhost} onClick={onClose}>Fechar</button>
            <button className={btnPrimary} onClick={() => setEditing('new')}>+ Nova área</button>
          </div>
        </>
      )}
    </Modal>
  );
}
