import type { ApiBook, ApiShelf, MyData, SyncOp } from '../types';

/* Dados de exemplo (VITE_USE_MOCK=1): o site inteiro funciona sem Apps Script. */

const SHELVES: ApiShelf[] = [
  { id: 'e-pr', name: 'LIVROS DE [P-R]' },
  { id: 'e-su', name: 'LIVROS DE [S-U]' },
  { id: 'e-vz', name: 'LIVROS DE [V-Z]' },
  { id: 'e-bonus', name: '[BÔNUS] - LIVROS DIVERSOS' },
];

const FILES: Record<string, string[]> = {
  'e-pr': [
    'Pai Rico Pai Pobre - Robert Kiyosaki.pdf', 'Paginas Recolhidas - Machado de Assis.pdf', 'Paginas sem gloria - Sergio Sant_Anna.pdf',
    'Pais admiraveis educam pelo exemplo - CRIS POLI.pdf', 'Paginas Policiais - Scott Nicholson.pdf', 'O Pequeno Principe - Antoine de Saint-Exupery.pdf',
    'Persuasao - Jane Austen.pdf', 'O Processo - Franz Kafka.pdf', 'Quincas Borba - Machado de Assis.pdf', 'O Quinze - Rachel de Queiroz.pdf',
    'Quarto de Despejo - Carolina Maria de Jesus.pdf', 'Raizes do Brasil - Sergio Buarque de Holanda.pdf', 'O Retrato de Dorian Gray - Oscar Wilde.pdf',
    'Rebecca - Daphne du Maurier.pdf', 'A Revolucao dos Bichos - George Orwell.pdf', 'Robinson Crusoe - Daniel Defoe.pdf', '_PODER~1.PDF',
    'A Peste - Albert Camus.pdf', 'Pedro Paramo - Juan Rulfo.pdf', 'O Primo Basilio - Eca de Queiros.pdf', 'Policarpo Quaresma - Lima Barreto.pdf',
    'RAZAO E SENSIBILIDADE - JANE AUSTEN.pdf', 'Rumo ao Farol - Virginia Woolf.epub', 'Os Rios Profundos - Jose Maria Arguedas.pdf',
  ],
  'e-su': [
    'Sagarana - Guimaraes Rosa.pdf', 'Sao Bernardo - Graciliano Ramos.pdf', 'Senhora - Jose de Alencar.pdf', 'O Senhor dos Aneis - J.R.R. Tolkien.pdf',
    'Sidarta - Hermann Hesse.pdf', 'O Sol e para Todos - Harper Lee.pdf', 'Sapiens - Yuval Noah Harari.pdf', 'Torto Arado - Itamar Vieira Junior.pdf',
    'O Tempo e o Vento - Erico Verissimo.pdf', 'Triste Fim de Policarpo Quaresma - Lima Barreto.pdf', 'Ulisses - James Joyce.pdf',
    'Um Defeito de Cor - Ana Maria Goncalves.pdf', 'Uma Aprendizagem - Clarice Lispector.pdf', '_SOMBRA~2.PDF', 'O Som e a Furia - William Faulkner.pdf',
    'Solaris - Stanislaw Lem.pdf', 'Tieta do Agreste - Jorge Amado.pdf', 'O Tambor - Gunter Grass.pdf', 'Tudo e Rio - Carla Madeira.pdf',
  ],
  'e-vz': [
    'Vidas Secas - Graciliano Ramos.pdf', 'Vinte Mil Leguas Submarinas - Julio Verne.pdf', 'O Velho e o Mar - Ernest Hemingway.pdf',
    'Viagem ao Centro da Terra - Julio Verne.pdf', 'A Volta ao Mundo em 80 Dias - Julio Verne.pdf', 'Werther - Goethe.pdf', 'Watchmen - Alan Moore.cbz',
    'O Xango de Baker Street - Jo Soares.pdf', 'Zadig - Voltaire.pdf', 'Zumbi - Joel Rufino dos Santos.pdf', 'VERONIKA DECIDE MORRER - PAULO COELHO.pdf',
  ],
  'e-bonus': [
    'Como Fazer Amigos e Influenciar Pessoas - Dale Carnegie.pdf', 'Habitos Atomicos - James Clear.pdf', 'Cem Anos de Solidao - Gabriel Garcia Marquez.pdf',
    'Dom Casmurro - Machado de Assis.pdf', 'Ensaio sobre a Cegueira - Jose Saramago.pdf', 'Grande Sertao Veredas - Guimaraes Rosa.pdf',
    'A Hora da Estrela - Clarice Lispector.pdf', 'Memorias Postumas de Bras Cubas - Machado de Assis.pdf', '1984 - George Orwell.pdf',
    'Admiravel Mundo Novo - Aldous Huxley.pdf', 'Capitaes da Areia - Jorge Amado.pdf', 'O Cortico - Aluisio Azevedo.pdf', 'Iracema - Jose de Alencar.txt',
  ],
};

const books = (id: string): ApiBook[] =>
  (FILES[id] || []).map((file, i) => ({
    id: 'mock-' + id + '-' + i,
    file,
    size: 300_000 + ((file.length * 7919) % 40) * 180_000,
    updated: Date.now() - (file.length % 30) * 86_400_000,
    path: [],
  }));

const MINE_KEY = 'lmb-mock-meus';
const empty = (): MyData => ({ lendo: [], lidos: [], estante: [] });
const readMine = (): MyData => {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(MINE_KEY) || '{}') };
  } catch {
    return empty();
  }
};
const wait = <T,>(v: T, ms = 250) => new Promise<T>((r) => setTimeout(() => r(v), ms));

export async function mockCall(fn: string, a?: string | boolean, _token?: string): Promise<unknown> {
  if (fn === 'getEstantes' || fn === 'limparCache') return wait(SHELVES);
  if (fn === 'getLivros') return wait(books(String(a)), 400);
  if (fn === 'getMeus') return wait(readMine());
  throw new Error('função inválida: ' + fn);
}

export async function mockPost(body: Record<string, unknown>): Promise<unknown> {
  if (body.fn === 'entrar') {
    const nick = String(body.nick || '').trim();
    if (!/^[\p{L}\p{N} _.-]{2,20}$/u.test(nick)) throw new Error('O apelido precisa ter de 2 a 20 letras ou números.');
    if (!/^\d{4,8}$/.test(String(body.pin || ''))) throw new Error('A senha é um número de 4 a 8 dígitos.');
    return wait({ nick, token: 'mock', novo: false });
  }
  if (body.fn === 'salvar') {
    const d = readMine();
    (body.ops as SyncOp[]).forEach((o) => {
      d[o.l] = d[o.l].filter((r) => r.livro !== o.livro);
      if (o.a === 'add') d[o.l].push({ t: o.t || Date.now(), livro: o.livro, ...(o.p ? { p: o.p, n: o.n } : {}) });
    });
    localStorage.setItem(MINE_KEY, JSON.stringify(d));
    return wait({ ok: true }, 100);
  }
  throw new Error('função inválida');
}
