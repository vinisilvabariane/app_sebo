import type { MyData, SyncOp } from '../types';
import { api } from './api';
import { storage } from './format';

/* Fila de mudanças pra planilha (lendo, lidos, minha estante).
   A tela muda na hora; as mudanças esperam um instante, vão juntas num POST só e,
   se a internet cair, ficam guardadas no navegador e saem na próxima chance. */

const KEY = 'lmb-fila-v1';
const LOTE = 200;

let queue: SyncOp[] = storage.get<SyncOp[]>(KEY, []);
let timer: ReturnType<typeof setTimeout> | undefined;
let busy = false;

const save = () => storage.set(KEY, queue);
const schedule = (ms: number) => {
  clearTimeout(timer);
  timer = setTimeout(flush, ms);
};

export function enqueue(...ops: SyncOp[]) {
  const t = Date.now();
  ops.forEach((o) => {
    // o leitor manda a página de tempos em tempos: só a última de cada livro precisa ir
    const prev = queue[queue.length - 1];
    if (!busy && prev && o.l === 'lendo' && o.a === 'add' && prev.l === 'lendo' && prev.a === 'add' && prev.livro === o.livro) queue.pop();
    queue.push({ t, ...o });
  });
  save();
  schedule(700);
}

export async function flush() {
  if (busy || !queue.length) return;
  busy = true;
  const batch = queue.slice(0, LOTE);
  try {
    await api.save(batch);
    queue = queue.slice(batch.length);
    save();
    if (queue.length) schedule(0);
  } catch {
    schedule(20_000); // tenta de novo mais tarde
  } finally {
    busy = false;
  }
}

/** mudanças que ainda não chegaram na planilha */
export const pendingOps = () => queue.slice();

/** saiu da conta: o que estava na fila não é de mais ninguém */
export function clearQueue() {
  clearTimeout(timer);
  queue = [];
  save();
}

/** Aplica mudanças numa cópia das listas, com a mesma regra do Apps Script. */
export function applyOps(data: MyData, ops: SyncOp[]): MyData {
  const out: MyData = { lendo: [...data.lendo], lidos: [...data.lidos], estante: [...data.estante] };
  ops.forEach((o) => {
    out[o.l] = out[o.l].filter((r) => r.livro !== o.livro);
    if (o.a === 'add') out[o.l].push({ t: o.t || Date.now(), livro: o.livro, ...(o.p ? { p: o.p, n: o.n || 0 } : {}) });
  });
  return out;
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => flush());
  // fechando ou trocando de aba: manda o que falta
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
}
