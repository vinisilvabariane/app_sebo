import { create } from 'zustand';

interface UiState {
  /** livro aberto na ficha catalográfica */
  cardId: string | null;
  openCard: (id: string | null) => void;

  toastMsg: { text: string; id: number } | null;
  toast: (text: string) => void;
}

export const useUi = create<UiState>((set) => ({
  cardId: null,
  openCard: (cardId) => set({ cardId }),
  toastMsg: null,
  toast: (text) => set({ toastMsg: { text, id: Date.now() } }),
}));
