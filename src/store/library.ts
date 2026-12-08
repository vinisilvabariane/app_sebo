import { create } from 'zustand';
import { api } from '../lib/api';
import { firstLetter, norm, parseBook, shelfLabel } from '../lib/format';
import { idb } from '../lib/idb';
import type { ApiBook, ApiShelf, Book, Shelf } from '../types';

/* O acervo: estantes (pastas da raiz) e os livros de cada uma.
   Abre na hora com a última cópia guardada no navegador e atualiza pelo Drive por trás. */

const SNAP = 'acervo-v1';
interface Snapshot {
  shelves: ApiShelf[];
  books: Record<string, ApiBook[]>;
}

function toBooks(sh: ApiShelf, list: ApiBook[]): Book[] {
  const label = shelfLabel(sh.name);
  const count: Record<string, number> = {};
  return list.map((b) => {
    const p = parseBook(b.file);
    const letter = firstLetter(p.title);
    count[letter] = (count[letter] || 0) + 1;
    return {
      ...b,
      ...p,
      shelfId: sh.id,
      shelfName: label,
      letter,
      call: letter + ' ' + String(count[letter]).padStart(3, '0'),
      search: norm(p.title) + ' ' + norm(p.author),
    };
  });
}

interface LibraryState {
  shelves: Shelf[];
  status: 'idle' | 'loading' | 'ok' | 'error';
  error: string;
  /** id -> livro, pra achar rápido */
  byId: Record<string, Book>;
  load: (force?: boolean) => Promise<void>;
}

const index = (shelves: Shelf[]) => {
  const byId: Record<string, Book> = {};
  shelves.forEach((s) => s.books?.forEach((b) => (byId[b.id] = b)));
  return byId;
};

let snap: Snapshot = { shelves: [], books: {} };

export const useLibrary = create<LibraryState>((set, get) => {
  const publish = () => {
    const shelves = snap.shelves.map((s) => ({ id: s.id, name: s.name, label: shelfLabel(s.name), books: snap.books[s.id] ? toBooks(s, snap.books[s.id]) : null }));
    set({ shelves, byId: index(shelves) });
  };

  return {
    shelves: [],
    status: 'idle',
    error: '',
    byId: {},

    async load(force = false) {
      if (get().status === 'loading') return;
      set({ status: 'loading', error: '' });
      if (!snap.shelves.length) {
        const saved = await idb.get<Snapshot>(SNAP);
        if (saved?.shelves?.length) {
          snap = saved;
          publish();
        }
      }
      try {
        const shelves = await api.shelves(force);
        snap = { shelves, books: Object.fromEntries(shelves.filter((s) => snap.books[s.id]).map((s) => [s.id, snap.books[s.id]])) };
        publish();
        // duas estantes por vez: o Apps Script aguenta e a primeira aparece logo
        const queue = [...shelves];
        const worker = async () => {
          for (let s = queue.shift(); s; s = queue.shift()) {
            snap.books[s.id] = await api.books(s.id);
            publish();
          }
        };
        await Promise.all([worker(), worker()]);
        idb.set(SNAP, snap);
        set({ status: 'ok' });
      } catch (e) {
        set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
      }
    },
  };
});

export const allBooks = (shelves: Shelf[]) => shelves.flatMap((s) => s.books || []);
