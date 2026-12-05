import { photoUrl } from './api';
import type { Photo } from './types';

const MAX_PHOTOS = 30;

function fileName(photo: Photo): string {
  const extMatch = photo.filename.match(/\.(jpe?g|png|webp)$/i);
  const ext = extMatch ? extMatch[0].toLowerCase() : '.jpg';
  const cleaned = photo.originalName.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim();
  const named = /\.(jpe?g|png|webp)$/i.test(cleaned) ? cleaned : `${cleaned || 'foto'}${ext}`;
  return named.slice(0, 180);
}

function uniqueName(name: string, used: Set<string>): string {
  const key = name.toLocaleLowerCase('pt-BR');
  if (!used.has(key)) {
    used.add(key);
    return name;
  }
  const match = name.match(/^(.*?)(\.[^.]+)$/);
  const base = match?.[1] || name;
  const ext = match?.[2] || '';
  let index = 2;
  let next = `${base}-${index}${ext}`;
  while (used.has(next.toLocaleLowerCase('pt-BR'))) {
    index += 1;
    next = `${base}-${index}${ext}`;
  }
  used.add(next.toLocaleLowerCase('pt-BR'));
  return next;
}

async function loadPhotoFiles(photos: Photo[]): Promise<File[]> {
  if (photos.length > MAX_PHOTOS) {
    throw new Error('Dá para usar até 30 fotos por vez.');
  }
  const used = new Set<string>();
  const names = photos.map((photo) => uniqueName(fileName(photo), used));
  return Promise.all(
    photos.map(async (photo, index) => {
      const response = await fetch(photoUrl(photo.filename));
      if (!response.ok) throw new Error('Não foi possível preparar as fotos.');
      const blob = await response.blob();
      const type = blob.type.startsWith('image/') ? blob.type : 'image/jpeg';
      return new File([blob], names[index] ?? fileName(photo), { type });
    }),
  );
}

function saveFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function downloadPhotos(photos: Photo[]): Promise<void> {
  if (photos.length === 0) return;
  const files = await loadPhotoFiles(photos);
  for (const file of files) saveFile(file);
}

export async function sharePhotos(photos: Photo[]): Promise<'shared' | 'cancelled'> {
  if (photos.length === 0) return 'cancelled';
  if (typeof navigator.share !== 'function') {
    throw new Error(
      'Este navegador não abre o compartilhamento com fotos. Use o Chrome ou o Edge, escolha o WhatsApp e depois o contato.',
    );
  }

  const files = await loadPhotoFiles(photos);

  const withText = { files, title: 'Eleganza', text: 'Eleganza Semijoias' };
  const filesOnly = { files };
  const payload = navigator.canShare?.(withText) ? withText : filesOnly;
  if (typeof navigator.canShare === 'function' && !navigator.canShare(payload)) {
    throw new Error(
      'Este navegador não envia fotos pelo compartilhamento. Abra o catálogo no Chrome, no Edge ou no celular e escolha o WhatsApp.',
    );
  }

  try {
    await navigator.share(payload);
    return 'shared';
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    throw new Error('Não foi possível abrir o compartilhamento. Tente de novo.');
  }
}
