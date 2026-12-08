import { lazy, Suspense, useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { LibraryPage } from './pages/LibraryPage';
import { MinePage } from './pages/MinePage';
import { SearchPage } from './pages/SearchPage';
import { useLibrary } from './store/library';

// o pdf.js é grande: só baixa quando alguém abre um livro
const Reader = lazy(() => import('./pages/Reader').then((m) => ({ default: m.Reader })));

/* HashRouter (#/estante/...): no GitHub Pages não existe servidor pra reescrever rotas,
   então o caminho fica depois do "#" e recarregar a página nunca dá 404. */
export function App() {
  useEffect(() => {
    useLibrary.getState().load();
  }, []);

  return (
    <HashRouter>
      <Routes>
        <Route
          path="ler/:id"
          element={
            <Suspense fallback={<div className="min-h-dvh grid place-items-center text-muted">Abrindo o leitor…</div>}>
              <Reader />
            </Suspense>
          }
        />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="biblioteca" element={<LibraryPage />} />
          <Route path="estante/:id" element={<ToCollection />} />
          <Route path="busca" element={<SearchPage />} />
          <Route path="minha-estante" element={<MinePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

/** endereço antigo de uma estante: abre a Biblioteca já filtrada nela */
function ToCollection() {
  const { id = '' } = useParams();
  return <Navigate to={'/biblioteca?colecao=' + encodeURIComponent(id)} replace />;
}
