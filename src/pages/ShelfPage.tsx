import { ChevronLeft, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FullCase, ShelfRow } from '../components/Bookcase';
import { norm, plural } from '../lib/format';
import { useLibrary } from '../store/library';

type Order = 'titulo' | 'autor';
const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

export function ShelfPage() {
  const { id } = useParams();
  const shelf = useLibrary((s) => s.shelves.find((x) => x.id === id));
  const [order, setOrder] = useState<Order>('titulo');
  const [q, setQ] = useState('');

  const books = useMemo(() => {
    const k = norm(q);
    const list = (shelf?.books || []).filter((b) => !k || b.search.includes(k));
    return list.sort((a, b) => (order === 'titulo' ? collator.compare(a.letter + a.title, b.letter + b.title) : collator.compare(a.author || '~', b.author || '~') || collator.compare(a.title, b.title)));
  }, [shelf, order, q]);

  if (!shelf) return <p className="py-20 text-center text-muted">Procurando esta estante…</p>;

  return (
    <div className="pt-4 md:pt-10">
      <Link to="/" className="inline-flex items-center gap-0.5 -ml-1.5 mb-5 text-sm font-semibold text-foil hover:text-fg">
        <ChevronLeft size={19} /> Acervo
      </Link>
      <h1 className="font-display font-semibold text-5xl md:text-6xl leading-none text-fg">{shelf.label}</h1>
      <p className="mt-3 text-sm text-muted">
        <span className="tabular-nums">{shelf.books ? plural(shelf.books.length, 'livro', 'livros') : 'chegando…'}</span> · pasta “{shelf.name}”
      </p>

      <div className="mt-6 mb-8 flex flex-col sm:flex-row sm:items-center gap-3">
        <label className="searchbox flex-1 sm:max-w-sm">
          <Search size={18} />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrar nesta estante" aria-label="Filtrar nesta estante por título ou autor" />
        </label>
        <div className="seg self-start" role="group" aria-label="Ordem">
          {(['titulo', 'autor'] as Order[]).map((o) => (
            <button key={o} type="button" aria-pressed={order === o} onClick={() => setOrder(o)}>
              Por {o === 'titulo' ? 'título' : 'autor'}
            </button>
          ))}
        </div>
      </div>

      {books.length ? (
        <FullCase books={books} guides={order === 'titulo' && !q} />
      ) : (
        <ShelfRow books={[]} empty={shelf.books ? 'Nenhum livro com esse nome nesta estante.' : 'Tirando os livros das caixas…'} />
      )}
    </div>
  );
}
