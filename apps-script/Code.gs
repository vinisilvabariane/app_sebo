/**
 * Sebo — a estante de livros da galera, guardada no Google Drive.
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
    quemE_(p.t); // sem login, nada sai daqui
    if (p.fn === 'getEstantes') result = getEstantes(p.a === 'true');
    else if (p.fn === 'getLivros') result = getLivros(p.a, p.b === 'true');
    else if (p.fn === 'limparCache') result = limparCache();
    else if (p.fn === 'getMeus') result = getMeus(p.t);
    else throw new Error('função inválida');
  } catch (err) {
    result = { error: String(err.message || err) };
  }
  return json_(result);
}

/** Login e gravações. Chegam por POST pra senha não ficar no endereço. */
function doPost(e) {
  let result;
  try {
    const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (b.fn === 'entrar') result = entrar_(b.nick, b.pin);
    else if (b.fn === 'salvar') result = salvar_(b.token, b.ops);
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

// ======================= CONTAS =======================
// Login simples, pra amigos: apelido + senha de 4 a 8 números. Sem login o site não lista nada.
// Tudo fica numa planilha criada na primeira vez, na raiz do seu Drive:
//   aba "leitores": apelido, senha (embaralhada), criado em
//   aba "lendo": onde cada pessoa parou em cada livro (página e total de páginas)
//   aba "lidos": os livros que cada pessoa terminou
//   aba "minha estante": os livros que cada pessoa separou pra ler
const PLANILHA_NOME = 'Sebo - leitores';
const LOGIN_TENTATIVAS = 5; // senhas erradas seguidas antes de travar o apelido por 15 min

const ABAS = {
  leitores: ['apelido', 'senha (embaralhada)', 'criado em'],
  lendo: ['quando', 'apelido', 'livro (id no Drive)', 'título', 'página', 'páginas'],
  lidos: ['quando', 'apelido', 'livro (id no Drive)', 'título'],
  'minha estante': ['quando', 'apelido', 'livro (id no Drive)', 'título']
};

function planilha_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('PLANILHA');
  if (id) {
    try { return SpreadsheetApp.openById(id); } catch (e) { /* apagaram: cria outra */ }
  }
  const ss = SpreadsheetApp.create(PLANILHA_NOME);
  ss.getSheets()[0].setName('leitores');
  props.setProperty('PLANILHA', ss.getId());
  return ss;
}

/** Aba da planilha; cria (com o cabeçalho) se ainda não existir. */
function aba_(nome) {
  const ss = planilha_();
  let sh = ss.getSheetByName(nome);
  if (!sh) sh = ss.insertSheet(nome);
  if (sh.getLastRow() === 0) {
    sh.appendRow(ABAS[nome]);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, ABAS[nome].length).setFontWeight('bold');
  }
  return sh;
}

/** Segredo do script: entra no embaralhamento das senhas e na assinatura do login. */
function segredo_() {
  const props = PropertiesService.getScriptProperties();
  let s = props.getProperty('SEGREDO');
  if (!s) {
    s = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('SEGREDO', s);
  }
  return s;
}
function hex_(bytes) { return bytes.map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
function hashSenha_(nick, pin) {
  return 'h:' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, segredo_() + '|' + nick.toLowerCase() + '|' + pin));
}
/** "apelido.assinatura": o site guarda e manda de volta em toda chamada. */
function token_(nick) {
  return nick + '.' + hex_(Utilities.computeHmacSha256Signature(nick.toLowerCase(), segredo_())).slice(0, 32);
}
function quemE_(token) {
  token = String(token || '');
  const i = token.lastIndexOf('.');
  const nick = i > 0 ? token.slice(0, i) : '';
  if (!nick || token_(nick) !== token) throw new Error('Sua sessão expirou. Entre de novo.');
  return nick;
}
/** Texto que começa com = + - @ viraria fórmula na planilha: o apóstrofo deixa como texto. */
function txt_(s) {
  s = String(s == null ? '' : s);
  return /^[=+\-@']/.test(s) ? "'" + s : s;
}
const low_ = s => String(s).toLowerCase();
const ms_ = v => (v instanceof Date ? v.getTime() : Number(new Date(v)) || 0);
function trava_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try { return fn(); } finally { lock.releaseLock(); }
}

/** Entra com o apelido; se ele ainda não existe, cria a conta. */
function entrar_(nick, pin) {
  nick = String(nick || '').trim().replace(/\s+/g, ' ');
  pin = String(pin || '');
  if (!/^[\p{L}\p{N} _.-]{2,20}$/u.test(nick)) throw new Error('O apelido precisa ter de 2 a 20 letras ou números.');
  if (!/^\d{4,8}$/.test(pin)) throw new Error('A senha é um número de 4 a 8 dígitos.');
  const cache = CacheService.getScriptCache();
  const kFalha = 'falhas:' + low_(nick);
  const falhas = Number(cache.get(kFalha) || 0);
  if (falhas >= LOGIN_TENTATIVAS) throw new Error('Muitas senhas erradas. Espere 15 minutos.');

  return trava_(() => {
    const sh = aba_('leitores');
    const rows = sh.getDataRange().getValues();
    const h = hashSenha_(nick, pin);
    for (let i = 1; i < rows.length; i++) {
      const dono = String(rows[i][0]);
      if (low_(dono) !== low_(nick)) continue;
      if (String(rows[i][1]) !== h) {
        cache.put(kFalha, String(falhas + 1), 15 * 60);
        throw new Error('Senha errada pra esse apelido.');
      }
      cache.remove(kFalha);
      return { nick: dono, token: token_(dono), novo: false };
    }
    sh.appendRow([txt_(nick), h, new Date()]);
    return { nick: nick, token: token_(nick), novo: true };
  });
}

// ======================= LEITURAS DE CADA PESSOA =======================
// "Lendo", "Lidos" e "Minha estante": uma linha por pessoa e livro.
// O site guarda na hora no navegador e manda as mudanças pra cá em lotes (fn "salvar").

/** nome curto que o site usa -> aba da planilha */
const MEUS = { lendo: 'lendo', lidos: 'lidos', estante: 'minha estante' };
const MEUS_MAX_OPS = 300;
const ID_DRIVE = /^[\w-]{2,100}$/;
const pag_ = v => { const n = Math.round(Number(v)); return n > 0 && n < 100000 ? n : ''; };

/** Tudo de quem está logado: { lendo, lidos, estante }, cada item { t, livro, p?, n? }. */
function getMeus(token) {
  const nick = low_(quemE_(token));
  const out = {};
  Object.keys(MEUS).forEach(k => {
    out[k] = aba_(MEUS[k]).getDataRange().getValues().slice(1)
      .filter(r => low_(r[1]) === nick && r[2])
      .map(r => {
        const it = { t: ms_(r[0]), livro: String(r[2]) };
        if (k === 'lendo' && Number(r[4]) > 0) { it.p = Number(r[4]); it.n = Number(r[5]) || 0; }
        return it;
      });
  });
  return out;
}

/** Aplica as mudanças de quem está logado. Cada uma: { l: lista, a: 'add'|'del', livro, nome?, t?, p?, n? }. */
function salvar_(token, ops) {
  const nick = quemE_(token);
  if (!Array.isArray(ops) || !ops.length) return { ok: true };
  if (ops.length > MEUS_MAX_OPS) throw new Error('Mudanças demais de uma vez.');
  ops.forEach(o => {
    if (!o || !MEUS[o.l] || (o.a !== 'add' && o.a !== 'del') || !ID_DRIVE.test(String(o.livro || ''))) throw new Error('Mudança inválida.');
  });
  return trava_(() => {
    Object.keys(MEUS).forEach(k => {
      const mine = ops.filter(o => o.l === k);
      if (!mine.length) return;
      const sh = aba_(MEUS[k]);
      const width = ABAS[MEUS[k]].length;
      const antes = Math.max(0, sh.getLastRow() - 1);
      let rows = antes ? sh.getRange(2, 1, antes, width).getValues() : [];
      mine.forEach(o => {
        const livro = String(o.livro);
        rows = rows.filter(r => !(low_(r[1]) === low_(nick) && String(r[2]) === livro));
        if (o.a === 'add') {
          const quando = new Date(Math.min(Number(o.t) || Date.now(), Date.now()));
          const linha = [quando, nick, livro, String(o.nome || '').slice(0, 160)];
          if (width > 4) linha.push(pag_(o.p), pag_(o.n));
          rows.push(linha);
        }
      });
      // regrava a aba inteira: é pequena e, com a trava, ninguém escreve no meio.
      if (antes) sh.getRange(2, 1, antes, width).clearContent();
      if (rows.length) sh.getRange(2, 1, rows.length, width).setValues(rows.map(r => r.map(v => (typeof v === 'string' ? txt_(v) : v))));
    });
    return { ok: true };
  });
}
