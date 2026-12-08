import { ArrowLeft, CheckCheck, ExternalLink, Minus, Plus, Type } from 'lucide-react';
import * as pdfjs from 'pdfjs-dist';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookOpening } from '../components/BookOpening';
import { api, USE_MOCK } from '../lib/api';
import { DRIVE_KEY, fileUrl, openUrl, previewUrl } from '../lib/drive';
import { storage } from '../lib/format';
import { getCached, putCached } from '../lib/pdfCache';
import { useLibrary } from '../store/library';
import { useMine } from '../store/mine';
import type { Book } from '../types';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type Theme = 'branco' | 'sepia' | 'preto';
const THEMES: { id: Theme; label: string; bg: string; fg: string }[] = [
  { id: 'branco', label: 'Branco', bg: '#ffffff', fg: '#111' },
  { id: 'sepia', label: 'Sépia', bg: '#f4ecd8', fg: '#5b4636' },
  { id: 'preto', label: 'Preto', bg: '#000000', fg: '#ddd' },
];
const THEME_KEY = 'sebo-leitor-tema';
/** o Apps Script entrega PDF até esse tamanho; maior que isso abre no leitor do Drive */
const MAX_SCRIPT = 25 * 1024 * 1024;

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
  const canPdf = book.ext === 'pdf' && (USE_MOCK || !!DRIVE_KEY || book.size <= MAX_SCRIPT);
  const [mode, setMode] = useState<'pdf' | 'drive'>(canPdf ? 'pdf' : 'drive');
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(saved?.p || 1);
  const [zoom, setZoom] = useState(1);
  const [progress, setProgress] = useState(0);
  // o livro só se abre em 3D quando sai da Minha estante; do resto do acervo abre direto
  const [intro, setIntro] = useState(() => {
    const m = useMine.getState();
    const mineHas = [m.lendo, m.estante, m.lidos].some((l) => l.some((r) => r.livro === book.id));
    return mineHas && !calm();
  });
  const [theme, setTheme] = useState<Theme>(() =>
    storage.get<Theme>(THEME_KEY, window.matchMedia('(prefers-color-scheme: dark)').matches ? 'preto' : 'branco'),
  );
  const [chrome, setChrome] = useState(true);
  const [menu, setMenu] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const flip = useRef<HTMLCanvasElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const task = useRef<RenderTask | null>(null);
  const flipDir = useRef(0);
  const anim = useRef<Animation | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  // baixa o PDF: com chave do Drive vem em pedaços (as primeiras páginas aparecem antes);
  // sem chave vem inteiro pelo Apps Script e fica guardado no aparelho pra próxima vez
  useEffect(() => {
    if (mode !== 'pdf') return;
    let alive = true;
    let loading: ReturnType<typeof pdfjs.getDocument> | null = null;
    const ctl = new AbortController();
    const open = (src: Parameters<typeof pdfjs.getDocument>[0]) => {
      loading = pdfjs.getDocument(src);
      loading.onProgress = (p: { loaded: number; total: number }) => p.total && setProgress(p.loaded / p.total);
      return loading.promise;
    };
    (async () => {
      if (USE_MOCK) return open({ url: import.meta.env.BASE_URL + 'amostra.pdf' });
      if (DRIVE_KEY) return open({ url: fileUrl(book.id), rangeChunkSize: 1 << 20 });
      let data = await getCached(book.id);
      if (!data) {
        data = await api.file(book.id, book.size, (p) => alive && setProgress(p), ctl.signal);
        await putCached(book.id, data);
      }
      if (!alive) throw new Error('saiu');
      return open({ data });
    })().then(
      (d) => {
        if (!alive) return;
        setDoc(d);
        setPage((p) => Math.min(Math.max(1, p), d.numPages));
      },
      () => alive && setMode('drive'), // servidor antigo, arquivo grande, sem permissão: o Drive mostra
    );
    return () => {
      alive = false;
      ctl.abort();
      loading?.destroy();
    };
  }, [book.id, book.size, mode]);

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
    // a folha gira pela lombada, encurvando no meio do caminho, e escurece ao deitar do outro lado
    const deg = dir > 0 ? -1 : 1;
    const a = f.animate(
      [
        { transform: 'perspective(1800px) rotateY(0deg) skewY(0deg)', filter: 'brightness(1)', opacity: 1 },
        { transform: `perspective(1800px) rotateY(${deg * 45}deg) skewY(${deg * 3}deg)`, filter: 'brightness(0.92)', opacity: 1, offset: 0.45 },
        { transform: `perspective(1800px) rotateY(${deg * 88}deg) skewY(${deg * 1}deg)`, filter: 'brightness(0.6)', opacity: 1, offset: 0.85 },
        { transform: `perspective(1800px) rotateY(${deg * 100}deg)`, filter: 'brightness(0.5)', opacity: 0 },
      ],
      { duration: 650, easing: 'cubic-bezier(.4,.1,.3,1)' },
    );
    // a sombra que a folha joga na página nova, vindo do lado da lombada
    const sh = shade.current;
    if (sh) {
      sh.style.background = `linear-gradient(${dir > 0 ? 90 : 270}deg, rgb(0 0 0 / .38), rgb(0 0 0 / .12) 35%, transparent 70%)`;
      sh.animate([{ opacity: 1 }, { opacity: 0.7, offset: 0.5 }, { opacity: 0 }], { duration: 650, easing: 'ease-out' });
    }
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

  // as barras somem sozinhas uns segundos depois que a página aparece
  useEffect(() => {
    if (!doc) return;
    const t = setTimeout(() => setChrome(false), 3000);
    return () => clearTimeout(t);
  }, [doc]);
  useEffect(() => storage.set(THEME_KEY, theme), [theme]);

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

  const pct = n ? Math.round((page / n) * 100) : 0;
  const tap = (e: React.MouseEvent<HTMLElement>) => {
    if (swiped.current) {
      swiped.current = false;
      return;
    }
    // como num e-reader: borda esquerda volta, borda direita avança, o meio mostra ou esconde as barras
    const x = e.clientX / window.innerWidth;
    if (menu) setMenu(false);
    else if (x < 0.3) turn(-1);
    else if (x > 0.7) turn(1);
    else setChrome((c) => !c);
  };

  return (
    <div className="reader" data-theme={mode === 'pdf' ? theme : 'branco'} data-chrome={chrome || menu || mode === 'drive' || !doc ? 'on' : 'off'}>
      {intro && <BookOpening book={book} ready={mode === 'drive' || !!doc} progress={progress} onDone={() => setIntro(false)} />}

      <header className="reader-bar top-0 border-b">
        <div className="h-13 flex items-center gap-1 px-2 sm:px-4">
          <button type="button" onClick={() => navigate(-1)} className="icon-btn" aria-label="Voltar">
            <ArrowLeft size={21} />
          </button>
          <div className="min-w-0 flex-1 px-1">
            <p className="font-semibold text-[0.95rem] truncate leading-tight">{book.title}</p>
            {book.author && <p className="text-xs text-muted truncate">{book.author}</p>}
          </div>
          {mode === 'pdf' && doc && (
            <button type="button" onClick={() => setMenu((m) => !m)} className="icon-btn" aria-label="Aparência da página" aria-expanded={menu}>
              <Type size={20} />
            </button>
          )}
          {!USE_MOCK && (
            <a href={openUrl(book.id)} target="_blank" rel="noreferrer" className="icon-btn" title="Abrir no Google Drive" aria-label="Abrir no Google Drive">
              <ExternalLink size={19} />
            </a>
          )}
        </div>
        {menu && (
          <div className="border-t border-line px-4 py-4 max-w-md mx-auto animate-fade">
            <p className="eyebrow mb-2">Cor da página</p>
            <div className="grid grid-cols-3 gap-2">
              {THEMES.map((t) => (
                <button key={t.id} type="button" className="swatch" aria-pressed={theme === t.id} onClick={() => setTheme(t.id)}>
                  <span style={{ background: t.bg, color: t.fg }}>Aa</span>
                  {t.label}
                </button>
              ))}
            </div>
            <p className="eyebrow mt-4 mb-2">Tamanho</p>
            <div className="flex items-center gap-3">
              <button type="button" className="btn btn-ghost !px-3.5" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))} aria-label="Diminuir a página">
                <Minus size={18} />
              </button>
              <span className="flex-1 text-center text-sm tabular-nums">{Math.round(zoom * 100)}%</span>
              <button type="button" className="btn btn-ghost !px-3.5" onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.15).toFixed(2)))} aria-label="Aumentar a página">
                <Plus size={18} />
              </button>
            </div>
          </div>
        )}
      </header>

      {mode === 'drive' ? (
        <div className="h-dvh flex flex-col pt-[calc(3.25rem+env(safe-area-inset-top))]">
          <iframe title={book.title} src={USE_MOCK ? 'about:blank' : previewUrl(book.id)} className="flex-1 w-full bg-bg-2" allow="autoplay" />
          <p className="px-4 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] text-xs text-muted text-center bg-bg">
            {book.ext === 'pdf' ? 'Lendo pelo visualizador do Drive: a página onde você parou não fica guardada.' : 'Arquivo ' + book.ext.toUpperCase() + ', aberto no visualizador do Drive.'}
          </p>
        </div>
      ) : (
        <div
          ref={box}
          className="min-h-dvh w-full max-w-[920px] mx-auto px-2 sm:px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(2.5rem+env(safe-area-inset-bottom))] select-none"
          onClick={doc ? tap : undefined}
          onTouchStart={(e) => {
            const t = e.touches[0];
            touch.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            const s0 = touch.current;
            touch.current = null;
            if (!s0 || zoom > 1) return;
            const t = e.changedTouches[0];
            const dx = t.clientX - s0.x;
            const dy = t.clientY - s0.y;
            // deslizar pro lado vira a página, como num livro
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) {
              swiped.current = true;
              turn(dx < 0 ? 1 : -1);
            }
          }}
        >
          {!doc && !intro && (
            <div className="pt-40 text-center">
              <p className="text-muted">Abrindo o livro…</p>
              <div className="progress mt-4 mx-auto w-48">
                <span style={{ width: Math.round(progress * 100) + '%' }} />
              </div>
            </div>
          )}
          <div className={'page-stage ' + (zoom > 1 ? 'overflow-x-auto' : '')}>
            <div className="relative w-fit mx-auto">
              <canvas ref={canvas} className={'page-canvas ' + (doc ? '' : 'hidden')} />
              <div ref={shade} className="page-shade" aria-hidden />
              <canvas ref={flip} className="page-flip" aria-hidden />
            </div>
          </div>
        </div>
      )}

      {mode === 'pdf' && doc && (
        <>
          <p className="reader-foot" aria-hidden>
            pág. {page} de {n} · {pct}%
          </p>
          <footer className="reader-bar bottom-0 border-t">
            <div className="max-w-3xl mx-auto h-16 flex items-center gap-3 px-4">
              <div className="flex-1 min-w-0">
                <input type="range" className="page-range" min={1} max={n} value={page} onChange={(e) => setPage(Number(e.target.value))} aria-label="Ir para a página" />
                <p className="text-center text-xs text-muted tabular-nums -mt-0.5">
                  pág. {page} de {n} · {pct}%
                </p>
              </div>
              {last && (
                <button
                  type="button"
                  className="btn btn-primary !min-h-10 !px-4"
                  onClick={() => {
                    mine.finish(book);
                    navigate('/minha-estante');
                  }}
                >
                  <CheckCheck size={18} /> Terminei
                </button>
              )}
            </div>
          </footer>
        </>
      )}
    </div>
  );
}
