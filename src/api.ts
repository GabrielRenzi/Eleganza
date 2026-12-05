import type { Catalog, Category, Piece, Settings } from './types';

export async function getNetwork(): Promise<string[]> {
  const data = await request<{ urls?: string[] }>('/api/network');
  return Array.isArray(data?.urls) ? data.urls.filter((url) => typeof url === 'string') : [];
}

export function photoUrl(filename: string): string {
  return `/photos/${encodeURIComponent(filename)}`;
}

export function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : 'Não foi possível concluir a ação.';
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, init);
  } catch {
    throw new Error('Não foi possível falar com o aplicativo. Deixe-o aberto e tente de novo.');
  }

  const text = await response.text();
  let data: { error?: string } | null = null;
  if (text) {
    try {
      data = JSON.parse(text) as { error?: string };
    } catch {
      throw new Error('Resposta inesperada do aplicativo.');
    }
  }

  if (!response.ok) {
    throw new Error(data?.error || 'Não foi possível concluir a ação.');
  }

  return data as T;
}

function jsonInit(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

export function getCatalog() {
  return request<Catalog>('/api/catalog');
}

export function updateSettings(settings: Settings) {
  return request<Settings>('/api/settings', jsonInit('PATCH', settings));
}

export function createCategory(name: string) {
  return request<Category>('/api/categories', jsonInit('POST', { name }));
}

export function updateCategory(id: string, name: string) {
  return request<Category>(`/api/categories/${encodeURIComponent(id)}`, jsonInit('PATCH', { name }));
}

export function deleteCategory(id: string) {
  return request<null>(`/api/categories/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function createPiece(input: {
  categoryId: string;
  name: string;
  price: string;
  notes: string;
  photos: File[];
}) {
  const body = new FormData();
  body.append('categoryId', input.categoryId);
  body.append('name', input.name);
  body.append('price', input.price);
  body.append('notes', input.notes);
  for (const photo of input.photos) body.append('photos', photo);
  return request<Piece>('/api/pieces', { method: 'POST', body });
}

export function updatePiece(id: string, input: { name: string; price: string; notes: string }) {
  return request<Piece>(`/api/pieces/${encodeURIComponent(id)}`, jsonInit('PATCH', input));
}

export function addPiecePhotos(id: string, photos: File[]) {
  const body = new FormData();
  for (const photo of photos) body.append('photos', photo);
  return request<Piece>(`/api/pieces/${encodeURIComponent(id)}/photos`, { method: 'POST', body });
}

export function deletePiece(id: string) {
  return request<null>(`/api/pieces/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function deletePiecePhoto(pieceId: string, photoId: string) {
  return request<null>(
    `/api/pieces/${encodeURIComponent(pieceId)}/photos/${encodeURIComponent(photoId)}`,
    { method: 'DELETE' },
  );
}
