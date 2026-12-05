import { useEffect, useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { getNetwork } from '../api';
import { Logo } from './Logo';

export function Layout() {
  const [phoneUrls, setPhoneUrls] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    getNetwork()
      .then((urls) => {
        if (!cancelled) setPhoneUrls(urls);
      })
      .catch(() => {
        if (!cancelled) setPhoneUrls([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="settings-link" href="/configuracoes" target="_blank" rel="noreferrer">
          Configuração
        </a>
        <Link to="/" className="brand-link" aria-label="Eleganza Semijoias, início">
          <Logo />
        </Link>
        <span className="topbar-balance" aria-hidden="true" />
      </header>
      <main className="main">
        <Outlet />
      </main>
      <footer className="footer">
        <p>Catálogo guardado neste computador</p>
        {phoneUrls.length > 0 ? (
          <p className="footer-phone">No celular, abra {phoneUrls.join(' ou ')}</p>
        ) : null}
      </footer>
    </div>
  );
}
