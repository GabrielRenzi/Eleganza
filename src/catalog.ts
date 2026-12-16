import type { Catalog, Photo, Piece, Settings } from './types';

export const photoOnlySettings: Settings = {
  askName: false,
  askPrice: false,
  askNotes: false,
};

export function readSettings(catalog: Catalog | null | undefined): Settings {
  const raw = catalog?.settings as (Settings & { productDetails?: boolean }) | undefined;
  if (!raw) return photoOnlySettings;
  if (typeof raw.askName === 'boolean' || typeof raw.askPrice === 'boolean' || typeof raw.askNotes === 'boolean') {
    return {
      askName: raw.askName === true,
      askPrice: raw.askPrice === true,
      askNotes: raw.askNotes === true,
    };
  }
  const all = raw.productDetails === true;
  return { askName: all, askPrice: all, askNotes: all };
}

export function wantsAnyDetail(fields: Settings): boolean {
  return fields.askName || fields.askPrice || fields.askNotes;
}

export function sortedCategories(catalog: Catalog) {
  return [...catalog.categories].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function piecesOf(catalog: Catalog, categoryId: string): Piece[] {
  return catalog.pieces
    .filter((piece) => piece.categoryId === categoryId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
}

export function coverPhotos(pieces: Piece[], limit = 4): Photo[] {
  const photos: Photo[] = [];
  for (const piece of pieces) {
    for (const photo of piece.photos) {
      photos.push(photo);
      if (photos.length >= limit) return photos;
    }
  }
  return photos;
}
