# Sebo

A biblioteca de livros de uma pasta do Google Drive, mostrada como uma estante de madeira: cada livro é uma lombada. Ao puxar uma lombada, abre a ficha catalográfica do livro; dela se abre o leitor.

- **Acervo**: uma estante por pasta da raiz ("LIVROS DE [P-R]" vira a plaquinha "P–R").
- **Fichário**: busca por título ou autor em todas as estantes.
- **Minha estante**: os livros que você está lendo, os guardados para ler e os lidos. Fica guardada no navegador de cada aparelho.
- **Leitor**: abre o PDF com o pdf.js e guarda a página. EPUB, CBZ e outros formatos abrem no visualizador do Drive.

O título e o autor vêm do nome do arquivo: `Título - Autor.pdf`. Nomes encurtados pelo Windows antigo (`_HARRY~2.PDF`) aparecem com aviso de título incompleto.

## Como ligar

1. **Apps Script**: crie um projeto em script.google.com e cole `apps-script/Code.gs` e `apps-script/appsscript.json` (para ver esse arquivo, ative "Mostrar appsscript.json" nas configurações do projeto).
   - A pasta dos livros já está em `ROOT_FOLDER_ID`.
   - Em **Implantar → Nova implantação → App da Web**, escolha *Executar como: eu* e *Quem pode acessar: qualquer pessoa*.
   - Copie a URL (termina em `/exec`).
2. **Site**: cole a URL em `src/lib/api.ts` (`DEFAULT_API_URL`) ou na variável `VITE_API_URL`.
3. **Leitor de PDF** (opcional): use uma chave de API do Google com a Drive API ativada, restrita ao endereço do site e a `localhost:5176`, em `VITE_DRIVE_KEY`. Os arquivos precisam estar compartilhados como "qualquer pessoa com o link".
4. **Publicar**: o workflow `.github/workflows/deploy.yml` publica no GitHub Pages. Configure `VITE_API_URL` e `VITE_DRIVE_KEY` em *Settings → Secrets and variables → Actions → Variables*.

O Apps Script só **lê** o Drive (`drive.readonly`): o site não consegue apagar nem mudar os livros. Não há login: quem tem o endereço do site vê o acervo.

## Desenvolvimento

```
npm install
npm run dev -- --mode mock --port 5176   # com os dados de exemplo
npm run dev -- --port 5176                # com o Apps Script de verdade
npm run build
```
