import { ChevronRight, RefreshCw, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ShelfRow } from '../components/Bookcase';
import { OnTheDesk } from '../components/OnTheDesk';
import { fmtNum, plural } from '../lib/format';
import { allBooks, useLibrary } from '../store/library';

const hello = () => {
  const h = new Date().getHours();
  return h < 5 ? 'Boa madrugada.' : h < 12 ? 'Bom dia.' : h < 18 ? 'Boa tarde.' : 'Boa noite.';
};

export function Home() {
  const { shelves, status, error, load } = useLibrary();
  const total = allBooks(shelves).length;
  // estante sem nenhum livro vai pro fim, pra não abrir a página com uma tábua vazia
  const ordered = [...shelves].sort((a, b) => Number(a.books?.length === 0) - Number(b.books?.length === 0));

  return (
    <>
      <section className="pt-7 md:pt-14 pb-9 animate-rise">
        <h1 className="font-display font-semibold text-[2.6rem] sm:text-6xl leading-[1.02] text-fg">
          {hello()}
          <br />
          <span className="italic foil">O que vamos ler?</span>
        </h1>
        <p className="mt-3 text-muted tabular-nums">{total ? fmtNum(total) + ' livros em ' + shelves.length + ' estantes' : 'Abrindo as estantes do Drive…'}</p>
        <Link to="/busca" className="searchbox mt-6 md:max-w-md" aria-label="Buscar um livro por título">
          <Search size={19} />
          <span className="text-[1.05rem] text-muted/80">Buscar por título</span>
        </Link>
      </section>

      {status === 'error' && (
        <div className="mb-10 rounded-2xl border border-seal/40 bg-seal/10 px-5 py-4">
          <p className="font-semibold">Não deu para abrir o acervo.</p>
          <p className="mt-1 text-sm text-muted">{error}</p>
          <button type="button" onClick={() => load()} className="btn btn-ghost mt-4">
            <RefreshCw size={16} /> Tentar de novo
          </button>
        </div>
      )}

      <OnTheDesk />

      <div className="grid grid-cols-1 gap-12">
        {ordered.map((s) => (
          <section key={s.id} aria-labelledby={'est-' + s.id} className="animate-rise min-w-0">
            <div className="flex items-end justify-between gap-4 mb-1">
              <h2 id={'est-' + s.id} className="min-w-0 font-display font-semibold text-[1.9rem] leading-none text-fg">
                {s.label}
                <span className="ml-3 align-middle font-sans font-normal text-sm text-muted tabular-nums">{s.books ? plural(s.books.length, 'livro', 'livros') : '…'}</span>
              </h2>
              {s.books && s.books.length > 0 && (
                <Link to={'/estante/' + s.id} className="shrink-0 inline-flex items-center gap-0.5 text-sm font-semibold text-foil hover:text-fg">
                  Ver tudo <ChevronRight size={17} />
                </Link>
              )}
            </div>
            <ShelfRow books={(s.books || []).slice(0, 40)} empty={s.books ? 'Estante vazia.' : 'Tirando os livros das caixas…'} />
          </section>
        ))}
        {!shelves.length && status !== 'error' && <ShelfRow books={[]} empty="Tirando os livros das caixas…" />}
      </div>
    </>
  );
}
