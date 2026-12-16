import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  createPiece,
  deleteCategory,
  deletePiece,
  deletePiecePhoto,
  messageFrom,
  photoUrl,
  updateCategory,
} from '../api';
import { piecesOf, readSettings, wantsAnyDetail } from '../catalog';
import { CatalogGate } from '../components/CatalogGate';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Dialog } from '../components/Dialog';
import { PhotoPicker, PhotoPreviewList } from '../components/PhotoPicker';
import { PriceOffers, PriceOffersFromInput } from '../components/PriceOffers';
import { ShareBar } from '../components/ShareBar';
import { countLabel, deleteCategoryMessage, formatPrice, nameFromFile, parsePrice, shareCaption } from '../format';
import { downloadPhotos, sharePhotos } from '../sharePhotos';
import { useCatalog } from '../useCatalog';
import type { Photo, Piece, Settings } from '../types';

type Mode = 'rename' | 'piece' | 'delete' | null;

export function CategoryPage() {
  const { categoryId = '' } = useParams();
  const navigate = useNavigate();
  const { catalog, loading, error, reload } = useCatalog();
  const [seenId, setSeenId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState<Mode>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [sharing, setSharing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [confirmPhotos, setConfirmPhotos] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (categoryId && categoryId !== seenId) {
    setSeenId(categoryId);
    setSearch('');
    setMode(null);
    setFormError(null);
    setSelecting(false);
    setChosen(new Set());
    setShareError(null);
    setShareNote(null);
    setConfirmPhotos(false);
    setDeleteError(null);
  }

  const category = catalog?.categories.find((item) => item.id === categoryId) ?? null;

  useEffect(() => {
    document.title = category ? `${category.name} · Eleganza` : 'Eleganza Semijoias';
  }, [category]);

  function stopSelecting() {
    if (deleting) return;
    setSelecting(false);
    setChosen(new Set());
    setShareError(null);
    setShareNote(null);
    setConfirmPhotos(false);
    setDeleteError(null);
  }

  function rememberShare(result: 'shared' | 'cancelled' | 'copied' | boolean) {
    if (result === 'copied' || result === true) {
      setShareNote('Os dados da peça foram copiados. Cole na conversa do WhatsApp.');
      return;
    }
    if (result === 'shared') stopSelecting();
  }

  function toggleIds(ids: string[]) {
    if (ids.length === 0) return;
    setShareError(null);
    setChosen((current) => {
      const next = new Set(current);
      const allOn = ids.every((id) => next.has(id));
      for (const id of ids) {
        if (allOn) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  }

  function chosenPhotos(list: Piece[]) {
    return list.flatMap((piece) => piece.photos).filter((photo) => chosen.has(photo.id));
  }

  function chosenPieces(list: Piece[]) {
    return list.filter((piece) => piece.photos.some((photo) => chosen.has(photo.id)));
  }

  function captionFor(list: Piece[]) {
    return shareCaption(chosenPieces(list), readSettings(catalog));
  }

  async function downloadChosen(list: Piece[]) {
    setDownloading(true);
    setShareError(null);
    setShareNote(null);
    try {
      rememberShare(await downloadPhotos(chosenPhotos(list), captionFor(list)));
    } catch (err) {
      setShareError(messageFrom(err));
    } finally {
      setDownloading(false);
    }
  }

  async function removeChosen(list: Piece[]) {
    const targets = chosenPieces(list);
    setDeleting(true);
    setDeleteError(null);
    try {
      for (const piece of targets) {
        const selected = piece.photos.filter((photo) => chosen.has(photo.id));
        if (selected.length === piece.photos.length) {
          await deletePiece(piece.id);
          continue;
        }
        for (const photo of selected) {
          await deletePiecePhoto(piece.id, photo.id);
        }
      }
      await reload();
      setDeleting(false);
      stopSelecting();
    } catch (err) {
      setDeleteError(messageFrom(err));
      setDeleting(false);
    }
  }

  async function shareChosen(list: Piece[]) {
    setSharing(true);
    setShareError(null);
    setShareNote(null);
    try {
      rememberShare(await sharePhotos(chosenPhotos(list), captionFor(list)));
    } catch (err) {
      setShareError(messageFrom(err));
    } finally {
      setSharing(false);
    }
  }

  function closeDialog() {
    if (busy) return;
    setMode(null);
    setFormError(null);
  }

  function openRename() {
    if (!category) return;
    setName(category.name);
    setFormError(null);
    setMode('rename');
  }

  function openPiece() {
    setName('');
    setPrice('');
    setNotes('');
    setFiles([]);
    setFormError(null);
    setMode('piece');
  }

  function addFiles(incoming: File[]) {
    setFiles((current) => {
      const next = [...current, ...incoming];
      if (next.length > 20) {
        setFormError('É possível enviar até 20 fotos por vez.');
        return next.slice(0, 20);
      }
      setFormError(null);
      return next;
    });
  }

  async function submitRename(event: FormEvent) {
    event.preventDefault();
    if (!category) return;
    const clean = name.trim().replace(/\s+/g, ' ');
    if (!clean) {
      setFormError('Informe o nome da categoria.');
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await updateCategory(category.id, clean);
      await reload();
      setMode(null);
    } catch (err) {
      setFormError(messageFrom(err));
    } finally {
      setBusy(false);
    }
  }

  async function submitPiece(event: FormEvent) {
    event.preventDefault();
    if (!category || !catalog) return;
    const fields = readSettings(catalog);
    const details = wantsAnyDetail(fields);
    let pieceName = fields.askName ? name.trim().replace(/\s+/g, ' ') : files[0] ? nameFromFile(files[0]) : 'Peça';
    const piecePrice = fields.askPrice ? price : '';
    const pieceNotes = fields.askNotes ? notes : '';
    if (!details && !files.length) {
      setFormError('Escolha ao menos uma foto.');
      return;
    }
    if (fields.askName && !pieceName) {
      setFormError('Informe o nome da peça.');
      return;
    }
    const parsed = fields.askPrice ? parsePrice(piecePrice) : { ok: true as const, value: null };
    if (!parsed.ok) {
      setFormError('Preço inválido. Use algo como 89,90.');
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await createPiece({
        categoryId: category.id,
        name: pieceName,
        price: piecePrice,
        notes: pieceNotes,
        photos: files,
      });
      await reload();
      setMode(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setFormError(messageFrom(err));
    } finally {
      setBusy(false);
    }
  }

  async function removeCategory() {
    if (!category) return;
    setBusy(true);
    setFormError(null);
    try {
      await deleteCategory(category.id);
      navigate('/');
    } catch (err) {
      setFormError(messageFrom(err));
      setBusy(false);
    }
  }

  return (
    <CatalogGate catalog={catalog} loading={loading} error={error} onRetry={() => void reload()}>
      {(data) => {
        if (!category) {
          return (
            <div className="empty">
              <h2>Categoria não encontrada</h2>
              <p>Ela pode ter sido excluída.</p>
              <Link to="/" className="btn">
                Voltar às categorias
              </Link>
            </div>
          );
        }

        const pieces = piecesOf(data, category.id);
        const photoCount = pieces.reduce((total, piece) => total + piece.photos.length, 0);
        const fields = readSettings(data);
        const details = wantsAnyDetail(fields);
        const query = search.trim().toLocaleLowerCase('pt-BR');
        const visible = query
          ? pieces.filter((piece) => piece.name.toLocaleLowerCase('pt-BR').includes(query))
          : pieces;

        return (
          <>
            <Link to="/" className="back-link">
              Categorias
            </Link>
            <div className="page-head">
              <div>
                <h1>{category.name}</h1>
                <p className="subtitle">{summarize(pieces.length, photoCount, details)}</p>
              </div>
              <div className="actions">
                {photoCount > 0 ? (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => (selecting ? stopSelecting() : setSelecting(true))}
                  >
                    {selecting ? 'Cancelar seleção' : 'Selecionar'}
                  </button>
                ) : null}
                <button type="button" className="btn" onClick={openRename}>
                  Renomear
                </button>
                <button type="button" className="btn btn-danger" onClick={() => setMode('delete')}>
                  Excluir
                </button>
                <button type="button" className="btn btn-solid" onClick={openPiece}>
                  {details ? 'Nova peça' : 'Adicionar fotos'}
                </button>
              </div>
            </div>

            {fields.askName && pieces.length > 0 ? (
              <div className="search">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar pelo nome da peça"
                  aria-label="Buscar pelo nome da peça"
                />
              </div>
            ) : null}

            <PieceGrid
              pieces={pieces}
              visible={visible}
              query={query}
              fields={fields}
              selecting={selecting}
              chosen={chosen}
              onToggle={toggleIds}
            />

            <ShareBar
              count={chosen.size}
              busy={sharing || downloading || deleting}
              downloading={downloading}
              sharing={sharing}
              error={shareError}
              note={shareNote}
              onDownload={() => void downloadChosen(pieces)}
              onShare={() => void shareChosen(pieces)}
              onDelete={() => {
                setDeleteError(null);
                setConfirmPhotos(true);
              }}
              onCancel={stopSelecting}
            />

            <ConfirmDialog
              open={confirmPhotos}
              title="Excluir fotos"
              message={
                chosen.size === 1
                  ? 'Excluir esta foto? Ela será apagada do computador e não poderá ser recuperada.'
                  : `Excluir estas ${chosen.size} fotos? Elas serão apagadas do computador e não poderão ser recuperadas.`
              }
              error={deleteError}
              busy={deleting}
              onCancel={() => {
                if (deleting) return;
                setConfirmPhotos(false);
                setDeleteError(null);
              }}
              onConfirm={() => void removeChosen(pieces)}
            />

            <Dialog open={mode === 'rename'} title="Renomear categoria" onClose={closeDialog} busy={busy}>
              <form onSubmit={(event) => void submitRename(event)}>
                <label className="field">
                  <span>Nome</span>
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={48}
                    autoFocus
                    autoComplete="off"
                  />
                </label>
                {formError ? (
                  <p className="form-error" role="alert">
                    {formError}
                  </p>
                ) : null}
                <div className="dialog-actions">
                  <button type="button" className="btn" onClick={closeDialog} disabled={busy}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-solid" disabled={busy}>
                    {busy ? 'Salvando…' : 'Salvar'}
                  </button>
                </div>
              </form>
            </Dialog>

            <Dialog
              open={mode === 'piece'}
              title={details ? 'Nova peça' : 'Adicionar fotos'}
              onClose={closeDialog}
              busy={busy}
              wide
            >
              <form onSubmit={(event) => void submitPiece(event)}>
                {fields.askName ? (
                  <label className="field">
                    <span>Nome</span>
                    <input
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Ex.: Argola dourada"
                      maxLength={80}
                      autoFocus
                      autoComplete="off"
                    />
                  </label>
                ) : null}
                {fields.askPrice ? (
                  <label className="field">
                    <span>Preço (R$)</span>
                    <input
                      value={price}
                      onChange={(event) => setPrice(event.target.value)}
                      placeholder="Ex.: 89,90"
                      inputMode="decimal"
                      autoFocus={!fields.askName}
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
                      onChange={(event) => setNotes(event.target.value)}
                      placeholder="Banho, tamanho, detalhes da peça"
                      maxLength={2000}
                      autoFocus={!fields.askName && !fields.askPrice}
                    />
                  </label>
                ) : null}
                <PhotoPicker onAdd={addFiles} disabled={busy} />
                <PhotoPreviewList
                  files={files}
                  disabled={busy}
                  onRemove={(index) => setFiles((current) => current.filter((_, item) => item !== index))}
                />
                {formError ? (
                  <p className="form-error" role="alert">
                    {formError}
                  </p>
                ) : null}
                <div className="dialog-actions">
                  <button type="button" className="btn" onClick={closeDialog} disabled={busy}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-solid" disabled={busy}>
                    {busy ? 'Salvando…' : details ? 'Cadastrar peça' : 'Adicionar fotos'}
                  </button>
                </div>
              </form>
            </Dialog>

            <ConfirmDialog
              open={mode === 'delete'}
              title="Excluir categoria"
              message={deleteCategoryMessage(category.name, pieces.length, photoCount)}
              error={formError}
              busy={busy}
              onCancel={closeDialog}
              onConfirm={() => void removeCategory()}
            />
          </>
        );
      }}
    </CatalogGate>
  );
}

function summarize(pieces: number, photos: number, details: boolean): string {
  if (!details) {
    if (photos === 0) return 'Nenhuma foto ainda';
    return countLabel(photos, 'foto', 'fotos');
  }
  if (pieces === 0) return 'Nenhuma peça ainda';
  const photoBit = photos === 0 ? 'sem fotos' : countLabel(photos, 'foto', 'fotos');
  return `${countLabel(pieces, 'peça', 'peças')} · ${photoBit}`;
}

function PieceGrid({
  pieces,
  visible,
  query,
  fields,
  selecting,
  chosen,
  onToggle,
}: {
  pieces: Piece[];
  visible: Piece[];
  query: string;
  fields: Settings;
  selecting: boolean;
  chosen: Set<string>;
  onToggle: (ids: string[]) => void;
}) {
  const details = wantsAnyDetail(fields);
  if (!pieces.length) {
    return (
      <div className="empty">
        <h2>{details ? 'Nenhuma peça ainda' : 'Nenhuma foto ainda'}</h2>
        <p>{details ? 'Adicione a primeira peça desta categoria.' : 'Adicione as fotos desta categoria.'}</p>
      </div>
    );
  }

  if (!visible.length) {
    return (
      <div className="empty">
        <h2>Nenhuma peça encontrada</h2>
        <p>Nada com “{query}” nesta categoria.</p>
      </div>
    );
  }

  if (!details) {
    const photos = visible.flatMap((piece) => piece.photos.map((photo) => ({ photo, pieceId: piece.id })));
    if (!photos.length) {
      return (
        <div className="empty">
          <h2>Nenhuma foto ainda</h2>
          <p>Adicione as fotos desta categoria.</p>
        </div>
      );
    }
    return (
      <div className={chosen.size > 0 ? 'card-grid has-share' : 'card-grid'}>
        {photos.map(({ photo, pieceId }) => (
          <PhotoTile
            key={photo.id}
            photo={photo}
            pieceId={pieceId}
            selecting={selecting}
            marked={chosen.has(photo.id)}
            onToggle={onToggle}
          />
        ))}
      </div>
    );
  }

  return (
    <div className={chosen.size > 0 ? 'card-grid has-share' : 'card-grid'}>
      {visible.map((piece) => {
        const ids = piece.photos.map((photo) => photo.id);
        const marked = ids.length > 0 && ids.every((id) => chosen.has(id));
        const cover = (
          <>
            <div className="cover">
              {piece.photos[0] ? <img src={photoUrl(piece.photos[0].filename)} alt="" /> : <div className="cover-empty">Sem foto</div>}
              {selecting && ids.length > 0 ? <span className="mark" aria-hidden="true">{marked ? '✓' : ''}</span> : null}
            </div>
            <div className="card-body">
              {fields.askName ? <h2>{piece.name}</h2> : null}
              {fields.askPrice ? (
                <>
                  <p className={piece.price == null ? 'card-meta' : 'price'}>{formatPrice(piece.price)}</p>
                  <PriceOffers price={piece.price} />
                </>
              ) : null}
              {fields.askNotes && piece.notes ? <p className="note-line">{piece.notes}</p> : null}
            </div>
          </>
        );
        if (!selecting || ids.length === 0) {
          return (
            <Link key={piece.id} to={`/peca/${piece.id}`} className="catalog-card">
              {cover}
            </Link>
          );
        }
        return (
          <button
            key={piece.id}
            type="button"
            className={marked ? 'catalog-card is-marked' : 'catalog-card'}
            aria-pressed={marked}
            onClick={() => onToggle(ids)}
          >
            {cover}
          </button>
        );
      })}
    </div>
  );
}

function PhotoTile({
  photo,
  pieceId,
  selecting,
  marked,
  onToggle,
}: {
  photo: Photo;
  pieceId: string;
  selecting: boolean;
  marked: boolean;
  onToggle: (ids: string[]) => void;
}) {
  const cover = (
    <div className="cover">
      <img src={photoUrl(photo.filename)} alt="" />
      {selecting ? (
        <span className="mark" aria-hidden="true">
          {marked ? '✓' : ''}
        </span>
      ) : null}
    </div>
  );

  if (!selecting) {
    return (
      <Link to={`/peca/${pieceId}?foto=${photo.id}`} className="catalog-card photo-only" aria-label={photo.originalName || 'Foto'}>
        {cover}
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={marked ? 'catalog-card photo-only is-marked' : 'catalog-card photo-only'}
      aria-pressed={marked}
      aria-label={marked ? `Tirar seleção de ${photo.originalName}` : `Selecionar ${photo.originalName}`}
      onClick={() => onToggle([photo.id])}
    >
      {cover}
    </button>
  );
}
