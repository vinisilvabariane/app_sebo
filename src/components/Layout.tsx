import { BookMarked, Download, Library, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useInstall } from '../store/install';
import { useUi } from '../store/ui';
import { CatalogCard } from './CatalogCard';

const NAV = [
  { to: '/', label: 'Acervo', icon: Library, end: true },
  { to: '/busca', label: 'Buscar', icon: Search, end: false },
  { to: '/minha-estante', label: 'Minha estante', icon: BookMarked, end: false },
];

/* A casca do app: barra de cima e, no celular, as abas no pé da tela (como um app instalado). */
export function Layout() {
  const how = useInstall((s) => s.how);
  const install = useInstall((s) => s.install);
  const toast = useUi((s) => s.toast);
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-dvh">
      <header className="topbar">
        <div className="mx-auto max-w-7xl h-14 px-4 sm:px-6 flex items-center gap-8">
          <NavLink to="/" className="font-display italic font-semibold text-[1.7rem] leading-none foil pr-1" aria-label="Sebo, voltar ao acervo">
            Sebo
          </NavLink>
          <nav className="hidden md:flex items-center gap-1" aria-label="Seções">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className="navpill">
                {n.label}
              </NavLink>
            ))}
          </nav>
          {how && (
            <button
              type="button"
              className="ml-auto icon-btn text-foil md:inline-flex md:items-center md:gap-2 md:px-3"
              onClick={async () => {
                if (how === 'ios') toast('No iPhone: toque em Compartilhar e depois em “Adicionar à Tela de Início”.');
                else if (await install()) toast('Sebo instalado. O ícone está na tela inicial.');
              }}
            >
              <Download size={18} />
              <span className="text-sm font-semibold hidden md:inline">Instalar app</span>
              <span className="sr-only md:hidden">Instalar app</span>
            </button>
          )}
        </div>
      </header>

      <main key={pathname} className="app-main mx-auto w-full max-w-7xl px-4 sm:px-6 animate-page">
        <Outlet />
      </main>

      <nav className="tabbar md:hidden" aria-label="Seções">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className="tab">
            <n.icon size={22} strokeWidth={1.8} />
            {n.label}
          </NavLink>
        ))}
      </nav>

      <CatalogCard />
      <Toast />
    </div>
  );
}

function Toast() {
  const msg = useUi((s) => s.toastMsg);
  const [shown, setShown] = useState<typeof msg>(null);
  useEffect(() => {
    if (!msg) return;
    setShown(msg);
    const t = setTimeout(() => setShown(null), 3200);
    return () => clearTimeout(t);
  }, [msg]);
  if (!shown) return null;
  return (
    <div
      role="status"
      key={shown.id}
      className="fixed z-[60] left-4 right-4 md:left-1/2 md:right-auto md:-translate-x-1/2 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-6 rounded-2xl px-5 py-3 text-sm text-center bg-night-3 border border-fg/10 shadow-2xl animate-rise"
    >
      {shown.text}
    </div>
  );
}
