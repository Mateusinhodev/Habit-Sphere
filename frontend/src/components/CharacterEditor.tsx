import { useState } from 'react';
import type { ColorKey } from '../api/types';
import { COUNTS, HAIR_COLORS, LABELS, NAMES, OUTFIT_COLORS, PARTS, randomLook, SKIN, type Look, type Part } from '../lib/character';
import { CharacterAvatar } from './CharacterAvatar';
import { ColorPicker } from './ColorPicker';
import { btnGhost } from './ui';

const SWATCH_PARTS: Partial<Record<Part, string[]>> = { skin: SKIN, hairColor: HAIR_COLORS, outfitColor: OUTFIT_COLORS };

/** Montagem do personagem: escolha peça por peça, com prévia ao vivo e botão de sorteio. */
export function CharacterEditor({ look, onChange, bg, onBg }: { look: Look; onChange: (l: Look) => void; bg: ColorKey | null; onBg: (c: ColorKey) => void }) {
  const [part, setPart] = useState<Part>('hair');
  const swatches = SWATCH_PARTS[part];
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <CharacterAvatar look={look} bg={bg} size={112} />
        <div className="space-y-2">
          <button type="button" className={btnGhost} onClick={() => onChange(randomLook())}>Sortear personagem</button>
          <p className="max-w-xs text-xs text-muted">Escolha cada peça nas abas abaixo. A cor de fundo está mais embaixo.</p>
        </div>
      </div>

      <div role="tablist" aria-label="Peças do personagem" className="mb-3 flex flex-wrap gap-1.5">
        {PARTS.map((p) => (
          <button key={p} type="button" role="tab" aria-selected={part === p} onClick={() => setPart(p)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${part === p ? 'border-gold bg-gold/15 text-gold' : 'border-line bg-panel2 text-muted hover:text-ink'}`}>
            {LABELS[p]}
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-label={LABELS[part]} className="flex flex-wrap gap-2">
        {Array.from({ length: COUNTS[part] }, (_, i) => {
          const on = look[part] === i;
          const ring = on ? 'ring-2 ring-gold ring-offset-2 ring-offset-panel' : 'hover:brightness-110';
          return swatches ? (
            <button key={i} type="button" onClick={() => onChange({ ...look, [part]: i })} aria-pressed={on} aria-label={NAMES[part][i]} title={NAMES[part][i]} style={{ background: swatches[i] }} className={`h-9 w-9 rounded-full border border-line ${ring}`} />
          ) : (
            <button key={i} type="button" onClick={() => onChange({ ...look, [part]: i })} aria-pressed={on} aria-label={NAMES[part][i]} title={NAMES[part][i]} className={`rounded-full ${ring}`}>
              <CharacterAvatar look={{ ...look, [part]: i }} bg={bg} size={52} ring={false} />
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted" aria-live="polite">{LABELS[part]}: {NAMES[part][look[part]]}</p>

      <div className="mt-4">
        <ColorPicker value={bg ?? 'violet'} onChange={onBg} label="Cor de fundo" />
      </div>
    </div>
  );
}
