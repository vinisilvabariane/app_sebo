import { ArrowLeft, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Cover } from '../components/Cover';
import { fmtNum, norm, plural, storage } from '../lib/format';
import { allBooks, useLibrary } from '../store/library';
import { useUi } from '../store/ui';
import type { Book } from '../types';

const PAGE = 60;
const RECENT = 'sebo-buscas-v1';
const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '#'];
const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

/** minúsculas e sem acento, letra a letra (pra achar onde grifar no título original) */
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** grifa no texto o trecho que bateu com a busca */
function Hl({ text, q }: { text: string; q: string }) {
  const chars = [...text];
  const folded = chars.map(fold);
  if (!q.trim() || folded.some((c) => c.length !== 1)) return <>{text}</>;
  const hay = folded.join('');
  const whole = fold(q.trim()).replace(/\s+/g, ' ');
  let at = hay.indexOf(whole);
  let len = whole.length;
  if (at < 0) {
    const word = whole.split(' ').find((w) => w.length > 1 && hay.includes(w));
    if (!word) return <>{text}</>;
    at = hay.indexOf(word);
    len = word.length;
  }
  return (
    <>
      {chars.slice(0, at).join('')}
      <mark>{chars.slice(at, at + len).join('')}</mark>
      {chars.slice(at + len).join('')}
    </>
  );
}

/* Buscar: por título (ou título e autor), com os títulos que começam com a busca primeiro.
   Sem nada digitado: as últimas buscas e o índice de A a Z. */
export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const letra = params.get('letra') || '';
  const tudo = params.get('em') === 'tudo';
  const shelves = useLibrary((s) => s.shelves);
  const openCard = useUi((s) => s.openCard);
  const [limit, setLimit] = useState(PAGE);
  const [recent, setRecent] = useState<string[]>(() => storage.get<string[]>(RECENT, []));
  const input = useRef<HTMLInputElement>(null);

  const set = (next: { q?: string; letra?: string; em?: boolean }) => {
    const p: Record<string, string> = {};
    const nq = next.q ?? q;
    const nl = next.letra ?? letra;
    if (nq) p.q = nq;
    else if (nl) p.letra = nl;
    if (next.em ?? tudo) p.em = 'tudo';
    setParams(p, { replace: true });
  };

  // o índice: título e autor já sem acento, montado uma vez por acervo
  const index = useMemo(() => allBooks(shelves).map((b) => ({ b, t: norm(b.title), a: norm(b.author) })), [shelves]);
  const perLetter = useMemo(() => {
    const n: Record<string, number> = {};
    index.forEach((x) => (n[x.b.letter] = (n[x.b.letter] || 0) + 1));
    return n;
  }, [index]);

  const found = useMemo((): Book[] => {
    if (!q && letra) return index.filter((x) => x.b.letter === letra).map((x) => x.b).sort((a, b) => collator.compare(a.title, b.title));
    const words = q.split(/\s+/).map(norm).filter(Boolean);
    if (!words.length) return [];
    const whole = words.join('');
    const hits: [number, Book][] = [];
    for (const x of index) {
      // 0 = o título começa com a busca, 1 = tem a busca no meio, 2 = tem todas as palavras, 3 = bateu com o autor
      let s = -1;
      if (x.t.startsWith(whole)) s = 0;
      else if (x.t.includes(whole)) s = 1;
      else if (words.every((w) => x.t.includes(w))) s = 2;
      else if (tudo && words.every((w) => x.t.includes(w) || x.a.includes(w))) s = 3;
      if (s >= 0) hits.push([s, x.b]);
    }
    hits.sort((a, b) => a[0] - b[0] || collator.compare(a[1].title, b[1].title));
    return hits.map((h) => h[1]);
  }, [index, q, letra, tudo]);

  useEffect(() => setLimit(PAGE), [q, letra, tudo]);

  const open = (b: Book) => {
    if (q.trim()) {
      const next = [q.trim(), ...recent.filter((r) => r.toLowerCase() !== q.trim().toLowerCase())].slice(0, 8);
      setRecent(next);
      storage.set(RECENT, next);
    }
    openCard(b.id);
  };

  const idle = !q && !letra;

  return (
    <div className="max-w-3xl">
      <div className="under-top -mx-4 px-4 sm:-mx-6 sm:px-6 pt-4 pb-3">
        <label className="searchbox">
          {letra && !q ? (
            <button type="button" onClick={() => set({ letra: '' })} className="-ml-1 text-fg" aria-label="Voltar ao índice">
              <ArrowLeft size={19} />
            </button>
          ) : (
            <Search size={19} className={q ? 'text-foil' : ''} />
          )}
          <input
            ref={input}
            type="search"
            enterKeyHint="search"
            autoFocus={idle}
            autoComplete="off"
            value={q}
            onChange={(e) => set({ q: e.target.value, letra: '' })}
            placeholder={letra ? 'Títulos com ' + letra : 'Título do livro'}
            aria-label={tudo ? 'Buscar por título ou autor' : 'Buscar por título'}
          />
          {q && (
            <button
              type="button"
              onClick={() => {
                set({ q: '' });
                input.current?.focus();
              }}
              className="grid place-items-center w-7 h-7 -mr-1.5 rounded-full bg-fg/15 text-fg"
              aria-label="Limpar a busca"
            >
              <X size={15} />
            </button>
          )}
        </label>
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="seg" role="group" aria-label="Buscar em">
            <button type="button" aria-pressed={!tudo} onClick={() => set({ em: false })}>
              Título
            </button>
            <button type="button" aria-pressed={tudo} onClick={() => set({ em: true })}>
              Título e autor
            </button>
          </div>
          {!idle && (
            <p className="text-sm text-muted tabular-nums" aria-live="polite">
              {plural(found.length, 'livro', 'livros')}
            </p>
          )}
        </div>
      </div>

      {idle && (
        <div className="pt-4 animate-rise">
          {recent.length > 0 && (
            <section className="mb-9">
              <div className="flex items-center justify-between mb-3">
                <h2 className="eyebrow text-muted">Buscas recentes</h2>
                <button
                  type="button"
                  className="text-sm font-semibold text-foil"
                  onClick={() => {
                    setRecent([]);
                    storage.remove(RECENT);
                  }}
                >
                  Limpar
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recent.map((r) => (
                  <button key={r} type="button" className="chip" onClick={() => set({ q: r })}>
                    {r}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="font-display font-semibold text-2xl">Títulos de A a Z</h2>
            <p className="mt-1 mb-4 text-sm text-muted">Pela primeira letra do título, sem contar “O”, “A”, “Os”, “As”.</p>
            <div className="grid grid-cols-5 sm:grid-cols-7 gap-2">
              {LETTERS.map((l) => (
                <button key={l} type="button" className="letter-key" disabled={!perLetter[l]} onClick={() => set({ letra: l, q: '' })} aria-label={'Títulos com ' + l + ': ' + fmtNum(perLetter[l] || 0)}>
                  {l}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {!idle && found.length === 0 && (
        <div className="py-16 text-center">
          <p className="font-display text-2xl">Nenhum título com “{q}”.</p>
          <p className="mt-2 text-muted">{tudo ? 'Tente uma palavra só, ou o sobrenome do autor.' : 'Tente uma palavra só, ou busque também pelo autor.'}</p>
          {!tudo && (
            <button type="button" className="btn btn-ghost mt-5" onClick={() => set({ em: true })}>
              Buscar em título e autor
            </button>
          )}
        </div>
      )}

      {found.length > 0 && (
        <>
          {letra && !q && <h2 className="font-display italic font-semibold text-5xl foil mt-3 mb-1">{letra}</h2>}
          <ul>
            {found.slice(0, limit).map((b) => (
              <li key={b.id}>
                <button type="button" className="result" onClick={() => open(b)}>
                  <div className="w-11 shrink-0">
                    <Cover book={b} mini thumb />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug line-clamp-2">
                      <Hl text={b.title} q={q} />
                    </p>
                    <p className="mt-0.5 text-sm text-muted truncate">{b.author ? tudo ? <Hl text={b.author} q={q} /> : b.author : 'Autor não informado'}</p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-muted tabular-nums">
                    {b.shelfName.length <= 4 ? b.shelfName : b.ext.toUpperCase()}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {found.length > limit && (
            <button type="button" className="btn btn-ghost w-full mt-5" onClick={() => setLimit((n) => n + PAGE)}>
              Mostrar mais {fmtNum(Math.min(PAGE, found.length - limit))}
            </button>
          )}
        </>
      )}
    </div>
  );
}
