import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { deletePiece, messageFrom, photoUrl, updatePiece } from '../api';
import { CatalogGate } from '../components/CatalogGate';
import { PriceOffersFromInput } from '../components/PriceOffers';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { readSettings, wantsAnyDetail } from '../catalog';
import { deletePieceMessage, formatPriceInput, parsePrice } from '../format';
import { useCatalog } from '../useCatalog';

export function PiecePage() {
  const { pieceId = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { catalog, loading, error, reload } = useCatalog();
  const piece = catalog?.pieces.find((item) => item.id === pieceId) ?? null;
  const category = catalog?.categories.find((item) => item.id === piece?.categoryId) ?? null;
  const fields = readSettings(catalog);
  const details = wantsAnyDetail(fields);

  const [seenId, setSeenId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [lightbox, setLightbox] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  if (piece && piece.id !== seenId) {
    setSeenId(piece.id);
    setName(piece.name);
    setPrice(formatPriceInput(piece.price));
    setNotes(piece.notes);
    setLightbox(false);
    setSaved(false);
    setActionError(null);
    setConfirm(false);
  }

  const photos = piece?.photos ?? [];
  const requested = params.get('foto');
  const active = photos.find((photo) => photo.id === requested) ?? photos[0];

  useEffect(() => {
    if (!fields.askName && category) {
      document.title = `${category.name} · Eleganza`;
      return;
    }
    document.title = piece ? `${piece.name} · Eleganza` : 'Eleganza Semijoias';
  }, [piece, category, fields.askName]);

  useEffect(() => {
    if (!lightbox || confirm) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setLightbox(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox, confirm]);

  const parsed = parsePrice(price);
  const dirty =
    piece != null &&
    ((fields.askName && name.trim().replace(/\s+/g, ' ') !== piece.name) ||
      (fields.askNotes && notes.trim() !== piece.notes) ||
      (fields.askPrice && (!parsed.ok || parsed.value !== piece.price)));

  function markDirty(update: () => void) {
    setSaved(false);
    update();
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!piece) return;
    const cleanName = fields.askName ? name.trim().replace(/\s+/g, ' ') : piece.name;
    if (fields.askName && !cleanName) {
      setActionError('Informe o nome da peça.');
      return;
    }
    if (fields.askPrice && !parsed.ok) {
      setActionError('Preço inválido. Use algo como 89,90.');
      return;
    }
    const nextPrice = fields.askPrice ? price : formatPriceInput(piece.price);
    const nextNotes = fields.askNotes ? notes : piece.notes;
    setSaving(true);
    setActionError(null);
    try {
      await updatePiece(piece.id, { name: cleanName, price: nextPrice, notes: nextNotes });
      setName(cleanName);
      setNotes(nextNotes.trim());
      setPrice(fields.askPrice && parsed.ok && parsed.value != null ? formatPriceInput(parsed.value) : fields.askPrice ? '' : formatPriceInput(piece.price));
      await reload();
      setSaved(true);
    } catch (err) {
      setActionError(messageFrom(err));
    } finally {
      setSaving(false);
    }
  }

  function askDelete() {
    setConfirmError(null);
    setConfirm(true);
  }

  function closeConfirm() {
    if (busy) return;
    setConfirm(false);
    setConfirmError(null);
  }

  async function confirmDelete() {
    if (!piece || !confirm) return;
    setBusy(true);
    setConfirmError(null);
    try {
      await deletePiece(piece.id);
      navigate(category ? `/categoria/${category.id}` : '/');
    } catch (err) {
      setConfirmError(messageFrom(err));
      setBusy(false);
    }
  }

  return (
    <CatalogGate catalog={catalog} loading={loading} error={error} onRetry={() => void reload()}>
      {() => {
        if (!piece || !category) {
          return (
            <div className="empty">
              <h2>Peça não encontrada</h2>
              <p>Ela pode ter sido excluída.</p>
              <Link to="/" className="btn">
                Voltar às categorias
              </Link>
            </div>
          );
        }

        return (
          <>
            <Link to={`/categoria/${category.id}`} className="back-link">
              {category.name}
            </Link>
            <div className="page-head">
              <div>
                <h1>{fields.askName ? piece.name : 'Fotos'}</h1>
                {details ? <p className="subtitle">{category.name}</p> : null}
              </div>
              <div className="actions">
                <button type="button" className="btn btn-danger" onClick={askDelete}>
                  {details ? 'Excluir peça' : 'Excluir fotos'}
                </button>
              </div>
            </div>

            {actionError ? (
              <p className="banner-error" role="alert">
                {actionError}
              </p>
            ) : null}

            <div className={details ? 'piece-layout' : 'piece-layout solo'}>
              <section className="gallery">
                {active ? (
                  <button type="button" className="stage" onClick={() => setLightbox(true)}>
                    <img
                      src={photoUrl(active.filename)}
                      alt={fields.askName ? piece.name : active.originalName || 'Foto'}
                      draggable={false}
                    />
                  </button>
                ) : (
                  <div className="stage stage-empty">
                    <p>Nenhuma foto ainda</p>
                  </div>
                )}
              </section>

              {details ? (
              <form className="details" onSubmit={(event) => void save(event)}>
                {fields.askName ? (
                  <label className="field">
                    <span>Nome</span>
                    <input
                      value={name}
                      onChange={(event) => markDirty(() => setName(event.target.value))}
                      maxLength={80}
                      autoComplete="off"
                    />
                  </label>
                ) : null}
                {fields.askPrice ? (
                  <label className="field">
                    <span>Preço (R$)</span>
                    <input
                      value={price}
                      onChange={(event) => markDirty(() => setPrice(event.target.value))}
                      placeholder="Ex.: 89,90"
                      inputMode="decimal"
                      autoComplete="off"
                    />
                    <PriceOffersFromInput value={price} />
                  </label>
                ) : null}
                {fields.askNotes ? (
                  <label className="field">
                    <span>Observação</span>
                    <textarea
                      value={notes}
                      onChange={(event) => markDirty(() => setNotes(event.target.value))}
                      placeholder="Banho, tamanho, detalhes da peça"
                      maxLength={2000}
                    />
                  </label>
                ) : null}
                <div className="save-row">
                  <button type="submit" className="btn btn-solid" disabled={!dirty || saving}>
                    {saving ? 'Salvando…' : 'Salvar alterações'}
                  </button>
                  {saved && !dirty ? (
                    <span className="saved-note" role="status">
                      Alterações salvas
                    </span>
                  ) : null}
                </div>
              </form>
              ) : null}
            </div>

            {lightbox && active ? (
              <div className="lightbox" onMouseDown={() => setLightbox(false)}>
                <button
                  type="button"
                  className="lightbox-close"
                  aria-label="Fechar"
                  onMouseDown={(event) => event.stopPropagation()}
                  onClick={() => setLightbox(false)}
                >
                  ×
                </button>
                <img
                  src={photoUrl(active.filename)}
                  alt={fields.askName ? piece.name : active.originalName || 'Foto'}
                  onMouseDown={(event) => event.stopPropagation()}
                />
              </div>
            ) : null}

            <ConfirmDialog
              open={confirm}
              title={details ? 'Excluir peça' : 'Excluir fotos'}
              message={
                details
                  ? deletePieceMessage(piece.name, piece.photos.length)
                  : 'Excluir estas fotos? Elas serão apagadas do computador e não poderão ser recuperadas.'
              }
              error={confirmError}
              busy={busy}
              onCancel={closeConfirm}
              onConfirm={() => void confirmDelete()}
            />
          </>
        );
      }}
    </CatalogGate>
  );
}
