import { Search } from 'lucide-react';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { norm, plural } from '../lib/format';
import { allBooks, useLibrary } from '../store/library';
import { useUi } from '../store/ui';

const MAX = 200;

/* O fichário: procura por título ou autor e mostra as fichas em fila, como na gaveta. */
export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const shelves = useLibrary((s) => s.shelves);
  const openCard = useUi((s) => s.openCard);

  const found = useMemo(() => {
    const words = q.split(/\s+/).map(norm).filter(Boolean);
    if (!words.length) return [];
    return allBooks(shelves).filter((b) => words.every((w) => b.search.includes(w)));
  }, [q, shelves]);

  return (
    <div className="pt-10 max-w-4xl">
      <h1 className="font-display text-5xl text-fg">Fichário</h1>
      <p className="mt-2 italic text-muted">Procure por título ou autor, em todas as estantes.</p>
      <div className="mt-8 flex items-center gap-3 border-b-2 border-accent/60 focus-within:border-accent pb-1">
        <Search size={20} className="text-accent" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
          placeholder="Ex.: Machado, Tolkien, Dom Casmurro"
          aria-label="Título ou autor"
          className="flex-1 bg-transparent outline-none text-xl py-1 placeholder:text-muted/50"
        />
      </div>

      {q && (
        <p className="mt-4 font-mono text-sm text-muted" aria-live="polite">
          {found.length ? plural(found.length, 'ficha', 'fichas') + (found.length > MAX ? ' (mostrando ' + MAX + ')' : '') : 'Nenhuma ficha com esse nome. Tente só o sobrenome do autor ou uma palavra do título.'}
        </p>
      )}

      {/* as fichas em pé na gaveta: cada uma mostra só a borda de cima */}
      <ol className="mt-6 grid gap-1.5">
        {found.slice(0, MAX).map((b) => (
          <li key={b.id}>
            <button
              type="button"
              onClick={() => openCard(b.id)}
              className="w-full text-left grid grid-cols-[4.5rem_1fr] sm:grid-cols-[4.5rem_1fr_14rem_4rem] gap-x-4 items-baseline px-4 py-2.5 rounded-sm bg-paper text-ink font-mono shadow-[0_2px_0_rgb(0_0_0/0.25)] hover:-translate-y-0.5 hover:bg-[#f7f0e1] transition-transform"
            >
              <span className="font-bold text-sm">{b.call}</span>
              <span className="truncate font-bold">{b.title}</span>
              <span className="truncate text-sm text-ink-soft col-start-2 sm:col-start-auto">{b.author}</span>
              <span className="hidden sm:block text-xs text-right text-ink-soft">{b.shelfName}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
