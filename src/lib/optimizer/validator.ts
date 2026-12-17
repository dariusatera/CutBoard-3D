import type { CutPart, StockSheet, UnplacedPart } from '@/src/types/cutlist';

export const EPS = 1e-6;

export interface StockValidationResult {
  valid: boolean;
  errors: string[];
  usableWidth: number;
  usableHeight: number;
}

export interface PartClassificationResult {
  validParts: CutPart[];
  unplacedParts: UnplacedPart[];
  totalPartsRequested: number;
}

export function validateStockSheet(stock: StockSheet): StockValidationResult {
  const errors: string[] = [];

  if (!Number.isFinite(stock.width) || stock.width <= 0) {
    errors.push('Lebar papan (width) harus berupa angka lebih besar dari 0 mm.');
  }
  if (!Number.isFinite(stock.height) || stock.height <= 0) {
    errors.push('Panjang papan (height) harus berupa angka lebih besar dari 0 mm.');
  }
  if (!Number.isFinite(stock.kerf) || stock.kerf < 0) {
    errors.push('Ketebalan mata gergaji (kerf) harus bernilai >= 0 mm.');
  }
  if (!Number.isFinite(stock.edgeTrim) || stock.edgeTrim < 0) {
    errors.push('Batas trim tepi (edgeTrim) harus bernilai >= 0 mm.');
  }
  if (
    stock.pricePerSheet !== undefined &&
    (!Number.isFinite(stock.pricePerSheet) || stock.pricePerSheet < 0)
  ) {
    errors.push('Harga per lembar (pricePerSheet) harus bernilai >= 0.');
  }

  const usableWidth =
    Number.isFinite(stock.width) && Number.isFinite(stock.edgeTrim)
      ? stock.width - 2 * stock.edgeTrim
      : 0;
  const usableHeight =
    Number.isFinite(stock.height) && Number.isFinite(stock.edgeTrim)
      ? stock.height - 2 * stock.edgeTrim
      : 0;

  if (Number.isFinite(stock.width) && Number.isFinite(stock.edgeTrim) && usableWidth <= EPS) {
    errors.push(
      'Lebar area efektif (width - 2 × edgeTrim) harus lebih besar dari 0 mm.'
    );
  }
  if (Number.isFinite(stock.height) && Number.isFinite(stock.edgeTrim) && usableHeight <= EPS) {
    errors.push(
      'Panjang area efektif (height - 2 × edgeTrim) harus lebih besar dari 0 mm.'
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    usableWidth,
    usableHeight,
  };
}

export function classifyParts(
  parts: CutPart[],
  usableWidth: number,
  usableHeight: number
): PartClassificationResult {
  const validParts: CutPart[] = [];
  const unplacedParts: UnplacedPart[] = [];
  let totalPartsRequested = 0;

  for (const part of parts) {
    const safeQuantity = Number.isFinite(part.quantity)
      ? Math.max(0, Math.floor(part.quantity))
      : 0;
    totalPartsRequested += safeQuantity;

    const hasValidDimensions =
      Number.isFinite(part.width) &&
      Number.isFinite(part.height) &&
      part.width > EPS &&
      part.height > EPS &&
      Number.isInteger(part.quantity) &&
      part.quantity >= 1;

    if (!hasValidDimensions) {
      unplacedParts.push({
        partId: part.id,
        label: part.label || 'Tanpa Nama',
        width: part.width,
        height: part.height,
        quantity: safeQuantity,
        allowRotation: part.allowRotation,
        reason: 'INVALID_DIMENSIONS',
      });
      continue;
    }

    const fitsNormal =
      part.width <= usableWidth + EPS && part.height <= usableHeight + EPS;
    const fitsRotated =
      part.allowRotation &&
      part.height <= usableWidth + EPS &&
      part.width <= usableHeight + EPS;

    if (!fitsNormal && !fitsRotated) {
      unplacedParts.push({
        partId: part.id,
        label: part.label || 'Tanpa Nama',
        width: part.width,
        height: part.height,
        quantity: part.quantity,
        allowRotation: part.allowRotation,
        reason: 'EXCEEDS_USABLE_SHEET_DIMENSIONS',
      });
      continue;
    }

    validParts.push(part);
  }

  return {
    validParts,
    unplacedParts,
    totalPartsRequested,
  };
}
