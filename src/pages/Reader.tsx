import { ArrowLeft, CheckCheck, ChevronLeft, ChevronRight, ExternalLink, ZoomIn, ZoomOut } from 'lucide-react';
import * as pdfjs from 'pdfjs-dist';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { USE_MOCK } from '../lib/api';
import { DRIVE_KEY, fileUrl, openUrl, previewUrl } from '../lib/drive';
import { useLibrary } from '../store/library';
import { useMine } from '../store/mine';
import type { Book } from '../types';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

/* O leitor: PDF desenhado pelo pdf.js, página a página, lembrando onde parou.
   Outros formatos (EPUB, CBZ…) ou PDF que não deu pra baixar abrem no leitor do próprio Drive. */
export function Reader() {
  const { id = '' } = useParams();
  const book = useLibrary((s) => s.byId[id]);
  const status = useLibrary((s) => s.status);

  if (!book) {
    return (
      <div className="min-h-dvh grid place-items-center text-muted italic">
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
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const task = useRef<RenderTask | null>(null);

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

  // desenha a página na largura da tela
  const draw = useCallback(async () => {
    if (!doc || !canvas.current || !box.current) return;
    task.current?.cancel();
    const pg = await doc.getPage(page);
    const base = pg.getViewport({ scale: 1 });
    const width = Math.min(box.current.clientWidth, 920) * zoom;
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
    await task.current.promise.catch(() => {});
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

  const go = useCallback((d: number) => setPage((p) => Math.min(Math.max(1, p + d), doc?.numPages || 1)), [doc]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') go(1);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(-1);
      else if (e.key === 'Escape') navigate(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, navigate]);

  const last = !!doc && page === doc.numPages;

  return (
    <div className="min-h-dvh flex flex-col bg-wall-2">
      <header className="sticky top-0 z-10 flex items-center gap-3 px-3 sm:px-5 h-14 bg-wall/95 backdrop-blur border-b border-black/10">
        <button type="button" onClick={() => navigate(-1)} className="p-2 -ml-2 rounded text-muted hover:text-fg" aria-label="Voltar para a estante">
          <ArrowLeft size={20} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="font-serif font-semibold truncate leading-tight">{book.title}</p>
          <p className="text-xs text-muted truncate">{book.author}</p>
        </div>
        {mode === 'pdf' && doc && (
          <>
            <button type="button" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))} className="p-2 rounded text-muted hover:text-fg hidden sm:block" aria-label="Diminuir">
              <ZoomOut size={18} />
            </button>
            <button type="button" onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.15).toFixed(2)))} className="p-2 rounded text-muted hover:text-fg hidden sm:block" aria-label="Aumentar">
              <ZoomIn size={18} />
            </button>
          </>
        )}
        {!USE_MOCK && (
          <a href={openUrl(book.id)} target="_blank" rel="noreferrer" className="p-2 rounded text-muted hover:text-fg" title="Abrir no Google Drive" aria-label="Abrir no Google Drive">
            <ExternalLink size={18} />
          </a>
        )}
      </header>

      {mode === 'drive' ? (
        <div className="flex-1 flex flex-col">
          <iframe title={book.title} src={USE_MOCK ? 'about:blank' : previewUrl(book.id)} className="flex-1 w-full bg-paper" allow="autoplay" />
          <p className="px-4 py-2 text-xs text-muted text-center">
            {book.ext === 'pdf' ? 'Lendo pelo visualizador do Drive (o arquivo não pôde ser baixado direto). A página não é guardada aqui.' : 'Arquivo ' + book.ext.toUpperCase() + ': aberto no visualizador do Drive.'}
          </p>
        </div>
      ) : (
        <div ref={box} className="flex-1 w-full max-w-[920px] mx-auto px-2 sm:px-4 py-4 sm:py-6">
          {!doc && (
            <div className="py-24 text-center">
              <p className="italic text-muted">Abrindo o livro…</p>
              <div className="mt-4 mx-auto w-48 h-1 bg-black/10 rounded-full overflow-hidden">
                <div className="h-full bg-accent transition-[width]" style={{ width: Math.round(progress * 100) + '%' }} />
              </div>
            </div>
          )}
          <div className="overflow-x-auto">
            <canvas ref={canvas} className={'mx-auto bg-white shadow-[0_20px_40px_-12px_rgb(60_40_15/0.45)] ' + (doc ? '' : 'hidden')} onClick={(e) => go(e.nativeEvent.offsetX > (e.currentTarget.clientWidth * 2) / 5 ? 1 : -1)} />
          </div>
        </div>
      )}

      {mode === 'pdf' && doc && (
        <footer className="sticky bottom-0 flex items-center justify-center gap-3 sm:gap-5 px-3 h-16 bg-wall/95 backdrop-blur border-t border-black/10">
          <button type="button" onClick={() => go(-1)} disabled={page <= 1} className="btn btn-line !min-h-10 !px-3 disabled:opacity-30" aria-label="Página anterior">
            <ChevronLeft size={20} />
          </button>
          <label className="font-mono text-sm text-muted flex items-center gap-2">
            pág.
            <input
              type="number"
              min={1}
              max={doc.numPages}
              value={page}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (n >= 1 && n <= doc.numPages) setPage(n);
              }}
              className="w-16 bg-white/70 rounded px-2 py-1 text-fg border border-black/10 text-center"
              aria-label="Ir para a página"
            />
            de {doc.numPages}
          </label>
          {last ? (
            <button
              type="button"
              className="btn btn-main !min-h-10"
              onClick={() => {
                mine.finish(book);
                navigate('/minha-estante');
              }}
            >
              <CheckCheck size={18} /> Terminei
            </button>
          ) : (
            <button type="button" onClick={() => go(1)} className="btn btn-line !min-h-10 !px-3" aria-label="Próxima página">
              <ChevronRight size={20} />
            </button>
          )}
        </footer>
      )}
    </div>
  );
}
