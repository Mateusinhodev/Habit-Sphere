import { useMemo, useState } from 'react';
import { Icon, iconKey, iconLabel, PICKER_ICONS, useCatalog } from './Icon';
import { LUCIDE_PREFIX } from './lucideCatalog';
import { filterIcons, humanize } from '../lib/iconSearch';

const PAGE = 120;
const cell = (on: boolean) => `flex h-10 w-10 items-center justify-center rounded-lg border ${on ? 'border-gold bg-gold/15 text-gold' : 'border-line bg-panel2 text-muted hover:text-ink'}`;

/** Escolha de ícone: sugestões da área + busca em toda a biblioteca Lucide (~2.200 ícones, com busca em português). */
export function IconPicker({ value, onChange, icons = PICKER_ICONS }: { value: string; onChange: (icon: string) => void; icons?: string[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const cat = useCatalog(open);
  const current = iconKey(value);
  const searching = query.trim().length > 0;

  const results = useMemo(() => (cat && (open || searching) ? filterIcons(cat.names, query) : []), [cat, open, searching, query]);

  return (
    <fieldset className="mb-4">
      <legend className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-muted">
        Ícone
        <span className="flex items-center gap-1 rounded-md bg-panel2 px-1.5 py-0.5 font-normal text-ink">
          <Icon name={value} size={14} /> {iconLabel(value) || 'escolha um'}
        </span>
      </legend>

      <div className="flex flex-wrap gap-1.5">
        {icons.map((i) => (
          <button type="button" key={i} onClick={() => onChange(i)} aria-pressed={current === i} aria-label={iconLabel(i)} title={iconLabel(i)} className={cell(current === i)}>
            <Icon name={i} size={20} />
          </button>
        ))}
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="h-10 rounded-lg border border-dashed border-gold/60 px-3 text-xs font-semibold text-gold hover:bg-gold/10">
          {open ? 'Fechar biblioteca' : 'Mais ícones'}
        </button>
      </div>

      {open && (
        <div className="mt-3 rounded-xl border border-line bg-panel2 p-3">
          <input
            type="search"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}
            placeholder="Buscar: livro, corrida, café, dinheiro, plant…"
            aria-label="Buscar ícone"
            className="mb-3 w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink outline-none focus:border-gold"
          />
          {!cat ? (
            <p className="py-6 text-center text-sm text-muted">Carregando a biblioteca…</p>
          ) : results.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">Nenhum ícone encontrado para “{query}”. Tente outra palavra, em português ou inglês.</p>
          ) : (
            <>
              <p className="mb-2 text-xs text-muted" aria-live="polite">{results.length.toLocaleString('pt-BR')} {searching ? 'resultados' : 'ícones'}</p>
              <div className="grid max-h-64 grid-cols-[repeat(auto-fill,minmax(40px,1fr))] justify-items-center gap-1.5 overflow-y-auto pr-1">
                {results.slice(0, shown).map((n) => {
                  const key = `${LUCIDE_PREFIX}${n}`;
                  const C = cat.get(n)!;
                  return (
                    <button type="button" key={n} onClick={() => onChange(key)} aria-pressed={current === key} aria-label={humanize(n)} title={humanize(n)} className={cell(current === key)}>
                      <C size={20} strokeWidth={2} aria-hidden />
                    </button>
                  );
                })}
              </div>
              {results.length > shown && (
                <button type="button" onClick={() => setShown((s) => s + PAGE * 2)} className="mt-3 w-full rounded-lg border border-line py-2 text-xs font-semibold text-muted hover:text-ink">
                  Mostrar mais ({(results.length - shown).toLocaleString('pt-BR')} restantes)
                </button>
              )}
            </>
          )}
        </div>
      )}
    </fieldset>
  );
}
