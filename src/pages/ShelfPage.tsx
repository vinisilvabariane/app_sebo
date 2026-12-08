import { ArrowLeft } from 'lucide-react';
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

  if (!shelf) return <p className="py-20 text-center italic text-muted">Procurando esta estante…</p>;

  return (
    <div className="pt-10">
      <Link to="/" className="eyebrow text-muted hover:text-fg inline-flex items-center gap-1.5 mb-6">
        <ArrowLeft size={15} /> Acervo
      </Link>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4 mb-8">
        <div>
          <h1 className="plate font-display text-4xl leading-none">{shelf.label}</h1>
          <p className="mt-3 font-mono text-sm text-muted">
            {shelf.books ? plural(shelf.books.length, 'livro', 'livros') : 'chegando…'} · pasta “{shelf.name}”
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-4">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filtrar nesta estante"
            aria-label="Filtrar nesta estante"
            className="bg-transparent border-b-2 border-accent/50 focus:border-accent outline-none py-1 w-56 placeholder:text-muted/60"
          />
          <div className="flex gap-1" role="group" aria-label="Ordem">
            {(['titulo', 'autor'] as Order[]).map((o) => (
              <button
                key={o}
                type="button"
                aria-pressed={order === o}
                onClick={() => setOrder(o)}
                className={'eyebrow px-3 py-1.5 rounded ' + (order === o ? 'bg-accent text-paper' : 'text-muted hover:text-fg')}
              >
                Por {o === 'titulo' ? 'título' : 'autor'}
              </button>
            ))}
          </div>
        </div>
      </div>
      {books.length ? <FullCase books={books} guides={order === 'titulo' && !q} /> : <ShelfRow books={[]} empty={shelf.books ? 'Nenhum livro com esse nome nesta estante.' : 'Tirando os livros das caixas…'} />}
    </div>
  );
}
