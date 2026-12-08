import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Cover } from '../components/Cover';
import { useLibrary } from '../store/library';
import { useMine } from '../store/mine';
import { useUi } from '../store/ui';
import type { Book, MyItem, MyListName } from '../types';

const TABS: { id: MyListName; label: string; empty: string }[] = [
  { id: 'lendo', label: 'Lendo', empty: 'Nenhum livro aberto. Abra um pela ficha e ele aparece aqui, na página onde você parou.' },
  { id: 'estante', label: 'Para ler', empty: 'Toque em “Para ler” na ficha de um livro para separá-lo aqui.' },
  { id: 'lidos', label: 'Lidos', empty: 'Os livros que você marcar como lidos ficam aqui.' },
];

export function MinePage() {
  const mine = useMine();
  const byId = useLibrary((s) => s.byId);
  const openCard = useUi((s) => s.openCard);
  const [tab, setTab] = useState<MyListName>(() => (mine.lendo.length ? 'lendo' : mine.estante.length ? 'estante' : 'lendo'));
  const items = (list: MyItem[]) => list.map((r) => ({ r, b: byId[r.livro] })).filter((x): x is { r: MyItem; b: Book } => !!x.b);
  const now = TABS.find((t) => t.id === tab)!;
  const list = items(mine[tab]);

  return (
    <div className="pt-6 md:pt-12">
      <h1 className="font-display font-semibold text-[2.6rem] sm:text-6xl leading-none">Minha estante</h1>
      <p className="mt-3 text-muted">Fica guardada neste aparelho.</p>

      <div className="seg mt-6 mb-8" role="group" aria-label="Lista">
        {TABS.map((t) => (
          <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
            <span className="ml-1.5 tabular-nums opacity-60">{items(mine[t.id]).length}</span>
          </button>
        ))}
      </div>

      {list.length ? (
        <ul key={tab} className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-x-4 gap-y-7 animate-rise">
          {list.map(({ r, b }) => {
            const pct = r.n ? Math.min(100, Math.round(((r.p || 1) / r.n) * 100)) : 0;
            const inner = (
              <>
                <Cover book={b} thumb />
                {tab === 'lendo' && (
                  <div className="progress mt-2.5">
                    <span style={{ width: Math.max(pct, 3) + '%' }} />
                  </div>
                )}
                <p className="mt-2 text-sm font-semibold leading-snug line-clamp-2">{b.title}</p>
                <p className="mt-0.5 text-xs text-muted truncate">{tab === 'lendo' ? 'pág. ' + r.p + (r.n ? ' de ' + r.n : '') : b.author}</p>
              </>
            );
            return (
              <li key={b.id} className="min-w-0">
                {tab === 'lendo' ? (
                  <Link to={'/ler/' + b.id} className="block active:scale-[0.97] transition-transform">
                    {inner}
                  </Link>
                ) : (
                  <button type="button" onClick={() => openCard(b.id)} className="block w-full text-left active:scale-[0.97] transition-transform">
                    {inner}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="py-14 max-w-sm text-muted">{now.empty}</p>
      )}
    </div>
  );
}
