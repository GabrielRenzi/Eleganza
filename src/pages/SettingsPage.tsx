import { useEffect, useState } from 'react';
import { messageFrom, updateSettings } from '../api';
import { wantsProductDetails } from '../catalog';
import { CatalogGate } from '../components/CatalogGate';
import { useCatalog } from '../useCatalog';

export function SettingsPage() {
  const { catalog, loading, error, reload } = useCatalog();
  const [pending, setPending] = useState<boolean | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = 'Configuração · Eleganza';
  }, []);

  async function toggle(next: boolean) {
    setPending(next);
    setBusy(true);
    setSaveError(null);
    try {
      await updateSettings({ productDetails: next });
      await reload();
      setPending(null);
    } catch (err) {
      setPending(null);
      setSaveError(messageFrom(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <CatalogGate catalog={catalog} loading={loading} error={error} onRetry={() => void reload()}>
      {(data) => {
        const enabled = pending ?? wantsProductDetails(data);
        return (
          <>
            <div className="page-head">
              <div>
                <h1>Configuração</h1>
                <p className="subtitle">Escolha o que pedir ao cadastrar uma peça.</p>
              </div>
            </div>
            <div className="setting">
              <button
                type="button"
                role="switch"
                className={enabled ? 'switch on' : 'switch'}
                aria-checked={enabled}
                aria-labelledby="product-details-label"
                disabled={busy}
                onClick={() => void toggle(!enabled)}
              >
                <span className="switch-knob" />
              </button>
              <div id="product-details-label">
                <strong>Pedir nome, preço e observação</strong>
                <p>
                  {enabled
                    ? 'O cadastro pede os dados da peça além das fotos.'
                    : 'Desligado: o cadastro pede só as fotos da categoria.'}
                </p>
              </div>
            </div>
            {saveError ? (
              <p className="form-error" role="alert">
                {saveError}
              </p>
            ) : null}
          </>
        );
      }}
    </CatalogGate>
  );
}
