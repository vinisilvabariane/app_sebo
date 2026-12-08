import { Check } from 'lucide-react';
import type { CSSProperties } from 'react';
import { hash } from '../lib/format';
import { useMine } from '../store/mine';
import { useUi } from '../store/ui';
import type { Book } from '../types';

/* Pano das capas duras: [cor do pano, cor do título]. */
const CLOTH: [string, string][] = [
  ['#7a2e2a', '#f1e8d6'], // vinho
  ['#233a5e', '#e6cf8f'], // azul-marinho com dourado
  ['#2f5a3f', '#f1e8d6'], // verde-garrafa
  ['#b8862b', '#1a1410'], // mostarda
  ['#5a3550', '#f1e8d6'], // ameixa
  ['#4a5560', '#f1e8d6'], // ardósia
  ['#9a4a2a', '#f6e6cf'], // ferrugem
  ['#d9cba8', '#3a2a1c'], // linho cru
  ['#1f1b18', '#c8a24a'], // preto com dourado
  ['#2d5e5e', '#f1e8d6'], // petróleo
  ['#8c6a4a', '#f6ecd8'], // couro claro
  ['#6e1f2e', '#e6cf8f'], // bordô com dourado
];

/** Largura pelo tamanho do arquivo (livro grosso, lombada larga), altura e pano pelo nome. */
export function spineLook(b: Book) {
  const h = hash(b.id + b.file);
  const mb = Math.max(b.size, 1) / 1_048_576;
  const w = Math.round(Math.min(48, Math.max(24, 26 + Math.log2(mb + 0.5) * 6)));
  const [c, t] = CLOTH[h % CLOTH.length];
  return { w, h: 138 + (h >> 4) % 40, c, t, bands: (h >> 9) % 3 };
}

export function Spine({ book, lean }: { book: Book; lean?: boolean }) {
  const openCard = useUi((s) => s.openCard);
  const reading = useMine((s) => s.lendo.some((r) => r.livro === book.id));
  const read = useMine((s) => s.lidos.some((r) => r.livro === book.id));
  const look = spineLook(book);
  const style = { '--w': look.w + 'px', '--h': look.h + 'px', '--c': look.c, '--t': look.t } as CSSProperties;
  const thin = look.w < 30;

  return (
    <button
      type="button"
      className="spine"
      style={style}
      data-w={thin ? 'fino' : undefined}
      data-reading={reading || undefined}
      data-lean={lean || undefined}
      onClick={() => openCard(book.id)}
      title={book.title + (book.author ? ' — ' + book.author : '')}
      aria-label={book.title + (book.author ? ', de ' + book.author : '') + (reading ? ' (lendo)' : read ? ' (lido)' : '')}
    >
      {look.bands !== 2 && <span className="spine-band" aria-hidden />}
      <span className="spine-title">{book.title}</span>
      {book.author && !thin && <span className="spine-author">{book.author.split(' ').slice(-1)[0]}</span>}
      {look.bands === 1 && <span className="spine-band" aria-hidden />}
      {read && (
        <span className="spine-read" aria-hidden>
          <Check size={10} strokeWidth={3.5} />
        </span>
      )}
      <span className="spine-call" aria-hidden>
        {book.letter}
        <br />
        {book.call.slice(-3)}
      </span>
    </button>
  );
}
