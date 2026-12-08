/** O que o Apps Script devolve. */
export interface ApiShelf {
  id: string;
  name: string;
}
/** Um arquivo de livro; path = subpastas dentro da estante (ex.: ["Tolkien"]). */
export interface ApiBook {
  id: string;
  file: string;
  size: number;
  updated: number;
  path: string[];
}

/** Um livro do acervo, já com título e autor tirados do nome do arquivo. */
export interface Book {
  id: string;
  file: string;
  size: number;
  updated: number;
  /** subpastas dentro da estante */
  path: string[];
  title: string;
  /** '' quando o nome do arquivo não diz */
  author: string;
  /** pdf, epub… */
  ext: string;
  /** nome de arquivo encurtado pelo Windows antigo ("_HARRY~2.PDF"): o título pode estar incompleto */
  cut: boolean;
  shelfId: string;
  shelfName: string;
  /** letra da etiqueta de catálogo ("H") e número de chamada ("H 042") */
  letter: string;
  call: string;
  /** texto de busca: título + autor, sem acento */
  search: string;
}

/** Estante = pasta da raiz do Drive ("LIVROS DE [P-R]"). */
export interface Shelf {
  id: string;
  /** nome da pasta */
  name: string;
  /** etiqueta curta: "P–R", "Diversos" */
  label: string;
  /** null enquanto a lista ainda não chegou do Drive */
  books: Book[] | null;
}

/** Quem está logado neste navegador. */
export interface Account {
  nick: string;
  token: string;
}

/** Listas de cada pessoa guardadas na planilha. */
export type MyListName = 'lendo' | 'lidos' | 'estante';
/** Item de uma lista: o livro e, no "lendo", a página onde parou e o total. */
export interface MyItem {
  t: number;
  livro: string;
  p?: number;
  n?: number;
}
export type MyData = Record<MyListName, MyItem[]>;
/** Uma mudança mandada pro Apps Script (fn "salvar"). */
export interface SyncOp {
  l: MyListName;
  a: 'add' | 'del';
  livro: string;
  nome?: string;
  t?: number;
  p?: number;
  n?: number;
}
