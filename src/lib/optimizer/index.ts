import type {
  CutPart,
  OptimizationOptions,
  OptimizationResult,
  StockSheet,
} from '@/src/types/cutlist';
import { packPartsGuillotine } from './guillotine';
import { classifyParts, validateStockSheet } from './validator';

export {
  validateStockSheet,
  type StockValidationResult,
} from './validator';
export { verifySheetInvariants } from './geometry';

export const DEFAULT_OPTIMIZATION_OPTIONS: OptimizationOptions = {
  heuristic: 'BEST_SHORT_SIDE_FIT',
  splitRule: 'MAXIMIZE_SINGLE_REMNANT',
  minRemnantSizeMm: 100,
};

export function runCutlistOptimization(
  stock: StockSheet,
  parts: CutPart[],
  options: OptimizationOptions = DEFAULT_OPTIMIZATION_OPTIONS
): OptimizationResult {
  const startTime =
    typeof performance !== 'undefined' ? performance.now() : Date.now();

  const stockValidation = validateStockSheet(stock);
  if (!stockValidation.valid) {
    throw new Error(
      `Konfigurasi papan tidak valid: ${stockValidation.errors.join(' ')}`
    );
  }

  const { validParts, unplacedParts, totalPartsRequested } = classifyParts(
    parts,
    stockValidation.usableWidth,
    stockValidation.usableHeight
  );

  const { sheets, unplacedFromPacking } = packPartsGuillotine(
    stock,
    validParts,
    stockValidation.usableWidth,
    stockValidation.usableHeight,
    options
  );

  const allUnplacedParts = [...unplacedParts, ...unplacedFromPacking];
  const totalSheetsUsed = sheets.length;
  const totalPartsPlaced = sheets.reduce(
    (sum, sheet) => sum + sheet.placedParts.length,
    0
  );
  const totalStockArea = totalSheetsUsed * (stock.width * stock.height);
  const totalUsedArea = sheets.reduce((sum, sheet) => sum + sheet.usedArea, 0);
  const totalWasteArea = Math.max(0, totalStockArea - totalUsedArea);

  const overallEfficiencyPercent =
    totalStockArea > 0 ? (totalUsedArea / totalStockArea) * 100 : 0;
  const overallWastePercent =
    totalStockArea > 0 ? 100 - overallEfficiencyPercent : 0;

  const estimatedTotalCost =
    stock.pricePerSheet !== undefined
      ? totalSheetsUsed * stock.pricePerSheet
      : undefined;

  const endTime =
    typeof performance !== 'undefined' ? performance.now() : Date.now();
  const computationTimeMs = Math.max(0, endTime - startTime);

  return {
    sheets,
    unplacedParts: allUnplacedParts,
    totalSheetsUsed,
    totalPartsRequested,
    totalPartsPlaced,
    totalStockArea,
    totalUsedArea,
    totalWasteArea,
    overallEfficiencyPercent,
    overallWastePercent,
    estimatedTotalCost,
    computationTimeMs,
  };
}
