import { mockCall } from '../data/mock';
import type { ApiBook, ApiShelf } from '../types';

/* Ponte com o Apps Script que lê as pastas do Drive.
   Dá pra trocar a URL (ou ligar os dados de exemplo) pelo .env.local — veja .env.example.
   Cole aqui a URL do Web App (termina em /exec) depois de implantar o apps-script/Code.gs. */
const DEFAULT_API_URL = 'https://script.google.com/macros/s/AKfycbz3ZHs3eH5ml1hJjcnLKuzhq9mhTFAIFa_Fp9pFSXI6Okv9qSlT1xkwi_d4e7eFMdMsYQ/exec';
const NO_API = 'O site ainda não foi ligado ao Apps Script: cole a URL do Web App em src/lib/api.ts (DEFAULT_API_URL) ou em VITE_API_URL.';

const API_URL: string = import.meta.env.VITE_API_URL || DEFAULT_API_URL;
export const USE_MOCK: boolean = import.meta.env.VITE_USE_MOCK === '1';

const TIMEOUT_MS = 120_000;

async function call<T>(fn: string, a?: string | boolean, b?: string | boolean): Promise<T> {
  if (USE_MOCK) return mockCall(fn, a) as Promise<T>;
  if (!API_URL) throw new Error(NO_API);

  let url = API_URL + '?fn=' + encodeURIComponent(fn);
  if (a !== undefined) url += '&a=' + encodeURIComponent(a);
  if (b !== undefined) url += '&b=' + encodeURIComponent(b);

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    if (j && j.error) {
      // o Apps Script antigo (com login) ainda está publicado
      if (/sessão expirou/i.test(j.error)) throw new Error('O servidor está desatualizado: publique a versão nova do Apps Script.');
      throw new Error(j.error);
    }
    return j as T;
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  /** force = manda o Apps Script esquecer o cache e reler o Drive */
  shelves: (force = false) => call<ApiShelf[]>(force ? 'limparCache' : 'getEstantes', false),
  books: (shelfId: string) => call<ApiBook[]>('getLivros', shelfId, false),
};
