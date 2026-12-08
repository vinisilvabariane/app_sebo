import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useInstall } from '../store/install';
import { useUi } from '../store/ui';
import { CatalogCard } from './CatalogCard';

const NAV = [
  { to: '/', label: 'Acervo', end: true },
  { to: '/busca', label: 'Fichário' },
  { to: '/minha-estante', label: 'Minha estante' },
];

export function Layout() {
  const how = useInstall((s) => s.how);
  const install = useInstall((s) => s.install);
  const toast = useUi((s) => s.toast);
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="mx-auto w-full max-w-7xl px-4 sm:px-6 pt-5 flex flex-wrap items-end gap-x-8 gap-y-3">
        <NavLink to="/" className="group flex items-baseline gap-3 mr-auto sm:mr-0">
          <span className="font-display text-[2rem] leading-none text-fg">Sebo</span>
          <span className="eyebrow text-accent/80 hidden sm:inline">biblioteca do Drive</span>
        </NavLink>
        <nav className="order-last sm:order-none w-full sm:w-auto flex gap-6 overflow-x-auto" aria-label="Seções">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                'eyebrow py-1 border-b-2 whitespace-nowrap transition-colors ' + (isActive ? 'text-fg border-accent' : 'text-muted border-transparent hover:text-fg')
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
        {how && (
          <button
            type="button"
            className="sm:ml-auto eyebrow flex items-center gap-1.5 py-1 text-muted hover:text-fg whitespace-nowrap"
            onClick={async () => {
              if (how === 'ios') toast('No iPhone: toque em Compartilhar e depois em “Adicionar à Tela de Início”.');
              else if (await install()) toast('Sebo instalado. Procure o ícone na tela inicial.');
            }}
          >
            <Download size={15} /> Instalar app
          </button>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 flex-1">
        <Outlet />
      </main>

      <footer className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-10 text-sm text-muted/70 italic">Silêncio, por favor. Os livros moram numa pasta do Google Drive.</footer>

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
    <div role="status" key={shown.id} className="fixed z-[60] bottom-5 left-1/2 -translate-x-1/2 card px-5 py-2.5 text-sm animate-rise !bg-paper after:hidden">
      {shown.text}
    </div>
  );
}
