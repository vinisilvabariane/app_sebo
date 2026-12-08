import { ArrowRight, RefreshCw, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShelfRow } from '../components/Bookcase';
import { OnTheDesk } from '../components/OnTheDesk';
import { fmtNum, plural } from '../lib/format';
import { allBooks, useLibrary } from '../store/library';

export function Home() {
  const { shelves, status, error, load } = useLibrary();
  const total = allBooks(shelves).length;
  const loading = shelves.some((s) => !s.books);
  const [q, setQ] = useState('');
  const navigate = useNavigate();

  return (
    <>
      <section className="pt-10 sm:pt-16 pb-10 grid gap-8 md:grid-cols-[1fr_auto] md:items-end animate-rise">
        <div>
          <p className="eyebrow text-accent mb-3">Sala de leitura</p>
          <h1 className="font-display text-5xl sm:text-7xl leading-[0.95] text-fg">
            {total ? fmtNum(total) : '…'} livros
            <br />
            <span className="text-muted">em {shelves.length || '…'} estantes.</span>
          </h1>
          <p className="mt-4 italic text-muted max-w-md">Puxe uma lombada para ver a ficha do livro.</p>
        </div>
        <form
          className="flex items-center gap-2 border-b-2 border-accent/60 focus-within:border-accent pb-1 md:w-80"
          onSubmit={(e) => {
            e.preventDefault();
            navigate('/busca?q=' + encodeURIComponent(q.trim()));
          }}
          role="search"
        >
          <Search size={18} className="text-accent shrink-0" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Título ou autor"
            aria-label="Procurar no fichário por título ou autor"
            className="flex-1 bg-transparent outline-none text-lg placeholder:text-muted/60 py-1"
          />
        </form>
      </section>

      {status === 'error' && (
        <div className="mb-10 card px-6 py-5 after:hidden">
          <p className="font-bold">Não deu para abrir o acervo.</p>
          <p className="mt-1 text-sm">{error}</p>
          <button type="button" onClick={() => load()} className="btn btn-line mt-4">
            <RefreshCw size={16} /> Tentar de novo
          </button>
        </div>
      )}

      <OnTheDesk />

      <div className="grid grid-cols-1 gap-14">
        {shelves.map((s) => (
          <section key={s.id} aria-labelledby={'est-' + s.id} className="animate-rise">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-4">
              <h2 id={'est-' + s.id} className="plate max-w-full font-display text-2xl leading-none">
                {s.label}
              </h2>
              <span className="font-mono text-sm text-muted">{s.books ? plural(s.books.length, 'livro', 'livros') : 'chegando…'}</span>
              {s.books && s.books.length > 0 && (
                <Link to={'/estante/' + s.id} className="ml-auto eyebrow text-accent hover:text-fg inline-flex items-center gap-1.5">
                  Ver a estante inteira <ArrowRight size={15} />
                </Link>
              )}
            </div>
            <ShelfRow books={(s.books || []).slice(0, 60)} empty={s.books ? 'Estante vazia.' : 'Tirando os livros das caixas…'} />
          </section>
        ))}
        {!shelves.length && loading === false && status !== 'error' && <ShelfRow books={[]} empty="Tirando os livros das caixas…" />}
      </div>
    </>
  );
}
