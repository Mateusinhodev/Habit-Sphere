import type { Area } from '../api/types';
import { COLORS, tone } from '../lib/palette';
import { Icon } from './Icon';

/** Escolha da área da vida em forma de botões coloridos (poucas opções, sempre visíveis). */
export function AreaSelect({ areas, value, onChange, onManage }: { areas: Area[]; value: number | null; onChange: (id: number) => void; onManage?: () => void }) {
  return (
    <div>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Área da vida">
        {areas.map((a) => {
          const on = a.id === value;
          return (
            <button
              type="button"
              key={a.id}
              role="radio"
              aria-checked={on}
              onClick={() => onChange(a.id)}
              className="rounded-lg border border-line px-3 py-2 text-sm font-medium"
              style={on ? { borderColor: COLORS[a.color], background: `${COLORS[a.color]}26`, color: tone(COLORS[a.color]) } : undefined}
            >
              <Icon name={a.icon} size={15} className="mr-1.5 inline align-text-bottom" />
              {a.name}
            </button>
          );
        })}
      </div>
      {onManage && (
        <button type="button" className="mt-2 text-xs text-muted underline" onClick={onManage}>
          Criar ou editar áreas
        </button>
      )}
    </div>
  );
}
