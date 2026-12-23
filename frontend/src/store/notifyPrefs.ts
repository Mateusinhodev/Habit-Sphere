import { create } from 'zustand';
import { loadPrefs, savePrefs, type NotifyPrefs } from '../lib/reminders';

interface State {
  prefs: NotifyPrefs;
  set: <K extends keyof NotifyPrefs>(k: K, v: NotifyPrefs[K]) => void;
}

/** Preferências de aviso compartilhadas entre o sino e as Configurações. */
export const useNotifyPrefs = create<State>((set, get) => ({
  prefs: loadPrefs(),
  set: (k, v) => {
    const prefs = { ...get().prefs, [k]: v };
    savePrefs(prefs);
    set({ prefs });
  },
}));
