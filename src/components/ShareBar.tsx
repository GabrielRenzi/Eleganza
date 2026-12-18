type ShareBarProps = {
  count: number;
  busy: boolean;
  downloading: boolean;
  sharing: boolean;
  error: string | null;
  note: string | null;
  onDownload: () => void;
  onShare: () => void;
  onDelete: () => void;
  onCancel: () => void;
};

export function ShareBar({
  count,
  busy,
  downloading,
  sharing,
  error,
  note,
  onDownload,
  onShare,
  onDelete,
  onCancel,
}: ShareBarProps) {
  if (count === 0) return null;

  return (
    <div className="share-bar" role="region" aria-label="Fotos selecionadas">
      <div className="share-bar-row">
        <p>{count === 1 ? '1 foto selecionada' : `${count} fotos selecionadas`}</p>
        <button type="button" className="btn btn-solid" onClick={onDownload} disabled={busy}>
          {downloading ? 'Baixando…' : 'Baixar'}
        </button>
        <button type="button" className="btn" onClick={onShare} disabled={busy}>
          {sharing ? 'Abrindo…' : 'Compartilhar'}
        </button>
        <button type="button" className="btn btn-danger" onClick={onDelete} disabled={busy}>
          Excluir
        </button>
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
      </div>
      <p className="share-hint">
        {note ||
          'Cada foto sai com o preço escrito nela. Baixar serve para arrastar no WhatsApp Web. Compartilhar abre o WhatsApp do computador.'}
      </p>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
