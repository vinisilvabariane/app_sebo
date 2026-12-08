/** minúsculas, sem acento, só letras e números */
export function norm(s: string): string {
  return String(s).toLowerCase().normalize('NFD').replace(/[^\x00-\x7F]/g, '').replace(/[^a-z0-9]/g, '');
}

export function hash(s: string): number {
  let h = 0;
  s = String(s);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function rnd(n: number): number {
  return Math.floor(Math.random() * n);
}

export function fmtSize(bytes: number): string {
  if (!bytes) return '';
  const u = ['B', 'KB', 'MB', 'GB'];
  let b = bytes;
  let i = 0;
  while (b >= 1024 && i < u.length - 1) {
    b /= 1024;
    i++;
  }
  return (b < 10 && i ? b.toFixed(1).replace('.', ',') : Math.round(b)) + ' ' + u[i];
}

export function fmtNum(n: number): string {
  return n.toLocaleString('pt-BR');
}

export function plural(n: number, one: string, many: string): string {
  return fmtNum(n) + ' ' + (n === 1 ? one : many);
}

export function fmtDate(t: number): string {
  return new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}

/* ---------- nomes de arquivo de livro ----------
   "Pai Rico Pai Pobre - Robert Kiyosaki.pdf" -> título "Pai Rico Pai Pobre", autor "Robert Kiyosaki".
   "_HARRY~2.PDF" (nome encurtado por um Windows antigo) -> "Harry", marcado como cortado. */

/** só muda a caixa quando o texto veio todo em maiúsculas ou todo em minúsculas */
const MINUSC = new Set(['a', 'as', 'o', 'os', 'e', 'de', 'da', 'das', 'do', 'dos', 'em', 'na', 'nas', 'no', 'nos', 'um', 'uma', 'para', 'por', 'com', 'the', 'of', 'and']);
export function fixCase(s: string): string {
  if (s !== s.toUpperCase() && s !== s.toLowerCase()) return s;
  return s
    .toLowerCase()
    .split(' ')
    .map((w, i) => (i && MINUSC.has(w) ? w : w.replace(/^\p{L}/u, (c) => c.toUpperCase())))
    .join(' ');
}

export function parseBook(file: string) {
  const m = /\.([a-z0-9]{2,4})$/i.exec(file);
  const base = m ? file.slice(0, m.index) : file;
  const ext = m ? m[1].toLowerCase() : '';
  // 8.3: até 8 caracteres em maiúsculas, ou com ~N no fim
  const cut = /~\d+$/.test(base) || (base.length <= 8 && /^[A-Z0-9_~()&!-]+$/.test(base) && /[A-Z]/.test(base));
  let s = base;
  if (cut) s = s.replace(/~\d+$/, '').replace(/[_()]+/g, ' ');
  s = s
    .replace(/(\p{L})_(\p{L})/gu, "$1'$2") // "Sant_Anna": o ' que o sistema de arquivos não aceitou
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  let title = s;
  let author = '';
  const parts = s.split(/\s+[-–]\s+/);
  if (parts.length >= 2 && parts[parts.length - 1].length > 1) {
    author = fixCase(parts.pop()!.trim());
    title = parts.join(' – ');
  }
  title = fixCase(title.trim()) || base;
  return { title, author, ext, cut };
}

/** "LIVROS DE [P-R]" -> "P–R"; "LIVROS DE [A]" -> "A"; "[BÔNUS] - LIVROS DIVERSOS" -> "Diversos" */
export function shelfLabel(name: string): string {
  const r = /\[\s*(\p{L})\s*[-–]\s*(\p{L})\s*\]/u.exec(name);
  if (r) return r[1].toUpperCase() + '–' + r[2].toUpperCase();
  const one = /\[\s*(\p{L})\s*\]/u.exec(name);
  if (one) return one[1].toUpperCase();
  const s = name
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\blivros?\b|\bde\b/gi, ' ')
    .replace(/^[\s\-–]+|[\s\-–]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return fixCase(s || name);
}

/** primeira letra do título, sem acento, pra etiqueta de chamada */
export function firstLetter(title: string): string {
  const c = norm(title.replace(/^(o|a|os|as|the)\s+/i, ''))[0] || '#';
  return /[a-z]/.test(c) ? c.toUpperCase() : '#';
}

/** localStorage que nunca estoura erro (modo privado, sem espaço, etc.) */
export const storage = {
  get<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : (JSON.parse(raw) as T);
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* sem acesso ou sem espaço: segue sem guardar */
    }
  },
  remove(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ok */
    }
  },
};

/** nome da coleção na tela: "A" -> "Livros de A", "Diversos" fica como está */
export const collectionName = (label: string) => (label.length <= 3 ? 'Livros de ' + label : label);
