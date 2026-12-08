/* Endereços do Drive pra um arquivo de livro. */

/** chave de API do Google (só leitura, restrita ao endereço do site): baixa o PDF direto pro leitor */
export const DRIVE_KEY: string = import.meta.env.VITE_DRIVE_KEY || '';

/** o arquivo em si, pro pdf.js (precisa da chave e do arquivo compartilhado "qualquer pessoa com o link") */
export const fileUrl = (id: string) => 'https://www.googleapis.com/drive/v3/files/' + id + '?alt=media&key=' + DRIVE_KEY;
/** o leitor do próprio Drive, pra quando o pdf.js não dá conta (EPUB, cota estourada, sem chave) */
export const previewUrl = (id: string) => 'https://drive.google.com/file/d/' + id + '/preview';
/** a primeira página, como imagem */
export const thumbUrl = (id: string, w = 400) => 'https://drive.google.com/thumbnail?id=' + id + '&sz=w' + w;
export const openUrl = (id: string) => 'https://drive.google.com/file/d/' + id + '/view';
