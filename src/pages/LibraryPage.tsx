import { LayoutGrid, List } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Cover } from '../components/Cover';
import { collectionName, fmtNum, storage } from '../lib/format';
import { allBooks, useLibrary } from '../store/library';
import { useMine } from '../store/mine';
import { useUi } from '../store/ui';
import type { Book } from '../types';

type Sort = 'titulo' | 'autor' | 'recentes';
type View = 'grade' | 'lista';
const SORTS: Record<Sort, string> = { titulo: 'Título', autor: 'Autor', recentes: 'Mais recentes' };
const PAGE = 60;
const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

/** estado que fica guardado no aparelho (ordem e vista da biblioteca) */
function useStored<T>(key: string, fallback: T) {
  const [v, setV] = useState<T>(() => storage.get<T>(key, fallback));
  return [v, (n: T) => (setV(n), storage.set(key, n))] as const;
}

/* Biblioteca: todos os livros em capas, com as coleções (pastas do Drive) como filtro. */
export function LibraryPage() {
  const [params, setParams] = useSearchParams();
  const col = params.get('colecao') || '';
  const shelves = useLibrary((s) => s.shelves);
  const mine = useMine();
  const openCard = useUi((s) => s.openCard);
  const [sort, setSort] = useStored<Sort>('sebo-ordem-v1', 'titulo');
  const [view, setView] = useStored<View>('sebo-vista-v1', 'grade');
  const [limit, setLimit] = useState(PAGE);
  const end = useRef<HTMLDivElement>(null);

  const books = useMemo(() => {
    const src = col ? shelves.find((s) => s.id === col)?.books || [] : allBooks(shelves);
    const list = [...src];
    if (sort === 'titulo') list.sort((a, b) => collator.compare(a.letter + a.title, b.letter + b.title));
    else if (sort === 'autor') list.sort((a, b) => collator.compare(a.author || '~', b.author || '~') || collator.compare(a.title, b.title));
    else list.sort((a, b) => b.updated - a.updated);
    return list;
  }, [shelves, col, sort]);

  useEffect(() => setLimit(PAGE), [col, sort]);
  // chegou perto do fim da lista: traz mais capas
  useEffect(() => {
    const el = end.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && setLimit((n) => n + PAGE), { rootMargin: '800px' });
    io.observe(el);
    return () => io.disconnect();
    // refaz o observador a cada lote: se o fim ainda estiver à vista, ele avisa de novo
  }, [books, limit]);

  const pct = (b: Book) => {
    const r = mine.lendo.find((x) => x.livro === b.id);
    return r ? (r.n ? Math.min(100, Math.round(((r.p || 1) / r.n) * 100)) : 0) : null;
  };
  const isRead = (b: Book) => mine.lidos.some((x) => x.livro === b.id);
  const current = shelves.find((s) => s.id === col);

  return (
    <div className="pt-5 md:pt-10">
      <h1 className="page-title">{current ? collectionName(current.label) : 'Biblioteca'}</h1>
      <p className="mt-1 text-sm text-muted tabular-nums">{fmtNum(books.length)} livros</p>

      {/* coleções: as pastas do Drive */}
      <div className="mt-5 flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0" role="group" aria-label="Coleção">
        <button type="button" className="chip" aria-pressed={!col} onClick={() => setParams({}, { replace: true })}>
          Tudo
        </button>
        {shelves
          .filter((s) => s.books?.length)
          .map((s) => (
            <button key={s.id} type="button" className="chip" aria-pressed={col === s.id} onClick={() => setParams({ colecao: s.id }, { replace: true })}>
              {s.label}
            </button>
          ))}
      </div>

      <div className="mt-4 mb-5 flex items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm text-muted">
          <span className="sr-only sm:not-sr-only">Ordem</span>
          <select className="select" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Ordem">
            {(Object.keys(SORTS) as Sort[]).map((k) => (
              <option key={k} value={k}>
                {SORTS[k]}
              </option>
            ))}
          </select>
        </label>
        <div className="seg" role="group" aria-label="Vista">
          <button type="button" aria-pressed={view === 'grade'} onClick={() => setView('grade')} aria-label="Grade de capas">
            <LayoutGrid size={16} />
          </button>
          <button type="button" aria-pressed={view === 'lista'} onClick={() => setView('lista')} aria-label="Lista">
            <List size={16} />
          </button>
        </div>
      </div>

      {!books.length && <p className="py-16 text-center text-muted">{shelves.some((s) => !s.books) ? 'Trazendo os livros do Drive…' : 'Nenhum livro nesta coleção.'}</p>}

      {view === 'grade' ? (
        <ul className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7 gap-x-3 sm:gap-x-4 gap-y-5">
          {books.slice(0, limit).map((b) => {
            const p = pct(b);
            return (
              <li key={b.id} className="min-w-0">
                <button type="button" className="block w-full active:scale-[0.97] transition-transform" onClick={() => openCard(b.id)} aria-label={b.title + (b.author ? ', de ' + b.author : '')}>
                  <div className="relative">
                    <Cover book={b} thumb />
                    {isRead(b) && <span className="badge">Lido</span>}
                    {p !== null && !isRead(b) && <span className="badge">{p}%</span>}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul>
          {books.slice(0, limit).map((b) => {
            const p = pct(b);
            return (
              <li key={b.id}>
                <button type="button" className="result" onClick={() => openCard(b.id)}>
                  <div className="w-12 shrink-0">
                    <Cover book={b} mini thumb />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug line-clamp-2">{b.title}</p>
                    <p className="mt-0.5 text-sm text-muted truncate">{b.author || 'Autor não informado'}</p>
                    {p !== null && (
                      <div className="mt-1.5 flex items-center gap-2 max-w-48">
                        <div className="progress flex-1">
                          <span style={{ width: Math.max(p, 2) + '%' }} />
                        </div>
                        <span className="text-xs text-muted tabular-nums">{p}%</span>
                      </div>
                    )}
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-muted">{isRead(b) ? 'Lido' : b.ext.toUpperCase()}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div ref={end} aria-hidden />
    </div>
  );
}
