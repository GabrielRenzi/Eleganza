import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { getNetwork } from '../api';
import { Logo } from './Logo';

export function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const onSettings = location.pathname === '/configuracoes';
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
        {onSettings ? (
          <button
            type="button"
            className="back-arrow"
            aria-label="Voltar"
            onClick={() => (location.key === 'default' ? navigate('/') : navigate(-1))}
          >
            ←
          </button>
        ) : (
          <Link to="/configuracoes" className="settings-link">
            Configuração
          </Link>
        )}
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
