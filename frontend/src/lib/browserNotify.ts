export interface Notice {
  /** identifica o aviso: o mesmo `key` só é mostrado uma vez por dia */
  key: string;
  title: string;
  body: string;
}

const STORE = 'hs-notified';

/** Mostra avisos do navegador ainda não exibidos hoje. Vários avisos novos viram um só resumo. Retorna quantos foram marcados. */
export function notifyOnce(date: string, notices: Notice[]): number {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || !notices.length) return 0;
  let seen: Record<string, string> = {};
  try {
    seen = JSON.parse(localStorage.getItem(STORE) ?? '{}');
  } catch {
    /* armazenamento indisponível: avisa mesmo assim */
  }
  const fresh = notices.filter((n) => seen[n.key] !== date);
  if (!fresh.length) return 0;
  const show = (title: string, body: string) => {
    try {
      const n = new Notification(title, { body, tag: 'habit-sphere' });
      n.onclick = () => window.focus();
    } catch {
      /* alguns navegadores móveis só permitem via service worker */
    }
  };
  if (fresh.length === 1) show(fresh[0].title, fresh[0].body);
  else {
    const names = fresh.slice(0, 3).map((n) => n.title).join(', ');
    show(`${fresh.length} lembretes`, fresh.length > 3 ? `${names} e mais ${fresh.length - 3}` : names);
  }
  for (const n of fresh) seen[n.key] = date;
  for (const k of Object.keys(seen)) if (seen[k] !== date) delete seen[k]; // limpa dias antigos
  try {
    localStorage.setItem(STORE, JSON.stringify(seen));
  } catch {
    /* ignore */
  }
  return fresh.length;
}
