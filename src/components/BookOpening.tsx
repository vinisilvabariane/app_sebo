import { useEffect, useState } from 'react';
import { hash } from '../lib/format';
import type { Book } from '../types';
import { Cover } from './Cover';
import { spineLook } from './Spine';

/* A guarda do livro: papel marmorizado. Faixas de cor torcidas por um ruído (feTurbulence),
   do jeito que a tinta corre na bacia do marmorizador. O desenho muda de livro pra livro. */
function Marble({ seed, color }: { seed: number; color: string }) {
  const id = 'marmore-' + seed;
  const bands = [color, '#efe4cc', '#d6b46a', '#1f2b27', color, '#efe4cc', '#8f3b2c', '#efe4cc'];
  return (
    <svg viewBox="0 0 100 150" preserveAspectRatio="none" className="block w-full h-full rounded-[3px]">
      <filter id={id}>
        <feTurbulence type="fractalNoise" baseFrequency="0.018 0.05" numOctaves={3} seed={seed} result="ruido" />
        <feDisplacementMap in="SourceGraphic" in2="ruido" scale={42} xChannelSelector="R" yChannelSelector="G" />
      </filter>
      <rect width="100" height="150" fill="#efe4cc" />
      <g filter={`url(#${id})`}>
        {Array.from({ length: 26 }, (_, i) => (
          <rect key={i} x={-30} y={-30 + i * 8.5} width={160} height={5 + (i % 3)} fill={bands[i % bands.length]} />
        ))}
      </g>
    </svg>
  );
}

/** Abertura do leitor: o livro fechado aparece (e respira enquanto o arquivo baixa); quando o livro
    está pronto, a capa gira, mostra a guarda marmorizada e a folha de rosto, e a sala some. */
export function BookOpening({ book, ready, progress, onDone }: { book: Book; ready: boolean; progress: number; onDone: () => void }) {
  const [phase, setPhase] = useState<'closed' | 'open' | 'gone'>('closed');
  const [minTime, setMinTime] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMinTime(true), 750);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (ready && minTime && phase === 'closed') setPhase('open');
  }, [ready, minTime, phase]);
  useEffect(() => {
    if (phase === 'open') {
      const t = setTimeout(() => setPhase('gone'), 1150);
      return () => clearTimeout(t);
    }
    if (phase === 'gone') {
      const t = setTimeout(onDone, 450);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const seed = hash(book.id) % 997;
  return (
    <div className="opening" data-phase={phase} onClick={() => phase !== 'closed' && onDone()} aria-hidden>
      <div className="book3d-in">
        <div className="book3d">
          <div className="book3d-pages">
            <span className="eyebrow text-ink-soft" style={{ fontSize: '6cqi' }}>
              Sebo
            </span>
            <span className="font-book italic font-semibold leading-tight line-clamp-4 [overflow-wrap:anywhere]" style={{ fontSize: '11cqi' }}>
              {book.title}
            </span>
            <span className="w-1/5 h-px bg-ink/40" />
            {book.author && (
              <span className="uppercase tracking-[0.14em] text-ink-soft line-clamp-2" style={{ fontSize: '6.5cqi' }}>
                {book.author}
              </span>
            )}
          </div>
          <div className="book3d-cover">
            <div className="book3d-face">
              <Cover book={book} cloth />
            </div>
            <div className="book3d-face book3d-back">
              <Marble seed={seed} color={spineLook(book).c} />
            </div>
          </div>
        </div>
      </div>
      <div className="opening-progress" style={{ visibility: phase === 'closed' && progress > 0 ? 'visible' : 'hidden' }}>
        <span style={{ width: Math.round(progress * 100) + '%' }} />
      </div>
    </div>
  );
}
