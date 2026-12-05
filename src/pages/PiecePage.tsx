import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  addPiecePhotos,
  deletePiece,
  deletePiecePhoto,
  messageFrom,
  photoUrl,
  updatePiece,
} from '../api';
import { CatalogGate } from '../components/CatalogGate';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PhotoPicker } from '../components/PhotoPicker';
import { ShareBar } from '../components/ShareBar';
import { wantsProductDetails } from '../catalog';
import { countLabel, deletePieceMessage, formatPriceInput, parsePrice } from '../format';
import { downloadPhotos, sharePhotos } from '../sharePhotos';
import { useCatalog } from '../useCatalog';
import type { Photo } from '../types';

type ConfirmState = { type: 'piece' } | { type: 'photo'; photo: Photo } | null;

export function PiecePage() {
  const { pieceId = '' } = useParams();
  const navigate = useNavigate();
  const { catalog, loading, error, reload } = useCatalog();
  const piece = catalog?.pieces.find((item) => item.id === pieceId) ?? null;
  const category = catalog?.categories.find((item) => item.id === piece?.categoryId) ?? null;
  const details = wantsProductDetails(catalog);

  const [seenId, setSeenId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [selected, setSelected] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [sharing, setSharing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

  if (piece && piece.id !== seenId) {
    setSeenId(piece.id);
    setName(piece.name);
    setPrice(formatPriceInput(piece.price));
    setNotes(piece.notes);
    setSelected(0);
    setLightbox(false);
    setSaved(false);
    setSelecting(false);
    setChosen(new Set());
    setShareError(null);
    setActionError(null);
    setConfirm(null);
  }

  const photos = piece?.photos ?? [];
  const safeIndex = photos.length === 0 ? 0 : ((selected % photos.length) + photos.length) % photos.length;
  const active = photos[safeIndex];
  const picked = photos.filter((photo) => chosen.has(photo.id));

  function stopSelecting() {
    setSelecting(false);
    setChosen(new Set());
    setShareError(null);
  }

  function togglePhoto(id: string) {
    setShareError(null);
    setChosen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function downloadChosen() {
    setDownloading(true);
    setShareError(null);
    try {
      await downloadPhotos(picked);
    } catch (err) {
      setShareError(messageFrom(err));
    } finally {
      setDownloading(false);
    }
  }

  async function shareChosen() {
    setSharing(true);
    setShareError(null);
    try {
      const result = await sharePhotos(picked);
      if (result === 'shared') stopSelecting();
    } catch (err) {
      setShareError(messageFrom(err));
    } finally {
      setSharing(false);
    }
  }

  useEffect(() => {
    if (!details && category) {
      document.title = `${category.name} · Eleganza`;
      return;
    }
    document.title = piece ? `${piece.name} · Eleganza` : 'Eleganza Semijoias';
  }, [piece, category, details]);

  useEffect(() => {
    if (!lightbox || confirm) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setLightbox(false);
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        setSelected((current) => current + 1);
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setSelected((current) => current - 1);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox, confirm]);

  const parsed = parsePrice(price);
  const dirty =
    piece != null &&
    (name.trim().replace(/\s+/g, ' ') !== piece.name ||
      notes.trim() !== piece.notes ||
      !parsed.ok ||
      parsed.value !== piece.price);

  function markDirty(update: () => void) {
    setSaved(false);
    update();
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!piece) return;
    const cleanName = name.trim().replace(/\s+/g, ' ');
    if (!cleanName) {
      setActionError('Informe o nome da peça.');
      return;
    }
    if (!parsed.ok) {
      setActionError('Preço inválido. Use algo como 89,90.');
      return;
    }
    setSaving(true);
    setActionError(null);
    try {
      await updatePiece(piece.id, { name: cleanName, price, notes });
      setName(cleanName);
      setNotes(notes.trim());
      setPrice(parsed.value == null ? '' : formatPriceInput(parsed.value));
      await reload();
      setSaved(true);
    } catch (err) {
      setActionError(messageFrom(err));
    } finally {
      setSaving(false);
    }
  }

  async function upload(incoming: File[]) {
    if (!piece) return;
    const batch = incoming.slice(0, 20);
    if (!batch.length) return;
    if (incoming.length > 20) setActionError('É possível enviar até 20 fotos por vez. As primeiras foram adicionadas.');
    else setActionError(null);
    setUploading(true);
    try {
      await addPiecePhotos(piece.id, batch);
      await reload();
    } catch (err) {
      setActionError(messageFrom(err));
    } finally {
      setUploading(false);
    }
  }

  function ask(next: ConfirmState) {
    setConfirmError(null);
    setConfirm(next);
  }

  function closeConfirm() {
    if (busy) return;
    setConfirm(null);
    setConfirmError(null);
  }

  async function confirmDelete() {
    if (!piece || !confirm) return;
    setBusy(true);
    setConfirmError(null);
    try {
      if (confirm.type === 'piece') {
        await deletePiece(piece.id);
        navigate(category ? `/categoria/${category.id}` : '/');
        return;
      }
      const remaining = piece.photos.length - 1;
      await deletePiecePhoto(piece.id, confirm.photo.id);
      await reload();
      if (remaining <= 0) setLightbox(false);
      setConfirm(null);
    } catch (err) {
      setConfirmError(messageFrom(err));
    } finally {
      setBusy(false);
    }
  }

  function step(delta: number) {
    if (photos.length < 2) return;
    setSelected((current) => {
      const base = ((current % photos.length) + photos.length) % photos.length;
      return (base + delta + photos.length) % photos.length;
    });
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
                <h1>{details ? piece.name : 'Fotos'}</h1>
                <p className="subtitle">
                  {details ? category.name : photos.length === 0 ? 'Nenhuma foto ainda' : countLabel(photos.length, 'foto', 'fotos')}
                </p>
              </div>
              <div className="actions">
                {photos.length > 0 ? (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => (selecting ? stopSelecting() : setSelecting(true))}
                  >
                    {selecting ? 'Cancelar seleção' : 'Selecionar'}
                  </button>
                ) : null}
                <button type="button" className="btn btn-danger" onClick={() => ask({ type: 'piece' })}>
                  {details ? 'Excluir peça' : 'Excluir fotos'}
                </button>
              </div>
            </div>

            {actionError ? (
              <p className="banner-error" role="alert">
                {actionError}
              </p>
            ) : null}

            <div className={[details ? 'piece-layout' : 'piece-layout solo', picked.length > 0 ? 'has-share' : ''].filter(Boolean).join(' ')}>
              <section className="gallery">
                {active ? (
                  <button type="button" className="stage" onClick={() => setLightbox(true)}>
                    <img
                      src={photoUrl(active.filename)}
                      alt={
                        details
                          ? `${piece.name}, foto ${safeIndex + 1} de ${photos.length}`
                          : `Foto ${safeIndex + 1} de ${photos.length}`
                      }
                      draggable={false}
                    />
                  </button>
                ) : (
                  <div className="stage stage-empty">
                    <p>Nenhuma foto ainda</p>
                  </div>
                )}
                {photos.length > 0 ? (
                  <p className="photo-count">
                    {safeIndex + 1} de {photos.length}
                  </p>
                ) : null}
                {photos.length > 0 ? (
                  <ul className="thumbs">
                    {photos.map((photo, index) => {
                      const marked = chosen.has(photo.id);
                      return (
                        <li
                          key={photo.id}
                          className={['thumb', index === safeIndex ? 'selected' : '', selecting && marked ? 'is-marked' : '']
                            .filter(Boolean)
                            .join(' ')}
                        >
                          <button
                            type="button"
                            className="thumb-open"
                            onClick={() => {
                              setSelected(index);
                              if (selecting) togglePhoto(photo.id);
                            }}
                            aria-pressed={selecting ? marked : undefined}
                            aria-label={
                              selecting
                                ? marked
                                  ? `Tirar seleção de ${photo.originalName || 'foto'}`
                                  : `Selecionar ${photo.originalName || 'foto'}`
                                : photo.originalName || 'Foto'
                            }
                            title={photo.originalName}
                          >
                            <img src={photoUrl(photo.filename)} alt="" draggable={false} />
                            {selecting ? (
                              <span className="mark" aria-hidden="true">
                                {marked ? '✓' : ''}
                              </span>
                            ) : null}
                          </button>
                          {selecting ? null : (
                            <button
                              type="button"
                              className="thumb-delete"
                              aria-label={`Excluir foto ${index + 1}`}
                              onClick={() => ask({ type: 'photo', photo })}
                            >
                              ×
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
                <PhotoPicker
                  onAdd={(incoming) => void upload(incoming)}
                  disabled={uploading || busy}
                  status={uploading ? 'Enviando fotos…' : null}
                />
              </section>

              {details ? (
              <form className="details" onSubmit={(event) => void save(event)}>
                <label className="field">
                  <span>Nome</span>
                  <input
                    value={name}
                    onChange={(event) => markDirty(() => setName(event.target.value))}
                    maxLength={80}
                    autoComplete="off"
                  />
                </label>
                <label className="field">
                  <span>Preço (R$)</span>
                  <input
                    value={price}
                    onChange={(event) => markDirty(() => setPrice(event.target.value))}
                    placeholder="Ex.: 89,90"
                    inputMode="decimal"
                    autoComplete="off"
                  />
                </label>
                <label className="field">
                  <span>Observação</span>
                  <textarea
                    value={notes}
                    onChange={(event) => markDirty(() => setNotes(event.target.value))}
                    placeholder="Banho, tamanho, detalhes da peça"
                    maxLength={2000}
                  />
                </label>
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

            <ShareBar
              count={picked.length}
              busy={sharing || downloading}
              downloading={downloading}
              error={shareError}
              onDownload={() => void downloadChosen()}
              onShare={() => void shareChosen()}
              onCancel={stopSelecting}
            />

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
                {photos.length > 1 ? (
                  <>
                    <button
                      type="button"
                      className="lightbox-nav prev"
                      aria-label="Foto anterior"
                      onMouseDown={(event) => event.stopPropagation()}
                      onClick={() => step(-1)}
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      className="lightbox-nav next"
                      aria-label="Próxima foto"
                      onMouseDown={(event) => event.stopPropagation()}
                      onClick={() => step(1)}
                    >
                      ›
                    </button>
                  </>
                ) : null}
                <img
                  src={photoUrl(active.filename)}
                  alt={
                    details
                      ? `${piece.name}, foto ${safeIndex + 1} de ${photos.length}`
                      : `Foto ${safeIndex + 1} de ${photos.length}`
                  }
                  onMouseDown={(event) => event.stopPropagation()}
                />
                <p className="lightbox-count">
                  {safeIndex + 1} de {photos.length}
                </p>
              </div>
            ) : null}

            <ConfirmDialog
              open={confirm != null}
              title={confirm?.type === 'photo' ? 'Excluir foto' : details ? 'Excluir peça' : 'Excluir fotos'}
              message={
                confirm?.type === 'photo'
                  ? 'Excluir esta foto? Ela será apagada do computador e não poderá ser recuperada.'
                  : details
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
