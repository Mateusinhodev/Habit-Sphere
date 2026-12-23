import { create } from 'zustand';

export type Theme = 'dark' | 'light';
const KEY = 'hs-theme';

function saved(): Theme {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'light' || v === 'dark') return v;
  } catch {
    /* sem acesso ao armazenamento: segue com o padrão */
  }
  return 'dark';
}

export function applyTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#f3f0fb' : '#0c0919');
}

interface ThemeState {
  theme: Theme;
  toggle: () => void;
  setTheme: (t: Theme) => void;
}

function store(t: Theme) {
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* ignora */
  }
}

export const useTheme = create<ThemeState>((set, get) => ({
  theme: saved(),
  setTheme: (t) => {
    store(t);
    applyTheme(t);
    set({ theme: t });
  },
  toggle: () => {
    const next: Theme = get().theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* ignora */
    }
    applyTheme(next);
    set({ theme: next });
  },
}));
