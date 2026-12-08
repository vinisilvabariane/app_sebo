/**
 * Sebo — a minha estante de livros, guardada no Google Drive.
 *
 * Só lê o Drive (drive.readonly). Não tem login nem planilha: quem tem o endereço do site vê o acervo.
 *
 * CONFIGURAÇÃO: o ID da pasta principal (a que contém as estantes). É a parte final do link:
 *   https://drive.google.com/drive/folders/ESTE_PEDAÇO_AQUI
 *
 * Como organizar o Drive:
 *   Livros/                              <- ROOT_FOLDER_ID
 *     LIVROS DE [A-C]/                    <- cada pasta da raiz vira uma estante
 *       1984 - George Orwell.pdf          <- "Título - Autor.pdf" (o site separa sozinho)
 *       Duna - Frank Herbert.epub
 *       Tolkien/                          <- subpastas também valem (viram uma prateleira dentro da estante)
 *         O Hobbit - J. R. R. Tolkien.pdf
 *     [BÔNUS] - LIVROS DIVERSOS/
 */
const ROOT_FOLDER_ID = '1DBIgF8NRJILWDV85-InFxl0q4EK4yxZP';

const CACHE_SECONDS = 6 * 60 * 60; // 6 horas (máximo do CacheService)
const CHUNK = 90 * 1024;           // CacheService aceita até 100KB por chave
const MAX_DEPTH = 4;               // níveis de subpasta lidos dentro de cada estante
const MAX_LIVROS = 8000;           // limite de segurança por estante
const LIVRO = /\.(pdf|epub|mobi|azw3?|djvu|cbz|cbr|txt|rtf|docx?|odt)$/i;

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!p.fn) return ContentService.createTextOutput('Sebo API ok');
  let result;
  try {
    if (p.fn === 'getEstantes') result = getEstantes(p.a === 'true');
    else if (p.fn === 'getLivros') result = getLivros(p.a, p.b === 'true');
    else if (p.fn === 'limparCache') result = limparCache();
    else if (p.fn === 'getArquivo') result = getArquivo(p.a);
    else throw new Error('função inválida');
  } catch (err) {
    result = { error: String(err.message || err) };
  }
  return json_(result);
}

function json_(result) {
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

// ======================= ACERVO =======================

/** As estantes: as pastas da raiz, só nome e id. */
function getEstantes(forceRefresh) {
  const key = 'estantes:' + ROOT_FOLDER_ID;
  if (!forceRefresh) {
    const hit = getChunked_(key);
    if (hit) return hit;
  }
  const out = [];
  const it = DriveApp.getFolderById(ROOT_FOLDER_ID).getFolders();
  while (it.hasNext()) {
    const f = it.next();
    out.push({ id: f.getId(), name: f.getName() });
  }
  out.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  putChunked_(key, out);
  return out;
}

/**
 * Os livros de uma estante, inclusive os de subpastas. Cada um:
 * { id, file, size, updated, path } — path = subpastas dentro da estante (ex.: ["Tolkien"]).
 */
function getLivros(folderId, forceRefresh) {
  const key = 'livros1:' + folderId;
  if (!forceRefresh) {
    const hit = getChunked_(key);
    if (hit) return hit;
  }
  const out = [];
  lerPasta_(DriveApp.getFolderById(folderId), [], out, 0);
  out.sort((a, b) => a.file.localeCompare(b.file, 'pt-BR', { numeric: true }));
  putChunked_(key, out);
  return out;
}

function lerPasta_(pasta, path, out, depth) {
  const files = pasta.getFiles();
  while (files.hasNext() && out.length < MAX_LIVROS) {
    const f = files.next();
    const name = f.getName();
    if (!LIVRO.test(name)) continue;
    out.push({ id: f.getId(), file: name, size: f.getSize(), updated: f.getLastUpdated().getTime(), path: path });
  }
  if (depth >= MAX_DEPTH) return;
  const subs = pasta.getFolders();
  while (subs.hasNext() && out.length < MAX_LIVROS) {
    const s = subs.next();
    lerPasta_(s, path.concat([s.getName().trim()]), out, depth + 1);
  }
}

/**
 * O PDF de um livro, em base64, pro leitor do site desenhar as páginas (e virar com efeito).
 * Só entrega PDF que está dentro da pasta Livros: qualquer outro arquivo do Drive é recusado.
 */
const MAX_ARQUIVO = 25 * 1024 * 1024; // acima disso o site abre no leitor do Drive

function getArquivo(id) {
  const f = DriveApp.getFileById(String(id || ''));
  if (!/\.pdf$/i.test(f.getName())) throw new Error('só PDF');
  if (!dentroDoAcervo_(f)) throw new Error('arquivo fora do acervo');
  if (f.getSize() > MAX_ARQUIVO) throw new Error('arquivo grande demais');
  return { b64: Utilities.base64Encode(f.getBlob().getBytes()) };
}

/** sobe pelas pastas do arquivo procurando a pasta Livros */
function dentroDoAcervo_(f) {
  let nivel = [f];
  for (let d = 0; d <= MAX_DEPTH + 2 && nivel.length; d++) {
    const acima = [];
    for (const x of nivel) {
      const it = x.getParents();
      while (it.hasNext()) {
        const p = it.next();
        if (p.getId() === ROOT_FOLDER_ID) return true;
        acima.push(p);
      }
    }
    nivel = acima;
  }
  return false;
}

/** Esquece o cache e relê as estantes (botão "Conferir o Drive" no site). */
function limparCache() {
  const estantes = getEstantes(true);
  const cache = CacheService.getUserCache();
  estantes.forEach(c => removeChunked_(cache, 'livros1:' + c.id));
  return estantes;
}

// ---------- cache em pedaços ----------

function putChunked_(key, value) {
  const cache = CacheService.getUserCache();
  const json = JSON.stringify(value);
  const parts = Math.ceil(json.length / CHUNK) || 1;
  const map = {};
  for (let i = 0; i < parts; i++) map[key + ':' + i] = json.substr(i * CHUNK, CHUNK);
  map[key + ':n'] = String(parts);
  try { cache.putAll(map, CACHE_SECONDS); } catch (e) { /* cache cheio: segue sem cache */ }
}

function getChunked_(key) {
  const cache = CacheService.getUserCache();
  const n = Number(cache.get(key + ':n'));
  if (!n) return null;
  const keys = [];
  for (let i = 0; i < n; i++) keys.push(key + ':' + i);
  const got = cache.getAll(keys);
  let json = '';
  for (const k of keys) {
    if (got[k] == null) return null;
    json += got[k];
  }
  return JSON.parse(json);
}

function removeChunked_(cache, key) {
  const n = Number(cache.get(key + ':n')) || 0;
  const keys = [key + ':n'];
  for (let i = 0; i < n; i++) keys.push(key + ':' + i);
  cache.removeAll(keys);
}
