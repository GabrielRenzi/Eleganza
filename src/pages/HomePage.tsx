import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { createCategory, messageFrom, photoUrl } from '../api';
import { coverPhotos, piecesOf, sortedCategories } from '../catalog';
import { CatalogGate } from '../components/CatalogGate';
import { Dialog } from '../components/Dialog';
import { useCatalog } from '../useCatalog';
import type { Catalog, Category, Photo } from '../types';

export function HomePage() {
  const { catalog, loading, error, reload } = useCatalog();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = 'Eleganza Semijoias';
  }, []);

  function openDialog() {
    setName('');
    setFormError(null);
    setOpen(true);
  }

  function closeDialog() {
    if (busy) return;
    setOpen(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const clean = name.trim().replace(/\s+/g, ' ');
    if (!clean) {
      setFormError('Informe o nome da categoria.');
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await createCategory(clean);
      await reload();
      setOpen(false);
    } catch (err) {
      setFormError(messageFrom(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <CatalogGate catalog={catalog} loading={loading} error={error} onRetry={() => void reload()}>
      {(data) => (
        <>
          <div className="page-head">
            <div>
              <h1>Categorias</h1>
              <p className="subtitle">Organize a vitrine por tipo de peça.</p>
            </div>
            <button type="button" className="btn btn-solid" onClick={openDialog}>
              Nova categoria
            </button>
          </div>
          <CategoryGrid catalog={data} />
          <Dialog open={open} title="Nova categoria" onClose={closeDialog} busy={busy}>
            <form onSubmit={(event) => void submit(event)}>
              <label className="field">
                <span>Nome</span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Ex.: Brincos"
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
                  {busy ? 'Salvando…' : 'Cadastrar'}
                </button>
              </div>
            </form>
          </Dialog>
        </>
      )}
    </CatalogGate>
  );
}

function CategoryGrid({ catalog }: { catalog: Catalog }) {
  const categories = sortedCategories(catalog);
  if (!categories.length) {
    return (
      <div className="empty">
        <h2>Nenhuma categoria ainda</h2>
        <p>Cadastre brincos, colares, anéis e o que mais fizer parte da vitrine.</p>
      </div>
    );
  }

  return (
    <div className="card-grid">
      {categories.map((category) => {
        const pieces = piecesOf(catalog, category.id);
        return (
          <CategoryCard key={category.id} category={category} count={pieces.length} photos={coverPhotos(pieces)} />
        );
      })}
    </div>
  );
}

function CategoryCard({ category, count, photos }: { category: Category; count: number; photos: Photo[] }) {
  const label = count === 0 ? 'Nenhuma peça' : count === 1 ? '1 peça' : `${count} peças`;
  return (
    <Link to={`/categoria/${category.id}`} className="catalog-card">
      <div className="cover">
        {photos.length === 0 ? (
          <div className="mosaic-empty" aria-hidden="true">
            <span>{category.name.slice(0, 1).toLocaleUpperCase('pt-BR')}</span>
          </div>
        ) : (
          <div className={`mosaic mosaic-${photos.length}`}>
            {photos.map((photo) => (
              <img key={photo.id} src={photoUrl(photo.filename)} alt="" />
            ))}
          </div>
        )}
      </div>
      <div className="card-body">
        <h2>{category.name}</h2>
        <p className="card-meta">{label}</p>
      </div>
    </Link>
  );
}
