import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { HELP, searchHelp } from '../lib/help';

export function HelpPage() {
  const [query, setQuery] = useState('');
  const { hash } = useLocation();
  const topics = useMemo(() => searchHelp(HELP, query), [query]);
  const searching = query.trim().length > 0;
  const total = topics.reduce((n, t) => n + t.items.length, 0);

  useEffect(() => {
    if (hash && !searching) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash, searching]);

  return (
    <>
      <div className="mb-5">
        <h1 className="font-display text-2xl font-semibold">Central de ajuda</h1>
        <p className="text-sm text-muted">Como cada parte do Habit Sphere funciona. Busque uma palavra ou escolha um assunto.</p>
      </div>

      <div className="relative mb-5 max-w-xl">
        <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar: sequência, água, XP, fuso horário…"
          aria-label="Buscar na ajuda"
          className="w-full rounded-xl border border-line bg-panel py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-dim focus:border-gold focus:outline-none"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[14rem_1fr]">
        <nav aria-label="Assuntos" className="lg:sticky lg:top-4 lg:self-start">
          <ul className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] lg:flex-col lg:overflow-visible [&::-webkit-scrollbar]:hidden">
            {HELP.map((t) => {
              const hit = topics.some((x) => x.id === t.id);
              return (
                <li key={t.id} className="shrink-0">
                  <a href={`#${t.id}`} onClick={() => setQuery('')} className={`flex items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-1.5 text-sm ${hit ? 'border-line bg-panel text-ink hover:bg-panel2' : 'border-transparent text-dim'}`}>
                    <Icon name={t.icon} size={15} className="text-gold" />{t.title}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0 space-y-6">
          {searching && <p className="text-sm text-muted" aria-live="polite">{total ? `${total} ${total === 1 ? 'resposta encontrada' : 'respostas encontradas'}.` : `Nada encontrado para “${query}”. Tente outra palavra.`}</p>}
          {topics.map((t) => (
            <section key={t.id} id={t.id} aria-labelledby={`${t.id}-t`} className="scroll-mt-4 rounded-2xl border border-line bg-panel p-5">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 id={`${t.id}-t`} className="font-display text-lg font-semibold"><Icon name={t.icon} size={19} className="mr-2 inline align-text-bottom text-gold" />{t.title}</h2>
                  <p className="text-xs text-muted">{t.summary}</p>
                </div>
                {t.link && <Link to={t.link.to} className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-gold hover:bg-panel2">{t.link.label}</Link>}
              </div>
              <div className="divide-y divide-line">
                {t.items.map((i) => (
                  <details key={i.q} open={searching} className="group py-2.5">
                    <summary className="cursor-pointer list-none text-sm font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
                      <span className="mr-2 inline-block text-gold transition group-open:rotate-90" aria-hidden>▸</span>{i.q}
                    </summary>
                    <div className="mt-2 space-y-2 pl-5 text-sm leading-relaxed text-muted">
                      {i.a.split('\n\n').map((p, k) => <p key={k} className="whitespace-pre-line">{p}</p>)}
                    </div>
                  </details>
                ))}
              </div>
            </section>
          ))}
          <p className="text-xs text-muted">Não achou o que procurava? Veja também as <Link to="/configuracoes" className="underline">Configurações</Link>.</p>
        </div>
      </div>
    </>
  );
}
