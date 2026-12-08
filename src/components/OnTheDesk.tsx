import { Link } from 'react-router-dom';
import { useLibrary } from '../store/library';
import { useMine } from '../store/mine';
import { spineLook } from './Spine';

/* "Na mesa": os livros abertos, com a página onde parou. */
export function OnTheDesk() {
  const lendo = useMine((s) => s.lendo);
  const byId = useLibrary((s) => s.byId);
  const items = lendo.map((r) => ({ r, b: byId[r.livro] })).filter((x) => x.b).slice(0, 4);
  if (!items.length) return null;

  return (
    <section aria-labelledby="na-mesa" className="mb-14 animate-rise">
      <h2 id="na-mesa" className="eyebrow text-accent mb-4">
        Na mesa
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(({ r, b }) => {
          const look = spineLook(b);
          const pct = r.n ? Math.min(100, Math.round((r.p! / r.n) * 100)) : 0;
          return (
            <Link
              key={b.id}
              to={'/ler/' + b.id}
              className="group flex gap-3 p-3 rounded bg-white/55 border border-wood/50 hover:border-accent transition-colors"
            >
              {/* o livro deitado: a capa vista de cima, na cor do pano */}
              <span className="w-12 h-16 shrink-0 rounded-sm shadow-md" style={{ background: look.c, boxShadow: 'inset -4px 0 0 rgb(0 0 0 / .25)' }} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-serif font-semibold leading-tight line-clamp-2 group-hover:text-accent">{b.title}</span>
                <span className="block text-sm text-muted truncate">{b.author}</span>
                <span className="mt-2 flex items-center gap-2 font-mono text-xs text-muted">
                  <span className="h-1 flex-1 bg-black/10 rounded-full overflow-hidden">
                    <span className="block h-full bg-accent" style={{ width: pct + '%' }} />
                  </span>
                  pág. {r.p}
                  {r.n ? '/' + r.n : ''}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
