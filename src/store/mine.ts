import { create } from 'zustand';
import { storage } from '../lib/format';
import type { Book, MyData, MyItem } from '../types';

/* Lendo (com a página onde parou), lidos e "minha estante" (pra ler depois).
   Fica guardado só neste navegador (localStorage). */
const KEY = 'lmb-meus-v1';
const empty = (): MyData => ({ lendo: [], lidos: [], estante: [] });

interface MineState extends MyData {
  /** o leitor avisa a página; abrir um livro já coloca ele em "lendo" */
  setPage: (b: Book, p: number, n: number) => void;
  finish: (b: Book) => void;
  unfinish: (b: Book) => void;
  stopReading: (b: Book) => void;
  toggleShelf: (b: Book) => void;
}

export const useMine = create<MineState>((set, get) => {
  const put = (d: Partial<MyData>) => {
    set(d);
    const { lendo, lidos, estante } = get();
    storage.set(KEY, { lendo, lidos, estante });
  };
  const without = (list: MyItem[], id: string) => list.filter((r) => r.livro !== id);
  return {
    ...empty(),
    ...storage.get<MyData>(KEY, empty()),

    setPage(b, p, n) {
      const prev = get().lendo.find((r) => r.livro === b.id);
      if (prev && prev.p === p && prev.n === n) return;
      const t = Date.now();
      put({ lendo: [{ t, livro: b.id, p, n }, ...without(get().lendo, b.id)] });
    },
    finish(b) {
      const t = Date.now();
      put({ lendo: without(get().lendo, b.id), estante: without(get().estante, b.id), lidos: [{ t, livro: b.id }, ...without(get().lidos, b.id)] });
    },
    unfinish(b) {
      put({ lidos: without(get().lidos, b.id) });
    },
    stopReading(b) {
      put({ lendo: without(get().lendo, b.id) });
    },
    toggleShelf(b) {
      const on = get().estante.some((r) => r.livro === b.id);
      const t = Date.now();
      put({ estante: on ? without(get().estante, b.id) : [{ t, livro: b.id }, ...get().estante] });
    },
  };
});
