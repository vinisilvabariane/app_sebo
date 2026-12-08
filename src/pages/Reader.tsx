import { ArrowLeft, CheckCheck, ChevronLeft, ChevronRight, ExternalLink, ZoomIn, ZoomOut } from 'lucide-react';
import * as pdfjs from 'pdfjs-dist';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookOpening } from '../components/BookOpening';
import { USE_MOCK } from '../lib/api';
import { DRIVE_KEY, fileUrl, openUrl, previewUrl } from '../lib/drive';
import { useLibrary } from '../store/library';
import { useMine } from '../store/mine';
import type { Book } from '../types';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* O leitor: PDF desenhado pelo pdf.js, página a página, lembrando onde parou.
   Outros formatos (EPUB, CBZ…) ou PDF que não deu pra baixar abrem no leitor do próprio Drive. */
export function Reader() {
  const { id = '' } = useParams();
  const book = useLibrary((s) => s.byId[id]);
  const status = useLibrary((s) => s.status);

  if (!book) {
    return (
      <div className="min-h-dvh grid place-items-center text-muted">
        {status === 'loading' || status === 'idle' ? 'Buscando o livro na estante…' : <Link to="/">Este livro não está mais no acervo. Voltar.</Link>}
      </div>
    );
  }
  return <ReaderFor key={book.id} book={book} />;
}

function ReaderFor({ book }: { book: Book }) {
  const navigate = useNavigate();
  const mine = useMine();
  const saved = mine.lendo.find((r) => r.livro === book.id);
  const canPdf = book.ext === 'pdf' && (USE_MOCK || !!DRIVE_KEY);
  const [mode, setMode] = useState<'pdf' | 'drive'>(canPdf ? 'pdf' : 'drive');
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(saved?.p || 1);
  const [zoom, setZoom] = useState(1);
  const [progress, setProgress] = useState(0);
  const [intro, setIntro] = useState(() => !calm());
  const canvas = useRef<HTMLCanvasElement>(null);
  const flip = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const task = useRef<RenderTask | null>(null);
  const flipDir = useRef(0);
  const anim = useRef<Animation | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  // baixa o PDF (em pedaços: as primeiras páginas aparecem antes do arquivo inteiro chegar)
  useEffect(() => {
    if (mode !== 'pdf') return;
    const loading = pdfjs.getDocument({ url: USE_MOCK ? import.meta.env.BASE_URL + 'amostra.pdf' : fileUrl(book.id), rangeChunkSize: 1 << 20 });
    loading.onProgress = (p: { loaded: number; total: number }) => p.total && setProgress(p.loaded / p.total);
    let alive = true;
    loading.promise.then(
      (d) => {
        if (!alive) return;
        setDoc(d);
        setPage((p) => Math.min(Math.max(1, p), d.numPages));
      },
      () => alive && setMode('drive'), // sem chave, sem permissão ou cota estourada: o Drive mostra
    );
    return () => {
      alive = false;
      loading.destroy();
    };
  }, [book.id, mode]);

  // desenha a página na largura da tela; se veio de uma virada, a folha velha gira por cima da nova
  const draw = useCallback(async () => {
    if (!doc || !canvas.current || !box.current) return;
    task.current?.cancel();
    const pg = await doc.getPage(page);
    const base = pg.getViewport({ scale: 1 });
    const pad = getComputedStyle(box.current);
    const room = box.current.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight);
    const width = Math.min(room, 920) * zoom;
    const vp = pg.getViewport({ scale: width / base.width });
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const c = canvas.current;
    c.width = Math.floor(vp.width * dpr);
    c.height = Math.floor(vp.height * dpr);
    c.style.width = Math.floor(vp.width) + 'px';
    c.style.height = Math.floor(vp.height) + 'px';
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    task.current = pg.render({ canvasContext: ctx, canvas: c, viewport: vp });
    try {
      await task.current.promise;
    } catch {
      return; // cancelada por outro desenho: ele termina o serviço
    }
    const dir = flipDir.current;
    flipDir.current = 0;
    const f = flip.current;
    if (!dir || !f) return;
    const deg = dir > 0 ? -100 : 100;
    const a = f.animate(
      [
        { transform: 'perspective(2200px) rotateY(0deg)', filter: 'brightness(1)' },
        { transform: `perspective(2200px) rotateY(${deg * 0.92}deg)`, filter: 'brightness(0.55)', opacity: 1, offset: 0.86 },
        { transform: `perspective(2200px) rotateY(${deg}deg)`, filter: 'brightness(0.5)', opacity: 0 },
      ],
      { duration: 560, easing: 'cubic-bezier(.45,.05,.3,1)' },
    );
    anim.current = a;
    a.onfinish = () => {
      if (anim.current === a) f.style.visibility = 'hidden';
    };
  }, [doc, page, zoom]);

  useEffect(() => {
    draw();
    window.scrollTo(0, 0);
  }, [draw]);
  useEffect(() => {
    const onResize = () => draw();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [draw]);

  // guarda a página (um instante depois de parar de virar)
  const total = doc?.numPages || saved?.n || 0;
  useEffect(() => {
    if (mode === 'pdf' && !doc) return;
    const t = setTimeout(() => mine.setPage(book, mode === 'pdf' ? page : saved?.p || 1, total), 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, doc, mode]);

  /** vira d páginas: copia a página de agora pra folha de cima, que gira quando a nova estiver desenhada */
  const turn = useCallback(
    (d: number) => {
      if (!doc) return;
      const next = Math.min(Math.max(1, page + d), doc.numPages);
      if (next === page) return;
      const c = canvas.current;
      const f = flip.current;
      if (c && f && !calm()) {
        anim.current?.cancel();
        anim.current = null;
        f.width = c.width;
        f.height = c.height;
        f.style.width = c.style.width;
        f.style.height = c.style.height;
        f.getContext('2d')!.drawImage(c, 0, 0);
        // pra frente a folha gira pela lombada da esquerda; pra trás, pela direita
        f.style.transformOrigin = d > 0 ? 'left center' : 'right center';
        f.style.visibility = 'visible';
        flipDir.current = d > 0 ? 1 : -1;
      }
      setPage(next);
    },
    [doc, page],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') turn(1);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') turn(-1);
      else if (e.key === 'Escape') navigate(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [turn, navigate]);

  const n = doc?.numPages || 0;
  const last = !!doc && page === n;

  return (
    <div className="min-h-dvh flex flex-col">
      {intro && <BookOpening book={book} ready={mode === 'drive' || !!doc} progress={progress} onDone={() => setIntro(false)} />}

      <header className="reader-bar top-0 border-b">
        <div className="h-14 flex items-center gap-1 px-2 sm:px-4">
          <button type="button" onClick={() => navigate(-1)} className="icon-btn" aria-label="Voltar para a estante">
            <ArrowLeft size={21} />
          </button>
          <div className="min-w-0 flex-1 px-1">
            <p className="font-display italic font-semibold text-[1.05rem] truncate leading-tight">{book.title}</p>
            <p className="text-xs text-muted truncate">{book.author}</p>
          </div>
          {mode === 'pdf' && doc && (
            <>
              <button type="button" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))} className="icon-btn hidden sm:inline-grid" aria-label="Diminuir">
                <ZoomOut size={19} />
              </button>
              <button type="button" onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.15).toFixed(2)))} className="icon-btn hidden sm:inline-grid" aria-label="Aumentar">
                <ZoomIn size={19} />
              </button>
            </>
          )}
          {!USE_MOCK && (
            <a href={openUrl(book.id)} target="_blank" rel="noreferrer" className="icon-btn" title="Abrir no Google Drive" aria-label="Abrir no Google Drive">
              <ExternalLink size={19} />
            </a>
          )}
        </div>
      </header>

      {mode === 'drive' ? (
        <div className="flex-1 flex flex-col">
          <iframe title={book.title} src={USE_MOCK ? 'about:blank' : previewUrl(book.id)} className="flex-1 w-full bg-paper" allow="autoplay" />
          <p className="px-4 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] text-xs text-muted text-center">
            {book.ext === 'pdf' ? 'Lendo pelo visualizador do Drive: a página onde você parou não fica guardada.' : 'Arquivo ' + book.ext.toUpperCase() + ', aberto no visualizador do Drive.'}
          </p>
        </div>
      ) : (
        <div ref={box} className="flex-1 w-full max-w-[920px] mx-auto px-2 sm:px-4 py-4 sm:py-8">
          {!doc && !intro && (
            <div className="py-24 text-center">
              <p className="text-muted">Abrindo o livro…</p>
              <div className="progress mt-4 mx-auto w-48">
                <span className="!bg-foil" style={{ width: Math.round(progress * 100) + '%' }} />
              </div>
            </div>
          )}
          <div className={zoom > 1 ? 'overflow-x-auto' : ''}>
            <div
              className="relative w-fit mx-auto"
              onTouchStart={(e) => {
                const t = e.touches[0];
                touch.current = { x: t.clientX, y: t.clientY };
              }}
              onTouchEnd={(e) => {
                const s = touch.current;
                touch.current = null;
                if (!s || zoom > 1) return;
                const t = e.changedTouches[0];
                const dx = t.clientX - s.x;
                const dy = t.clientY - s.y;
                // deslizar pro lado vira a página, como num livro
                if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) {
                  swiped.current = true;
                  turn(dx < 0 ? 1 : -1);
                }
              }}
            >
              <canvas
                ref={canvas}
                className={'page-canvas ' + (doc ? '' : 'hidden')}
                onClick={(e) => {
                  if (swiped.current) {
                    swiped.current = false;
                    return;
                  }
                  // toque no terço da esquerda volta; no resto, avança
                  turn(e.nativeEvent.offsetX > e.currentTarget.clientWidth / 3 ? 1 : -1);
                }}
              />
              <canvas ref={flip} className="page-flip" aria-hidden />
            </div>
          </div>
        </div>
      )}

      {mode === 'pdf' && doc && (
        <footer className="reader-bar bottom-0 border-t">
          <div className="max-w-3xl mx-auto h-16 flex items-center gap-2 sm:gap-4 px-2 sm:px-4">
            <button type="button" onClick={() => turn(-1)} disabled={page <= 1} className="icon-btn" aria-label="Página anterior">
              <ChevronLeft size={22} />
            </button>
            <div className="flex-1 min-w-0">
              <input type="range" className="page-range" min={1} max={n} value={page} onChange={(e) => setPage(Number(e.target.value))} aria-label="Ir para a página" />
              <p className="text-center text-xs text-muted tabular-nums -mt-1">
                pág. {page} de {n}
              </p>
            </div>
            {last ? (
              <button
                type="button"
                className="btn btn-gold !min-h-10 !px-4"
                onClick={() => {
                  mine.finish(book);
                  navigate('/minha-estante');
                }}
              >
                <CheckCheck size={18} /> Terminei
              </button>
            ) : (
              <button type="button" onClick={() => turn(1)} className="icon-btn" aria-label="Próxima página">
                <ChevronRight size={22} />
              </button>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}
