import { useState, type CSSProperties } from 'react';
import { USE_MOCK } from '../lib/api';
import { thumbUrl } from '../lib/drive';
import { hash } from '../lib/format';
import type { Book } from '../types';
import { spineLook } from './Spine';

/* Cores das capas lisas: tons sóbrios, todos com texto branco legível. */
const FLAT = ['#3f5966', '#6b4e3d', '#4d5f3f', '#5c4a6b', '#7a3e3e', '#35606a', '#6b6146', '#444b57', '#7b5534', '#3d4f74'];

/* A capa do livro. Lisa, com título e autor (como um e-reader mostra documentos pessoais);
   thumb = tenta pôr por cima a primeira página do arquivo, que o Drive gera.
   cloth = capa de pano com título a ouro (só na abertura dos livros da Minha estante).
   mini = pequena demais pra título: só a inicial. */
export function Cover({ book, thumb = false, mini = false, cloth = false, className = '' }: { book: Book; thumb?: boolean; mini?: boolean; cloth?: boolean; className?: string }) {
  const look = spineLook(book);
  const [img, setImg] = useState(thumb && !USE_MOCK);
  const [on, setOn] = useState(false);
  const style = (cloth ? { '--c': look.c, '--t': look.t } : { '--c': FLAT[hash(book.id) % FLAT.length] }) as unknown as CSSProperties;

  return (
    <div className={'cover ' + className} style={style} data-cloth={cloth || undefined} aria-hidden>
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
