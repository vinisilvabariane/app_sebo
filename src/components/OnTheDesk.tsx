import { Link } from 'react-router-dom';
import { useLibrary } from '../store/library';
import { useMine } from '../store/mine';
import { Cover } from './Cover';

/* "Continuar lendo": os livros abertos, com a página onde parou. */
export function OnTheDesk() {
  const lendo = useMine((s) => s.lendo);
  const byId = useLibrary((s) => s.byId);
  const items = lendo.map((r) => ({ r, b: byId[r.livro] })).filter((x) => x.b).slice(0, 12);
  if (!items.length) return null;

  return (
    <section aria-labelledby="continuar" className="mb-12 animate-rise">
      <h2 id="continuar" className="font-display font-semibold text-2xl text-fg mb-4">
        Continuar lendo
      </h2>
      <div className="flex gap-4 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-2 snap-x snap-mandatory">
        {items.map(({ r, b }) => {
          const pct = r.n ? Math.min(100, Math.round(((r.p || 1) / r.n) * 100)) : 0;
          return (
            <Link key={b.id} to={'/ler/' + b.id} className="group w-[7.5rem] sm:w-36 shrink-0 snap-start active:scale-[0.97] transition-transform">
              <Cover book={b} thumb />
              <div className="progress mt-2.5">
                <span style={{ width: Math.max(pct, 3) + '%' }} />
              </div>
              <p className="mt-2 text-sm font-semibold leading-snug line-clamp-2 group-hover:text-foil">{b.title}</p>
              <p className="mt-0.5 text-xs text-muted tabular-nums">
                pág. {r.p}
                {r.n ? ' de ' + r.n : ''}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
