import { lazy, Suspense, useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { pullMine } from './lib/userData';
import { Home } from './pages/Home';
import { LoginScreen } from './pages/Login';
import { MinePage } from './pages/MinePage';
import { SearchPage } from './pages/SearchPage';
import { ShelfPage } from './pages/ShelfPage';
import { useAccount } from './store/account';
import { useLibrary } from './store/library';

// o pdf.js é grande: só baixa quando alguém abre um livro
const Reader = lazy(() => import('./pages/Reader').then((m) => ({ default: m.Reader })));

/* HashRouter (#/estante/...): no GitHub Pages não existe servidor pra reescrever rotas,
   então o caminho fica depois do "#" e recarregar a página nunca dá 404. */
export function App() {
  const me = useAccount((s) => s.me);

  // o Apps Script só lista o acervo pra quem entrou: carrega depois do login
  useEffect(() => {
    if (!me) return;
    useLibrary.getState().load();
    pullMine(me.nick);
  }, [me]);

  if (!me) return <LoginScreen />;

  return (
    <HashRouter>
      <Routes>
        <Route
          path="ler/:id"
          element={
            <Suspense fallback={<div className="min-h-dvh grid place-items-center italic text-muted">Abrindo o leitor…</div>}>
              <Reader />
            </Suspense>
          }
        />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="estante/:id" element={<ShelfPage />} />
          <Route path="busca" element={<SearchPage />} />
          <Route path="minha-estante" element={<MinePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
