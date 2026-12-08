import { create } from 'zustand';
import { storage } from '../lib/format';
import { enqueue } from '../lib/sync';
import type { Book, MyData, MyItem } from '../types';

/* Lendo (com a página onde parou), lidos e "minha estante" (pra ler depois) de quem está logado.
   A tela muda na hora; a fila (lib/sync) leva pra planilha. */
const KEY = 'lmb-meus-v1';
const empty = (): MyData => ({ lendo: [], lidos: [], estante: [] });

interface MineState extends MyData {
  /** o leitor avisa a página; abrir um livro já coloca ele em "lendo" */
  setPage: (b: Book, p: number, n: number) => void;
  finish: (b: Book) => void;
  unfinish: (b: Book) => void;
  stopReading: (b: Book) => void;
  toggleShelf: (b: Book) => void;
  hydrate: (d: MyData) => void;
  reset: () => void;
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
      enqueue({ l: 'lendo', a: 'add', livro: b.id, nome: b.title, p, n, t });
    },
    finish(b) {
      const t = Date.now();
      put({ lendo: without(get().lendo, b.id), estante: without(get().estante, b.id), lidos: [{ t, livro: b.id }, ...without(get().lidos, b.id)] });
      enqueue({ l: 'lendo', a: 'del', livro: b.id }, { l: 'estante', a: 'del', livro: b.id }, { l: 'lidos', a: 'add', livro: b.id, nome: b.title, t });
    },
    unfinish(b) {
      put({ lidos: without(get().lidos, b.id) });
      enqueue({ l: 'lidos', a: 'del', livro: b.id });
    },
    stopReading(b) {
      put({ lendo: without(get().lendo, b.id) });
      enqueue({ l: 'lendo', a: 'del', livro: b.id });
    },
    toggleShelf(b) {
      const on = get().estante.some((r) => r.livro === b.id);
      const t = Date.now();
      put({ estante: on ? without(get().estante, b.id) : [{ t, livro: b.id }, ...get().estante] });
      enqueue(on ? { l: 'estante', a: 'del', livro: b.id } : { l: 'estante', a: 'add', livro: b.id, nome: b.title, t });
    },
    hydrate(d) {
      const by = (a: MyItem, b: MyItem) => b.t - a.t;
      put({ lendo: [...d.lendo].sort(by), lidos: [...d.lidos].sort(by), estante: [...d.estante].sort(by) });
    },
    reset() {
      put(empty());
    },
  };
});
