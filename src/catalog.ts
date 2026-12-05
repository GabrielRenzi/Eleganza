import type { Catalog, Photo, Piece } from './types';

export function wantsProductDetails(catalog: Catalog | null | undefined): boolean {
  return catalog?.settings?.productDetails === true;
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
