import { Fragment } from 'react';
import type { Book } from '../types';
import { Spine } from './Spine';

/** Uma prateleira só, que rola para o lado (página inicial). */
export function ShelfRow({ books, empty }: { books: Book[]; empty?: string }) {
  return (
    <div className="shelf">
      <div className="shelf-row">
        {books.length ? (
          books.map((b, i) => <Spine key={b.id} book={b} lean={i === books.length - 1 && books.length > 6} />)
        ) : (
          <p className="self-center mx-auto max-w-xs text-center text-sm text-muted px-4">{empty}</p>
        )}
      </div>
      <div className="ledge" />
    </div>
  );
}

/** A estante inteira: os livros quebram em várias prateleiras, com uma guia a cada letra. */
export function FullCase({ books, guides }: { books: Book[]; guides?: boolean }) {
  return (
    <div className="shelf">
      <div className="shelf-wrap">
        {books.map((b, i) => (
          <Fragment key={b.id}>
            {guides && (i === 0 || books[i - 1].letter !== b.letter) && (
              <div>
                <span className="guide" aria-hidden>
                  {b.letter}
                </span>
              </div>
            )}
            <div>
              <Spine book={b} />
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
