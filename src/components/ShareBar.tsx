type ShareBarProps = {
  count: number;
  busy: boolean;
  downloading: boolean;
  error: string | null;
  onDownload: () => void;
  onShare: () => void;
  onCancel: () => void;
};

export function ShareBar({ count, busy, downloading, error, onDownload, onShare, onCancel }: ShareBarProps) {
  if (count === 0) return null;

  return (
    <div className="share-bar" role="region" aria-label="Fotos selecionadas">
      <div className="share-bar-row">
        <p>{count === 1 ? '1 foto selecionada' : `${count} fotos selecionadas`}</p>
        <button type="button" className="btn btn-solid" onClick={onDownload} disabled={busy}>
          {downloading ? 'Baixando…' : 'Baixar'}
        </button>
        <button type="button" className="btn" onClick={onShare} disabled={busy}>
          {busy && !downloading ? 'Abrindo…' : 'Compartilhar'}
        </button>
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
      </div>
      <p className="share-hint">Baixar guarda as fotos para arrastar no WhatsApp Web. Compartilhar abre o WhatsApp do computador.</p>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
