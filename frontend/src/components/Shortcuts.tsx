import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../store/auth';
import { tourDone, useUi } from '../store/ui';
import { useTheme } from '../store/theme';
import { Tour } from './Tour';
import { Modal } from './ui';

export const SHORTCUTS: { keys: string; label: string; to?: string }[] = [
  { keys: 'P', label: 'Painel', to: '/' },
  { keys: 'R', label: 'Rotina', to: '/rotina' },
  { keys: 'M', label: 'Missões', to: '/missoes' },
  { keys: 'U', label: 'Universo', to: '/universo' },
  { keys: 'L', label: 'Relatórios', to: '/relatorios' },
  { keys: 'C', label: 'Conquistas', to: '/conquistas' },
  { keys: 'J', label: 'Jogador', to: '/jogador' },
  { keys: 'N', label: 'Novo hábito', to: '/?novo=1' },
  { keys: ',', label: 'Configurações', to: '/configuracoes' },
  { keys: 'A', label: 'Central de ajuda', to: '/ajuda' },
  { keys: 'T', label: 'Alternar tema claro e escuro' },
  { keys: '?', label: 'Mostrar esta lista' },
];

const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
};

/** Atalhos de teclado globais, a janela que os lista e o passeio de boas-vindas (abre sozinho no primeiro acesso). */
export function Shortcuts() {
  const nav = useNavigate();
  const { tour, shortcuts, setShortcuts, openTour } = useUi();
  const userId = useAuth((s) => s.user?.id);

  useEffect(() => {
    if (userId && !tourDone()) openTour();
  }, [userId, openTour]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      const k = e.key === '?' ? '?' : e.key.toUpperCase();
      if (k === '?') return (e.preventDefault(), setShortcuts(true));
      if (k === 'T') return useTheme.getState().toggle();
      const hit = SHORTCUTS.find((s) => s.keys === k && s.to);
      if (hit?.to) (e.preventDefault(), nav(hit.to));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [nav, setShortcuts]);

  return (
    <>
      {tour && <Tour />}
      {shortcuts && (
        <Modal title="Atalhos de teclado" onClose={() => setShortcuts(false)}>
          <p className="mb-3 text-sm text-muted">Funcionam fora dos campos de texto.</p>
          <dl className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {SHORTCUTS.map((s) => (
              <div key={s.keys} className="flex items-center justify-between gap-3 rounded-lg bg-panel2 px-3 py-2 text-sm">
                <dt>{s.label}</dt>
                <dd><kbd className="rounded border border-line bg-panel px-2 py-0.5 font-mono text-xs text-gold">{s.keys}</kbd></dd>
              </div>
            ))}
          </dl>
        </Modal>
      )}
    </>
  );
}
