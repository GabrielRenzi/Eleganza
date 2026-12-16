import { useEffect, useState } from 'react';
import { messageFrom, updateSettings } from '../api';
import { readSettings } from '../catalog';
import { CatalogGate } from '../components/CatalogGate';
import { useCatalog } from '../useCatalog';
import type { Settings } from '../types';

const options: { key: keyof Settings; label: string; on: string; off: string }[] = [
  {
    key: 'askName',
    label: 'Pedir nome',
    on: 'O cadastro pede o nome da peça.',
    off: 'Desligado: o nome não é pedido.',
  },
  {
    key: 'askPrice',
    label: 'Pedir preço',
    on: 'O cadastro pede o preço da peça.',
    off: 'Desligado: o preço não é pedido.',
  },
  {
    key: 'askNotes',
    label: 'Pedir observação',
    on: 'O cadastro pede uma observação.',
    off: 'Desligado: a observação não é pedida.',
  },
];

export function SettingsPage() {
  const { catalog, loading, error, reload } = useCatalog();
  const [pending, setPending] = useState<Partial<Settings>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<keyof Settings | null>(null);

  useEffect(() => {
    document.title = 'Configuração · Eleganza';
  }, []);

  async function toggle(current: Settings, key: keyof Settings) {
    const next = !current[key];
    setPending((value) => ({ ...value, [key]: next }));
    setBusyKey(key);
    setSaveError(null);
    try {
      await updateSettings({ ...current, [key]: next });
      await reload();
      setPending((value) => {
        const rest = { ...value };
        delete rest[key];
        return rest;
      });
    } catch (err) {
      setPending((value) => {
        const rest = { ...value };
        delete rest[key];
        return rest;
      });
      setSaveError(messageFrom(err));
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <CatalogGate catalog={catalog} loading={loading} error={error} onRetry={() => void reload()}>
      {(data) => {
        const saved = readSettings(data);
        const fields = { ...saved, ...pending };
        return (
          <>
            <div className="page-head">
              <div>
                <h1>Configuração</h1>
                <p className="subtitle">
                  O que estiver ligado aparece no cadastro e vai junto quando a foto é enviada no WhatsApp.
                </p>
              </div>
            </div>
            <div className="settings-list">
              {options.map((option) => {
                const enabled = fields[option.key];
                return (
                  <div className="setting" key={option.key}>
                    <button
                      type="button"
                      role="switch"
                      className={enabled ? 'switch on' : 'switch'}
                      aria-checked={enabled}
                      aria-labelledby={`${option.key}-label`}
                      disabled={busyKey != null}
                      onClick={() => void toggle(saved, option.key)}
                    >
                      <span className="switch-knob" />
                    </button>
                    <div id={`${option.key}-label`}>
                      <strong>{option.label}</strong>
                      <p>{enabled ? option.on : option.off}</p>
                    </div>
                  </div>
                );
              })}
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
