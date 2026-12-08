import { storage } from './format';

/* Guarda no aparelho os últimos PDFs abertos: voltar a um livro não baixa tudo de novo. */
const NAME = 'sebo-pdfs-v1';
const LIST = 'sebo-pdfs-lista';
const KEEP = 8;
const keyOf = (id: string) => new Request(location.origin + '/__pdf/' + id);

export async function getCached(id: string): Promise<Uint8Array | null> {
  try {
    const r = await (await caches.open(NAME)).match(keyOf(id));
    return r ? new Uint8Array(await r.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

export async function putCached(id: string, data: Uint8Array) {
  try {
    const c = await caches.open(NAME);
    await c.put(keyOf(id), new Response(data.slice().buffer, { headers: { 'content-type': 'application/pdf' } }));
    const list = [id, ...storage.get<string[]>(LIST, []).filter((x) => x !== id)];
    for (const old of list.slice(KEEP)) await c.delete(keyOf(old));
    storage.set(LIST, list.slice(0, KEEP));
  } catch {
    /* sem espaço ou sem Cache API: segue sem guardar */
  }
}
