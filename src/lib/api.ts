import { mockCall } from '../data/mock';
import type { ApiBook, ApiShelf } from '../types';

/* Ponte com o Apps Script que lê as pastas do Drive.
   Dá pra trocar a URL (ou ligar os dados de exemplo) pelo .env.local — veja .env.example.
   Cole aqui a URL do Web App (termina em /exec) depois de implantar o apps-script/Code.gs. */
const DEFAULT_API_URL = 'https://script.google.com/macros/s/AKfycbx2TlYir4GpYCEV9KnHJycawFM9vPpdV-T87w-q6Tc2jAuCJh6ckXFbuJLnm8bvjiauug/exec';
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

/** baixa o PDF pelo Apps Script (vem em base64 dentro do JSON), contando o progresso pelo tamanho do arquivo */
async function file(id: string, size: number, onProgress?: (p: number) => void, signal?: AbortSignal): Promise<Uint8Array> {
  if (!API_URL) throw new Error(NO_API);
  const r = await fetch(API_URL + '?fn=getArquivo&a=' + encodeURIComponent(id), { signal });
  if (!r.ok || !r.body) throw new Error('HTTP ' + r.status);
  const expected = size ? (size * 4) / 3 + 16 : 0;
  const reader = r.body.getReader();
  const parts: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    if (expected && onProgress) onProgress(Math.min(0.99, got / expected));
  }
  const all = new Uint8Array(got);
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.length;
  }
  const j = JSON.parse(new TextDecoder().decode(all)) as { b64?: string; error?: string };
  if (!j.b64) throw new Error(j.error || 'sem arquivo');
  const bin = atob(j.b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  onProgress?.(1);
  return out;
}

export const api = {
  /** force = manda o Apps Script esquecer o cache e reler o Drive */
  shelves: (force = false) => call<ApiShelf[]>(force ? 'limparCache' : 'getEstantes', false),
  books: (shelfId: string) => call<ApiBook[]>('getLivros', shelfId, false),
  file,
};
