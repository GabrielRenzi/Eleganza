const PRICE_CAP = 99_999_999.99;

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function parsePrice(input: string): { ok: true; value: number | null } | { ok: false } {
  let raw = input.trim().replace(/\s/g, '').replace(/^R\$/i, '');
  if (!raw) return { ok: true, value: null };

  const hasComma = raw.includes(',');
  const hasDot = raw.includes('.');
  if (hasComma && hasDot) {
    if (raw.lastIndexOf(',') > raw.lastIndexOf('.')) {
      raw = raw.replace(/\./g, '').replace(',', '.');
    } else {
      raw = raw.replace(/,/g, '');
    }
  } else if (hasComma) {
    raw = raw.replace(',', '.');
  } else if (hasDot) {
    const parts = raw.split('.');
    const last = parts[parts.length - 1] ?? '';
    if (parts.length > 1 && last.length === 3 && parts.slice(1).every((part) => part.length === 3)) {
      raw = parts.join('');
    }
  }

  if (!/^\d+(\.\d{1,2})?$/.test(raw)) return { ok: false };
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > PRICE_CAP) return { ok: false };
  return { ok: true, value: round2(value) };
}

export function formatPrice(price: number | null): string {
  if (price == null) return 'Sem preço';
  return price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatPriceInput(price: number | null): string {
  if (price == null) return '';
  return price.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function nameFromFile(file: File): string {
  const base = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().replace(/\s+/g, ' ');
  return base.slice(0, 80) || 'Foto';
}

export function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function deleteCategoryMessage(name: string, pieces: number, photos: number): string {
  if (pieces === 0) {
    return `Excluir a categoria “${name}”? Essa ação não pode ser desfeita.`;
  }
  const photosLabel = photos > 0 ? ` e ${countLabel(photos, 'foto', 'fotos')}` : '';
  return `Excluir a categoria “${name}”? Isso também apaga ${countLabel(pieces, 'peça', 'peças')}${photosLabel}. Essa ação não pode ser desfeita.`;
}

export function deletePieceMessage(name: string, photos: number): string {
  if (photos === 0) {
    return `Excluir “${name}”? Essa ação não pode ser desfeita.`;
  }
  return `Excluir “${name}”? Isso também apaga ${countLabel(photos, 'foto', 'fotos')}. Essa ação não pode ser desfeita.`;
}
