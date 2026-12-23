import { create } from 'zustand';

const TOUR_KEY = 'hs-tour-done';

export const tourDone = () => {
  try {
    return localStorage.getItem(TOUR_KEY) === '1';
  } catch {
    return true;
  }
};

export const markTourDone = () => {
  try {
    localStorage.setItem(TOUR_KEY, '1');
  } catch {
    /* ignora */
  }
};

interface UiState {
  tour: boolean;
  shortcuts: boolean;
  openTour: () => void;
  closeTour: () => void;
  setShortcuts: (v: boolean) => void;
}

/** Janelas globais (tour de boas-vindas e atalhos de teclado), abertas pelo menu do perfil. */
export const useUi = create<UiState>((set) => ({
  tour: false,
  shortcuts: false,
  openTour: () => set({ tour: true }),
  closeTour: () => {
    markTourDone();
    set({ tour: false });
  },
  setShortcuts: (shortcuts) => set({ shortcuts }),
}));
