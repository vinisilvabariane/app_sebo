import { ShelfRow } from '../components/Bookcase';
import { useLibrary } from '../store/library';
import { useMine } from '../store/mine';
import type { Book, MyItem, MyListName } from '../types';

const SHELVES: { id: MyListName; title: string; empty: string }[] = [
  { id: 'lendo', title: 'Lendo', empty: 'Os livros que você abrir ficam aqui, com a fita na página onde parou.' },
  { id: 'estante', title: 'Para ler', empty: 'Toque em “Guardar na estante” na ficha de um livro.' },
  { id: 'lidos', title: 'Lidos', empty: 'Os livros que você terminar ficam nesta prateleira.' },
];

/* Minha estante: o único lugar do app com cara de livro de verdade. Um móvel de madeira com
   três prateleiras de lombadas: o que está lendo, o que guardou e o que já leu. */
export function MinePage() {
  const mine = useMine();
  const byId = useLibrary((s) => s.byId);
  const books = (list: MyItem[]) => list.map((r) => byId[r.livro]).filter((b): b is Book => !!b);

  return (
    <div className="pt-5 md:pt-10">
      <h1 className="page-title">Minha estante</h1>
      <p className="mt-1 text-sm text-muted">Os livros que você separou, guardados neste aparelho. Toque numa lombada para abrir a ficha.</p>

      <div className="cabinet mt-6 animate-rise">
        {SHELVES.map((s) => {
          const list = books(mine[s.id]);
          return (
            <section key={s.id} aria-labelledby={'prat-' + s.id}>
              <h2 id={'prat-' + s.id} className="cabinet-label">
                {s.title} <span>{list.length}</span>
              </h2>
              <ShelfRow books={list} empty={s.empty} />
            </section>
          );
        })}
      </div>
    </div>
  );
}
