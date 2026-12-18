import type {
  CutPart,
  OptimizationOptions,
  PlacedPart,
  Rect2D,
  SheetLayout,
  StockSheet,
  UnplacedPart,
  WasteRect,
} from '@/src/types/cutlist';
import {
  createInitialFreeRect,
  findBestPlacementInFreeRects,
  splitFreeRect,
} from './geometry';
import { EPS } from './validator';

export const DEFAULT_PART_PALETTE: readonly string[] = [
  '#2563EB', // Blue 600
  '#0D9488', // Teal 600
  '#D97706', // Amber 600
  '#7C3AED', // Violet 600
  '#059669', // Emerald 600
  '#E11D48', // Rose 600
  '#0284C7', // Sky 600
  '#EA580C', // Orange 600
  '#4F46E5', // Indigo 600
  '#65A30D', // Lime 600
  '#9333EA', // Purple 600
  '#475569', // Slate 600
];

interface ExpandedPart {
  instanceId: string;
  partId: string;
  copyIndex: number;
  label: string;
  originalWidth: number;
  originalHeight: number;
  allowRotation: boolean;
  color: string;
  area: number;
  maxSide: number;
  minSide: number;
}

interface OpenSheetState {
  sheetIndex: number;
  freeRects: Rect2D[];
  placedParts: PlacedPart[];
}

export function expandAndSortParts(parts: readonly CutPart[]): ExpandedPart[] {
  const expanded: ExpandedPart[] = [];

  for (let partIndex = 0; partIndex < parts.length; partIndex++) {
    const part = parts[partIndex];
    const resolvedColor =
      part.color && part.color.trim().length > 0
        ? part.color
        : DEFAULT_PART_PALETTE[partIndex % DEFAULT_PART_PALETTE.length];

    const area = part.width * part.height;
    const maxSide = Math.max(part.width, part.height);
    const minSide = Math.min(part.width, part.height);

    for (let copyIndex = 1; copyIndex <= part.quantity; copyIndex++) {
      expanded.push({
        instanceId: `${part.id}#${copyIndex}`,
        partId: part.id,
        copyIndex,
        label: part.label,
        originalWidth: part.width,
        originalHeight: part.height,
        allowRotation: part.allowRotation,
        color: resolvedColor,
        area,
        maxSide,
        minSide,
      });
    }
  }

  // 5-tier deterministic sort: area DESC, maxSide DESC, minSide DESC, partId ASC, copyIndex ASC
  expanded.sort((a, b) => {
    if (Math.abs(b.area - a.area) > EPS) {
      return b.area - a.area;
    }
    if (Math.abs(b.maxSide - a.maxSide) > EPS) {
      return b.maxSide - a.maxSide;
    }
    if (Math.abs(b.minSide - a.minSide) > EPS) {
      return b.minSide - a.minSide;
    }
    const idCmp = a.partId.localeCompare(b.partId);
    if (idCmp !== 0) {
      return idCmp;
    }
    return a.copyIndex - b.copyIndex;
  });

  return expanded;
}

export function packPartsGuillotine(
  stock: StockSheet,
  validParts: readonly CutPart[],
  usableWidth: number,
  usableHeight: number,
  options: OptimizationOptions
): { sheets: SheetLayout[]; unplacedFromPacking: UnplacedPart[] } {
  const sortedExpanded = expandAndSortParts(validParts);
  const openSheets: OpenSheetState[] = [];
  const unplacedCounts = new Map<string, { part: ExpandedPart; count: number }>();

  for (const part of sortedExpanded) {
    let placed = false;

    // First-Fit across open sheets (index 0 -> openSheets.length - 1)
    for (let sheetIndex = 0; sheetIndex < openSheets.length; sheetIndex++) {
      const sheet = openSheets[sheetIndex];
      const candidate = findBestPlacementInFreeRects(
        sheet.freeRects,
        part.originalWidth,
        part.originalHeight,
        part.allowRotation,
        options.heuristic,
        options.splitRule,
        stock.kerf
      );

      if (candidate) {
        const targetRect = sheet.freeRects[candidate.freeRectIndex];
        sheet.placedParts.push({
          instanceId: part.instanceId,
          partId: part.partId,
          label: part.label,
          sheetIndex,
          x: targetRect.x,
          y: targetRect.y,
          width: candidate.width,
          height: candidate.height,
          rotated: candidate.rotated,
          originalWidth: part.originalWidth,
          originalHeight: part.originalHeight,
          color: part.color,
        });

        const splits = splitFreeRect(
          targetRect,
          candidate.width,
          candidate.height,
          stock.kerf,
          options.splitRule
        );
        sheet.freeRects.splice(candidate.freeRectIndex, 1, ...splits);
        placed = true;
        break;
      }
    }

    if (!placed) {
      const newSheetIndex = openSheets.length;
      const initialRect = createInitialFreeRect(stock, usableWidth, usableHeight);
      const newSheet: OpenSheetState = {
        sheetIndex: newSheetIndex,
        freeRects: [initialRect],
        placedParts: [],
      };

      const candidate = findBestPlacementInFreeRects(
        newSheet.freeRects,
        part.originalWidth,
        part.originalHeight,
        part.allowRotation,
        options.heuristic,
        options.splitRule,
        stock.kerf
      );

      if (candidate) {
        const targetRect = newSheet.freeRects[candidate.freeRectIndex];
        newSheet.placedParts.push({
          instanceId: part.instanceId,
          partId: part.partId,
          label: part.label,
          sheetIndex: newSheetIndex,
          x: targetRect.x,
          y: targetRect.y,
          width: candidate.width,
          height: candidate.height,
          rotated: candidate.rotated,
          originalWidth: part.originalWidth,
          originalHeight: part.originalHeight,
          color: part.color,
        });

        const splits = splitFreeRect(
          targetRect,
          candidate.width,
          candidate.height,
          stock.kerf,
          options.splitRule
        );
        newSheet.freeRects.splice(candidate.freeRectIndex, 1, ...splits);
        openSheets.push(newSheet);
      } else {
        const existing = unplacedCounts.get(part.partId);
        if (existing) {
          existing.count += 1;
        } else {
          unplacedCounts.set(part.partId, { part, count: 1 });
        }
      }
    }
  }

  const stockArea = stock.width * stock.height;
  const minRemnant = Math.max(0, options.minRemnantSizeMm);

  const sheets: SheetLayout[] = openSheets.map((sheet) => {
    const usedArea = sheet.placedParts.reduce(
      (sum, p) => sum + p.width * p.height,
      0
    );
    const wasteArea = Math.max(0, stockArea - usedArea);
    const efficiencyPercent = stockArea > 0 ? (usedArea / stockArea) * 100 : 0;

    const wasteRects: WasteRect[] = sheet.freeRects
      .filter((r) => r.width > EPS && r.height > EPS)
      .map((r, idx) => ({
        id: `waste-${sheet.sheetIndex}-${idx}`,
        x: r.x,
        y: r.y,
        width: r.width,
        height: r.height,
        area: r.width * r.height,
        isUsableRemnant:
          r.width >= minRemnant - EPS && r.height >= minRemnant - EPS,
      }));

    return {
      sheetIndex: sheet.sheetIndex,
      stock: { ...stock },
      usableWidth,
      usableHeight,
      placedParts: sheet.placedParts,
      wasteRects,
      usedArea,
      wasteArea,
      efficiencyPercent,
    };
  });

  const unplacedFromPacking: UnplacedPart[] = Array.from(
    unplacedCounts.values()
  ).map(({ part, count }) => ({
    partId: part.partId,
    label: part.label,
    width: part.originalWidth,
    height: part.originalHeight,
    quantity: count,
    allowRotation: part.allowRotation,
    reason: 'EXCEEDS_USABLE_SHEET_DIMENSIONS',
  }));

  return { sheets, unplacedFromPacking };
}
