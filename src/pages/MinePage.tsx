import { ShelfRow } from '../components/Bookcase';
import { plural } from '../lib/format';
import { useLibrary } from '../store/library';
import { useMine } from '../store/mine';
import type { Book, MyItem } from '../types';

export function MinePage() {
  const { lendo, estante, lidos } = useMine();
  const byId = useLibrary((s) => s.byId);
  const books = (list: MyItem[]) => list.map((r) => byId[r.livro]).filter((b): b is Book => !!b);

  const sections = [
    { id: 'lendo', title: 'Lendo agora', list: books(lendo), empty: 'Nenhum livro aberto. Abra um pela ficha e ele aparece aqui, na página onde você parou.' },
    { id: 'para-ler', title: 'Para ler', list: books(estante), empty: 'Use “Guardar para ler” na ficha de um livro para separá-lo aqui.' },
    { id: 'lidos', title: 'Lidos', list: books(lidos), empty: 'Os livros que você marcar como lidos ficam nesta prateleira.' },
  ];

  return (
    <div className="pt-10">
      <h1 className="font-display text-5xl text-fg">Minha estante</h1>
      <p className="mt-2 italic text-muted">Fica salva na sua conta: aparece igual em qualquer aparelho.</p>
      <div className="mt-10 grid gap-12">
        {sections.map((s) => (
          <section key={s.id} aria-labelledby={'m-' + s.id}>
            <div className="flex items-center gap-4 mb-4">
              <h2 id={'m-' + s.id} className="plate font-display text-2xl leading-none">
                {s.title}
              </h2>
              <span className="font-mono text-sm text-muted">{plural(s.list.length, 'livro', 'livros')}</span>
            </div>
            <ShelfRow books={s.list} empty={s.empty} />
          </section>
        ))}
      </div>
    </div>
  );
}
