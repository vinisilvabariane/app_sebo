import { BookOpen, BookmarkMinus, BookmarkPlus, CheckCheck, ExternalLink, RotateCcw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { USE_MOCK } from '../lib/api';
import { openUrl, thumbUrl } from '../lib/drive';
import { fmtDate, fmtSize } from '../lib/format';
import { useBackCloses } from '../lib/useBackCloses';
import { useLibrary } from '../store/library';
import { useMine } from '../store/mine';
import { useUi } from '../store/ui';

/* A ficha catalográfica do livro: abre ao puxar uma lombada. */
export function CatalogCard() {
  const id = useUi((s) => s.cardId);
  const openCard = useUi((s) => s.openCard);
  useBackCloses('ficha', id, openCard);
  const b = useLibrary((s) => (id ? s.byId[id] : undefined));
  const mine = useMine();
  const [thumb, setThumb] = useState(true);

  useEffect(() => {
    setThumb(!USE_MOCK);
    if (!id) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && openCard(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [id, openCard]);

  if (!id || !b) return null;
  const close = () => openCard(null);
  const reading = mine.lendo.find((r) => r.livro === b.id);
  const read = mine.lidos.find((r) => r.livro === b.id);
  const saved = mine.estante.some((r) => r.livro === b.id);

  const line = (k: string, v: string) => (
    <div className="flex gap-2 leading-6 h-6">
      <span className="shrink-0 text-ink-soft">{k}</span>
      <span className="flex-1 border-b border-dotted border-ink/30 translate-y-[-6px]" aria-hidden />
      <span className="truncate">{v}</span>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-3 sm:p-6 bg-black/65 backdrop-blur-[2px] animate-fade" onClick={close}>
      <article
        role="dialog"
        aria-modal="true"
        aria-labelledby="ficha-titulo"
        className="card w-full max-w-xl px-5 sm:px-7 pt-3 pb-12 animate-slip max-h-[92dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* cabeçalho da ficha: número de chamada e estante */}
        <header className="flex items-center justify-between h-[34px] mb-[13px]">
          <span className="font-bold text-lg tracking-wider">{b.call}</span>
          <span className="flex items-center gap-3 text-sm">
            Estante {b.shelfName}
            <button type="button" onClick={close} aria-label="Fechar a ficha" className="p-1 -mr-2 rounded hover:bg-black/5">
              <X size={18} />
            </button>
          </span>
        </header>

        <div className="flex gap-4">
          <div className="flex-1 min-w-0">
            <h2 id="ficha-titulo" className="font-bold text-[1.2rem] leading-6 min-h-12 line-clamp-3">
              {b.title}
              {b.cut && '…'}
            </h2>
            <p className="leading-6 h-6 truncate">{b.author || 'Autor não informado no arquivo'}</p>
          </div>
          {thumb && (
            <img
              src={thumbUrl(b.id, 240)}
              alt=""
              onError={() => setThumb(false)}
              className="w-20 sm:w-24 h-fit max-h-36 object-cover object-top rotate-2 shadow-md border border-black/10 mt-1"
            />
          )}
        </div>

        <div className="mt-6 text-[0.95rem]">
          {line('Arquivo', b.ext.toUpperCase() + (b.size ? ' · ' + fmtSize(b.size) : ''))}
          {b.path.length > 0 && line('Pasta', b.path.join(' › '))}
          {b.updated > 0 && line('Na biblioteca desde', fmtDate(b.updated))}
          {reading && line('Parou na', 'pág. ' + reading.p + (reading.n ? ' de ' + reading.n : ''))}
        </div>

        {b.cut && <p className="mt-3 text-sm leading-6 text-ink-soft">O nome deste arquivo foi encurtado quando ele foi copiado: o título pode estar incompleto.</p>}

        {read && (
          <p className="mt-4">
            <span className="stamp">Lido · {fmtDate(read.t)}</span>
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-2">
          <Link to={'/ler/' + b.id} onClick={close} className="btn btn-main">
            <BookOpen size={18} />
            {reading ? 'Continuar da pág. ' + reading.p : 'Abrir o livro'}
          </Link>
          {!read && (
            <button type="button" className="btn btn-line" onClick={() => mine.toggleShelf(b)}>
              {saved ? <BookmarkMinus size={18} /> : <BookmarkPlus size={18} />}
              {saved ? 'Tirar de Para ler' : 'Guardar para ler'}
            </button>
          )}
          {read ? (
            <button type="button" className="btn btn-line" onClick={() => mine.unfinish(b)}>
              <RotateCcw size={18} />
              Desmarcar lido
            </button>
          ) : (
            <button type="button" className="btn btn-line" onClick={() => mine.finish(b)}>
              <CheckCheck size={18} />
              Marcar como lido
            </button>
          )}
          {!USE_MOCK && (
            <a href={openUrl(b.id)} target="_blank" rel="noreferrer" className="btn btn-line" title="Abrir no Google Drive">
              <ExternalLink size={18} />
              Drive
            </a>
          )}
        </div>
      </article>
    </div>
  );
}
