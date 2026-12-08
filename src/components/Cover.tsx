import { useState, type CSSProperties } from 'react';
import { USE_MOCK } from '../lib/api';
import { thumbUrl } from '../lib/drive';
import type { Book } from '../types';
import { spineLook } from './Spine';

/* A capa do livro: pano na cor da lombada, com o título estampado a ouro.
   thumb = tenta pôr por cima a primeira página do arquivo (o Drive gera); se não houver, fica o pano.
   mini = capa pequena demais pra título: só a inicial. */
export function Cover({ book, thumb = false, mini = false, className = '' }: { book: Book; thumb?: boolean; mini?: boolean; className?: string }) {
  const look = spineLook(book);
  const [img, setImg] = useState(thumb && !USE_MOCK);
  const [on, setOn] = useState(false);

  return (
    <div className={'cover ' + className} style={{ '--c': look.c, '--t': look.t } as CSSProperties} aria-hidden>
      <span className="cover-frame" />
      {mini ? (
        <span className="cover-initial">{book.letter === '#' ? book.title.slice(0, 1) : book.letter}</span>
      ) : (
        <>
          <span className="cover-title">{book.title}</span>
          <span className="cover-rule" />
          {book.author && <span className="cover-author">{book.author}</span>}
        </>
      )}
      {img && (
        <img
          src={thumbUrl(book.id, mini ? 120 : 400)}
          alt=""
          loading="lazy"
          decoding="async"
          data-on={on || undefined}
          onLoad={() => setOn(true)}
          onError={() => setImg(false)}
        />
      )}
    </div>
  );
}
