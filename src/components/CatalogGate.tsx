import type { ReactNode } from 'react';
import type { Catalog } from '../types';

type CatalogGateProps = {
  catalog: Catalog | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  children: (catalog: Catalog) => ReactNode;
};

export function CatalogGate({ catalog, loading, error, onRetry, children }: CatalogGateProps) {
  if ((loading && !catalog) || (!catalog && !error)) {
    return <p className="status-line">Carregando…</p>;
  }

  if (!catalog) {
    return (
      <div className="empty">
        <h2>Não foi possível abrir o catálogo</h2>
        <p>{error}</p>
        <button type="button" className="btn" onClick={onRetry}>
          Tentar de novo
        </button>
      </div>
    );
  }

  return (
    <>
      {error ? (
        <p className="banner-error" role="alert">
          {error}
        </p>
      ) : null}
      {children(catalog)}
    </>
  );
}
