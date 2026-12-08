import { useMine } from '../store/mine';
import type { SyncOp } from '../types';
import { api } from './api';
import { storage } from './format';
import { applyOps, clearQueue, enqueue, flush, pendingOps } from './sync';

/* Lendo, lidos e minha estante: a planilha manda.
   Ao entrar, baixa o que é da pessoa (somando o que ainda está na fila) e troca o que há no navegador. */

const SYNCED = 'lmb-sincronizado-v1';

export async function pullMine(nick: string) {
  let remote;
  try {
    remote = await api.mine();
  } catch {
    return; // sem internet: fica com o que está no navegador
  }
  const who = nick.toLowerCase();
  const done = storage.get<string[]>(SYNCED, []);
  const empty = !remote.lendo.length && !remote.lidos.length && !remote.estante.length;
  const local = useMine.getState();

  // primeira vez desta conta com a planilha: leva junto o que já estava salvo neste navegador
  if (empty && !done.includes(who)) {
    const ops: SyncOp[] = [
      ...local.lendo.map((r): SyncOp => ({ l: 'lendo', a: 'add', livro: r.livro, p: r.p, n: r.n, t: r.t })),
      ...local.lidos.map((r): SyncOp => ({ l: 'lidos', a: 'add', livro: r.livro, t: r.t })),
      ...local.estante.map((r): SyncOp => ({ l: 'estante', a: 'add', livro: r.livro, t: r.t })),
    ];
    if (ops.length) enqueue(...ops);
  } else {
    local.hydrate(applyOps(remote, pendingOps()));
  }
  if (!done.includes(who)) storage.set(SYNCED, [...done, who]);
  flush();
}

/** saiu da conta: manda o que falta e limpa o que era dela neste navegador */
export function forgetMine() {
  flush();
  clearQueue();
  useMine.getState().reset();
}
