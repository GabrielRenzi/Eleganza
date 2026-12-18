import { photoUrl } from './api';
import type { Photo } from './types';

export type ShareItem = {
  photo: Photo;
  lines: string[];
};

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

async function loadPhotoFile(photo: Photo, name: string): Promise<File> {
  const response = await fetch(photoUrl(photo.filename));
  if (!response.ok) throw new Error('Não foi possível preparar as fotos.');
  const blob = await response.blob();
  const type = blob.type.startsWith('image/') ? blob.type : 'image/jpeg';
  return new File([blob], name, { type });
}

function wrapLines(ctx: CanvasRenderingContext2D, lines: string[], maxWidth: number): string[] {
  const wrapped: string[] = [];
  for (const line of lines) {
    const words = line.split(/\s+/).filter(Boolean);
    let current = '';
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (current && ctx.measureText(next).width > maxWidth) {
        wrapped.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) wrapped.push(current);
  }
  return wrapped.slice(0, 8);
}

function drawMonogram(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  font: string,
) {
  const line = Math.max(1.5, width * 0.045);
  ctx.save();
  ctx.strokeStyle = '#b8956a';
  ctx.lineWidth = line;
  ctx.beginPath();
  ctx.ellipse(x + width / 2, y + height / 2, width / 2 - line, height / 2 - line, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#8c7349';
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('E', x + width / 2, y + height / 2 + height * 0.04);
  ctx.restore();
}

async function stampFile(file: File, lines: string[]): Promise<File> {
  if (lines.length === 0 || typeof document === 'undefined') return file;
  const bitmap = await createImageBitmap(file);
  try {
    const width = bitmap.width;
    const fontSize = Math.min(84, Math.max(32, Math.round(width * 0.046)));
    const font = `500 ${fontSize}px Outfit, sans-serif`;
    const markFontSize = Math.round(fontSize * 1.15);
    const markFont = `500 ${markFontSize}px "Cormorant Garamond", Georgia, serif`;
    await Promise.all([document.fonts.load(font), document.fonts.load(markFont)]);
    const measure = document.createElement('canvas').getContext('2d');
    if (!measure) return file;
    measure.font = font;
    const padX = Math.round(fontSize * 0.85);
    const padY = Math.round(fontSize * 0.72);
    const lineHeight = Math.round(fontSize * 1.32);
    const markH = Math.round(fontSize * 2.55);
    const markW = Math.round(markH * (52 / 66));
    const gap = Math.round(fontSize * 0.7);
    const rows = wrapLines(measure, lines, Math.max(40, width - padX * 2 - markW - gap));
    if (rows.length === 0) return file;
    const footer = Math.max(padY * 2 + lineHeight * rows.length, markH + padY * 2);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = bitmap.height + footer;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0);
    ctx.fillStyle = '#f3ece1';
    ctx.fillRect(0, bitmap.height, width, footer);
    ctx.fillStyle = '#b8956a';
    ctx.fillRect(0, bitmap.height, width, Math.max(2, Math.round(fontSize * 0.06)));
    ctx.fillStyle = '#8c7349';
    ctx.font = font;
    ctx.textBaseline = 'top';
    const textTop = bitmap.height + (footer - lineHeight * rows.length) / 2;
    rows.forEach((row, index) => {
      ctx.fillText(row, padX, textTop + index * lineHeight);
    });
    drawMonogram(ctx, width - padX - markW, bitmap.height + (footer - markH) / 2, markW, markH, markFont);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (!blob) return file;
    const name = file.name.replace(/\.(png|webp|jpe?g)$/i, '.jpg');
    return new File([blob], name, { type: 'image/jpeg' });
  } finally {
    bitmap.close();
  }
}

async function loadShareFiles(items: ShareItem[]): Promise<File[]> {
  if (items.length > MAX_PHOTOS) {
    throw new Error('Dá para usar até 30 fotos por vez.');
  }
  const used = new Set<string>();
  const files: File[] = [];
  for (const item of items) {
    const file = await loadPhotoFile(item.photo, uniqueName(fileName(item.photo), used));
    files.push(await stampFile(file, item.lines));
  }
  return files;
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

export async function downloadPhotos(items: ShareItem[]): Promise<boolean> {
  if (items.length === 0) return false;
  const files = await loadShareFiles(items);
  for (const file of files) saveFile(file);
  return false;
}

export async function sharePhotos(items: ShareItem[]): Promise<'shared' | 'cancelled' | 'copied'> {
  if (items.length === 0) return 'cancelled';
  if (typeof navigator.share !== 'function') {
    throw new Error(
      'Este navegador não abre o compartilhamento com fotos. Use o Chrome ou o Edge, escolha o WhatsApp e depois o contato.',
    );
  }

  const files = await loadShareFiles(items);
  try {
    await navigator.share({ files, title: '\u2060' });
    return 'shared';
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    throw new Error('Não foi possível abrir o compartilhamento. Tente de novo.');
  }
}
