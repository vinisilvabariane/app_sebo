import { BookOpen, BookmarkPlus, CheckCheck, ExternalLink, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { USE_MOCK } from '../lib/api';
import { openUrl } from '../lib/drive';
import { fmtDate, fmtSize } from '../lib/format';
import { useBackCloses } from '../lib/useBackCloses';
import { useLibrary } from '../store/library';
import { useMine } from '../store/mine';
import { useUi } from '../store/ui';
import { Cover } from './Cover';

/* A ficha do livro: no celular sobe do pé da tela (e desce arrastando pra baixo); no computador abre no meio. */
export function CatalogCard() {
  const id = useUi((s) => s.cardId);
  const openCard = useUi((s) => s.openCard);
  useBackCloses('ficha', id, openCard);
  const b = useLibrary((s) => (id ? s.byId[id] : undefined));
  const mine = useMine();
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startY = useRef<number | null>(null);

  useEffect(() => {
    if (!id) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && openCard(null);
    window.addEventListener('keydown', onKey);
    // a página de trás não rola enquanto a ficha está aberta
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = before;
    };
  }, [id, openCard]);

  if (!id || !b) return null;
  const close = () => openCard(null);
  const reading = mine.lendo.find((r) => r.livro === b.id);
  const read = mine.lidos.find((r) => r.livro === b.id);
  const saved = mine.estante.some((r) => r.livro === b.id);
  const pct = reading?.n ? Math.min(100, Math.round(((reading.p || 1) / reading.n) * 100)) : 0;

  const meta: [string, string][] = [
    ['Formato', b.ext.toUpperCase() + (b.size ? ' · ' + fmtSize(b.size) : '')],
    ['Estante', b.shelfName + ' · ' + b.call],
  ];
  if (b.path.length) meta.push(['Pasta', b.path.join(' › ')]);
  if (b.updated > 0) meta.push(['No acervo desde', fmtDate(b.updated)]);

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-6 bg-black/65 backdrop-blur-[3px] animate-fade" onClick={close}>
      <article
        role="dialog"
        aria-modal="true"
        aria-labelledby="ficha-titulo"
        className="sheet relative w-full md:max-w-2xl max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-[28px] md:rounded-[28px] px-5 sm:px-8 pt-3 md:pt-8 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:pb-8 animate-sheet md:animate-rise"
        style={{ transform: drag ? `translateY(${drag}px)` : undefined, transition: dragging ? 'none' : 'transform .25s ease' }}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          if (e.currentTarget.scrollTop > 0) return;
          startY.current = e.touches[0].clientY;
          setDragging(true);
        }}
        onTouchMove={(e) => {
          if (startY.current == null) return;
          setDrag(Math.max(0, e.touches[0].clientY - startY.current));
        }}
        onTouchEnd={() => {
          if (startY.current == null) return;
          startY.current = null;
          setDragging(false);
          if (drag > 90) close();
          setDrag(0);
        }}
      >
        {/* a alça de arrastar */}
        <div className="mx-auto mb-5 h-1.5 w-11 rounded-full bg-fg/20 md:hidden" aria-hidden />
        <button type="button" onClick={close} aria-label="Fechar a ficha" className="icon-btn absolute top-4 right-4 hidden md:inline-grid">
          <X size={20} />
        </button>

        <div className="flex gap-5 sm:gap-7">
          <div className="w-28 sm:w-40 shrink-0">
            <Cover key={b.id} book={b} thumb />
          </div>
          <div className="min-w-0 flex-1 md:pr-8">
            <p className="eyebrow text-foil/90">Estante {b.shelfName}</p>
            <h2 id="ficha-titulo" className="mt-2 font-display font-semibold text-[1.6rem] sm:text-4xl leading-[1.1] text-fg line-clamp-4 [overflow-wrap:anywhere]">
              {b.title}
              {b.cut && '…'}
            </h2>
            <p className="mt-2 text-muted">{b.author || 'Autor não informado no arquivo'}</p>

            {reading && (
              <div className="mt-4">
                <div className="progress">
                  <span style={{ width: Math.max(pct, 3) + '%' }} />
                </div>
                <p className="mt-1.5 text-xs text-muted tabular-nums">
                  Parou na pág. {reading.p}
                  {reading.n ? ' de ' + reading.n + ' · ' + pct + '%' : ''}
                </p>
              </div>
            )}
            {read && <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-foil"><CheckCheck size={16} /> Lido em {fmtDate(read.t)}</p>}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <Link to={'/ler/' + b.id} onClick={close} className="btn btn-gold flex-1 sm:flex-none">
            <BookOpen size={18} />
            {reading ? 'Continuar da pág. ' + reading.p : 'Ler agora'}
          </Link>
          {!read && (
            <button type="button" className="btn btn-ghost" aria-pressed={saved} onClick={() => mine.toggleShelf(b)}>
              <BookmarkPlus size={18} />
              {saved ? 'Em Para ler' : 'Para ler'}
            </button>
          )}
          <button type="button" className="btn btn-ghost" aria-pressed={!!read} onClick={() => (read ? mine.unfinish(b) : mine.finish(b))}>
            <CheckCheck size={18} />
            {read ? 'Lido' : 'Marcar lido'}
          </button>
          {!USE_MOCK && (
            <a href={openUrl(b.id)} target="_blank" rel="noreferrer" className="btn btn-ghost !px-3.5" title="Abrir no Google Drive" aria-label="Abrir no Google Drive">
              <ExternalLink size={18} />
            </a>
          )}
        </div>

        <dl className="meta mt-6">
          {meta.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd title={v}>{v}</dd>
            </div>
          ))}
        </dl>

        {b.cut && <p className="mt-4 text-sm leading-6 text-muted">O nome deste arquivo foi encurtado quando ele foi copiado: o título pode estar incompleto.</p>}
      </article>
    </div>
  );
}
