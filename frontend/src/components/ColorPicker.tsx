import { useState } from 'react';
import type { ColorKey } from '../api/types';
import { COLOR_KEYS, COLOR_NAMES, COLORS, isHexColor, SWATCHES } from '../lib/palette';

const norm = (c: string) => (c.startsWith('#') ? c.toUpperCase() : c);

/** Escolha de cor: as 8 cores clássicas, uma paleta com ~80 tons e um seletor livre (qualquer cor). */
export function ColorPicker({ value, onChange, label = 'Cor' }: { value: ColorKey; onChange: (c: ColorKey) => void; label?: string }) {
  const [more, setMore] = useState(() => isHexColor(value));
  const [text, setText] = useState('');
  const current = COLORS[value];
  const same = (c: string) => norm(c) === norm(value);

  const Dot = ({ id, name, bg }: { id: string; name: string; bg: string }) => (
    <button
      type="button"
      onClick={() => onChange(id as ColorKey)}
      aria-pressed={same(id)}
      aria-label={name}
      title={name}
      style={{ background: bg }}
      className={`h-7 w-7 rounded-full ${same(id) ? 'ring-2 ring-ink ring-offset-2 ring-offset-panel' : 'hover:scale-110'}`}
    />
  );

  function applyText(v: string) {
    setText(v);
    const hex = v.startsWith('#') ? v : `#${v}`;
    if (isHexColor(hex)) onChange(hex.toLowerCase() as ColorKey);
  }

  return (
    <fieldset className="mb-4">
      <legend className="mb-1.5 text-xs font-semibold text-muted">{label}</legend>
      <div className="flex flex-wrap items-center gap-2">
        {COLOR_KEYS.map((c) => <Dot key={c} id={c} name={COLOR_NAMES[c]} bg={COLORS[c]} />)}
        <span className="mx-1 h-6 w-px bg-line" aria-hidden />
        <span className="flex h-7 items-center gap-2 rounded-full border border-line bg-panel2 pl-1 pr-3 text-xs text-muted" title="Escolher qualquer cor">
          <input type="color" value={isHexColor(value) ? value : current} onChange={(e) => onChange(e.target.value.toLowerCase() as ColorKey)} aria-label="Escolher qualquer cor" className="h-5 w-5 cursor-pointer rounded-full border-0 bg-transparent p-0" />
          Outra cor
        </span>
      </div>
      <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className="mt-2 text-xs font-semibold text-gold hover:underline">
        {more ? 'Esconder paleta' : 'Ver mais cores'}
      </button>
      {more && (
        <div className="mt-2 rounded-xl border border-line bg-panel2 p-3">
          <div className="grid grid-cols-9 justify-items-center gap-2 sm:grid-cols-[repeat(18,minmax(0,1fr))]">
            {SWATCHES.map((s) => <Dot key={s.hex + s.name} id={s.hex} name={s.name} bg={s.hex} />)}
          </div>
          <label className="mt-3 flex items-center gap-2 text-xs text-muted">
            Código da cor
            <input value={text} onChange={(e) => applyText(e.target.value.trim())} maxLength={7} placeholder="#7C3AED" aria-label="Código hexadecimal da cor" className="w-28 rounded-lg border border-line bg-panel px-2 py-1 font-mono text-ink" />
          </label>
        </div>
      )}
    </fieldset>
  );
}
