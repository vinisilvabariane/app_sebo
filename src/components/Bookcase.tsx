import type { Book } from '../types';
import { Spine } from './Spine';

/** Uma prateleira do móvel da Minha estante: lombadas em pé, que rolam para o lado. */
export function ShelfRow({ books, empty }: { books: Book[]; empty?: string }) {
  return (
    <div className="shelf">
      <div className="shelf-row">
        {books.length ? (
          books.map((b, i) => <Spine key={b.id} book={b} lean={i === books.length - 1 && books.length > 6} />)
        ) : (
          <p className="self-center mx-auto max-w-xs text-center text-sm text-[#e8d6ad]/60 px-4">{empty}</p>
        )}
      </div>
      <div className="ledge" />
    </div>
  );
}
