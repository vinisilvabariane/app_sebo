import { BookOpen, ChevronRight, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Cover } from '../components/Cover';
import { collectionName, fmtNum } from '../lib/format';
import { allBooks, useLibrary } from '../store/library';
import { useMine } from '../store/mine';
import { useUi } from '../store/ui';
import type { Book, MyItem } from '../types';

const pctOf = (r: MyItem) => (r.n ? Math.min(100, Math.round(((r.p || 1) / r.n) * 100)) : 0);

/** Uma fileira de capas que rola para o lado. */
function Row({ title, to, books, sub }: { title: string; to?: string; books: Book[]; sub?: string }) {
  const openCard = useUi((s) => s.openCard);
  return (
    <section className="mt-9 min-w-0 animate-rise">
      <div className="flex items-baseline justify-between gap-4 mb-3">
        <h2 className="row-title min-w-0 truncate">
          {title}
          {sub && <span className="ml-2 text-sm font-medium text-muted tabular-nums">{sub}</span>}
        </h2>
        {to && (
          <Link to={to} className="shrink-0 inline-flex items-center text-sm font-semibold text-accent">
            Ver tudo <ChevronRight size={16} />
          </Link>
        )}
      </div>
      <ul className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-3 snap-x">
        {books.map((b) => (
          <li key={b.id} className="w-[6.4rem] sm:w-32 shrink-0 snap-start">
            <button type="button" className="block w-full active:scale-[0.97] transition-transform" onClick={() => openCard(b.id)} aria-label={b.title + (b.author ? ', de ' + b.author : '')}>
              <Cover book={b} thumb />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Home() {
  const { shelves, status, error, load } = useLibrary();
  const byId = useLibrary((s) => s.byId);
  const lendo = useMine((s) => s.lendo);
  const reading = lendo.map((r) => ({ r, b: byId[r.livro] })).filter((x): x is { r: MyItem; b: Book } => !!x.b);
  const now = reading[0];
  const total = allBooks(shelves).length;

  return (
    <div className="pt-5 md:pt-10">
      <h1 className="page-title">Início</h1>
      <p className="mt-1 text-sm text-muted tabular-nums">{total ? fmtNum(total) + ' livros na biblioteca' : 'Abrindo a biblioteca do Drive…'}</p>

      {status === 'error' && (
        <div className="mt-6 rounded-xl border border-line bg-bg-2 px-5 py-4">
          <p className="font-semibold">Não deu para abrir a biblioteca.</p>
          <p className="mt-1 text-sm text-muted">{error}</p>
          <button type="button" onClick={() => load()} className="btn btn-ghost mt-4">
            <RefreshCw size={16} /> Tentar de novo
          </button>
        </div>
      )}

      {/* o livro de agora, grande, como o "continue de onde parou" de um e-reader */}
      {now ? (
        <section className="mt-6 rounded-2xl bg-bg-2 p-4 sm:p-5 flex gap-4 sm:gap-6 animate-rise">
          <Link to={'/ler/' + now.b.id} className="w-24 sm:w-32 shrink-0 active:scale-[0.97] transition-transform" aria-label={'Continuar ' + now.b.title}>
            <Cover book={now.b} thumb />
          </Link>
          <div className="min-w-0 flex-1 flex flex-col">
            <p className="eyebrow text-muted">Continuar lendo</p>
            <h2 className="mt-1.5 text-lg sm:text-xl font-bold leading-snug line-clamp-2">{now.b.title}</h2>
            <p className="text-sm text-muted truncate">{now.b.author}</p>
            <div className="mt-auto pt-3">
              <div className="flex items-center gap-3">
                <div className="progress flex-1">
                  <span style={{ width: Math.max(pctOf(now.r), 2) + '%' }} />
                </div>
                <span className="text-xs font-semibold tabular-nums">{pctOf(now.r)}%</span>
              </div>
              <Link to={'/ler/' + now.b.id} className="btn btn-primary mt-3 w-full sm:w-auto">
                <BookOpen size={17} /> Continuar da pág. {now.r.p}
              </Link>
            </div>
          </div>
        </section>
      ) : (
        total > 0 && (
          <section className="mt-6 rounded-2xl bg-bg-2 p-5">
            <p className="font-semibold">Nenhum livro aberto ainda.</p>
            <p className="mt-1 text-sm text-muted">Toque numa capa e em “Ler agora”. O livro aparece aqui, na página onde você parou.</p>
            <Link to="/busca" className="btn btn-primary mt-4">
              Buscar um título
            </Link>
          </section>
        )
      )}

      {reading.length > 1 && <Row title="Também em leitura" books={reading.slice(1).map((x) => x.b)} />}

      {shelves
        .filter((s) => s.books?.length)
        .map((s) => (
          <Row key={s.id} title={collectionName(s.label)} sub={fmtNum(s.books!.length)} to={'/biblioteca?colecao=' + s.id} books={s.books!.slice(0, 15)} />
        ))}
      {shelves.some((s) => !s.books) && <p className="mt-9 text-sm text-muted">Trazendo o resto das coleções do Drive…</p>}
    </div>
  );
}
