import type {
  OptimizationOptions,
  PlacedPart,
  Rect2D,
  StockSheet,
} from '@/src/types/cutlist';
import { EPS } from './validator';

export interface PlacementCandidate {
  freeRectIndex: number;
  width: number;
  height: number;
  rotated: boolean;
  shortSideFit: number;
  longSideFit: number;
  areaFit: number;
  freeRectX: number;
  freeRectY: number;
  /** Luas sub-persegi sisa terbesar setelah splitFreeRect (untuk MAXIMIZE_SINGLE_REMNANT). */
  mainRemnantArea: number;
}

export function createInitialFreeRect(
  stock: StockSheet,
  usableWidth: number,
  usableHeight: number
): Rect2D {
  return {
    x: stock.edgeTrim,
    y: stock.edgeTrim,
    width: usableWidth,
    height: usableHeight,
  };
}

function isCandidateBetter(
  candidate: PlacementCandidate,
  best: PlacementCandidate | null,
  heuristic: OptimizationOptions['heuristic'],
  splitRule: OptimizationOptions['splitRule']
): boolean {
  if (!best) return true;

  if (splitRule === 'MAXIMIZE_SINGLE_REMNANT') {
    // Left-most column first, then top-most, then the largest main remnant.
    if (Math.abs(candidate.freeRectX - best.freeRectX) > EPS) {
      return candidate.freeRectX < best.freeRectX;
    }
    if (Math.abs(candidate.freeRectY - best.freeRectY) > EPS) {
      return candidate.freeRectY < best.freeRectY;
    }
    if (Math.abs(candidate.mainRemnantArea - best.mainRemnantArea) > EPS) {
      return candidate.mainRemnantArea > best.mainRemnantArea;
    }
    if (candidate.rotated !== best.rotated) {
      return !candidate.rotated;
    }
    if (Math.abs(candidate.shortSideFit - best.shortSideFit) > EPS) {
      return candidate.shortSideFit < best.shortSideFit;
    }
    if (Math.abs(candidate.longSideFit - best.longSideFit) > EPS) {
      return candidate.longSideFit < best.longSideFit;
    }
    return candidate.areaFit < best.areaFit;
  }

  if (heuristic === 'BEST_SHORT_SIDE_FIT') {
    if (Math.abs(candidate.shortSideFit - best.shortSideFit) > EPS) {
      return candidate.shortSideFit < best.shortSideFit;
    }
    if (Math.abs(candidate.longSideFit - best.longSideFit) > EPS) {
      return candidate.longSideFit < best.longSideFit;
    }
  } else {
    // BEST_AREA_FIT
    if (Math.abs(candidate.areaFit - best.areaFit) > EPS) {
      return candidate.areaFit < best.areaFit;
    }
    if (Math.abs(candidate.shortSideFit - best.shortSideFit) > EPS) {
      return candidate.shortSideFit < best.shortSideFit;
    }
  }

  // Tie-breaker #3: non-rotated preferred over rotated
  if (candidate.rotated !== best.rotated) {
    return !candidate.rotated;
  }

  // Tie-breaker #4: top-most (y min)
  if (Math.abs(candidate.freeRectY - best.freeRectY) > EPS) {
    return candidate.freeRectY < best.freeRectY;
  }

  // Tie-breaker #5: left-most (x min)
  return candidate.freeRectX < best.freeRectX;
}

export function findBestPlacementInFreeRects(
  freeRects: readonly Rect2D[],
  originalWidth: number,
  originalHeight: number,
  allowRotation: boolean,
  heuristic: OptimizationOptions['heuristic'],
  splitRule: OptimizationOptions['splitRule'],
  kerf: number
): PlacementCandidate | null {
  let best: PlacementCandidate | null = null;
  const isSquare = Math.abs(originalWidth - originalHeight) <= EPS;

  const getMainRemnantArea = (
    rect: Rect2D,
    placedWidth: number,
    placedHeight: number
  ): number => {
    if (splitRule !== 'MAXIMIZE_SINGLE_REMNANT') return 0;
    const splits = splitFreeRect(
      rect,
      placedWidth,
      placedHeight,
      kerf,
      splitRule
    );
    let maxArea = 0;
    for (const s of splits) {
      const area = s.width * s.height;
      if (area > maxArea) maxArea = area;
    }
    return maxArea;
  };

  for (let i = 0; i < freeRects.length; i++) {
    const rect = freeRects[i];
    const fw = rect.width;
    const fh = rect.height;

    // Orientation 1: Normal (always tested)
    if (originalWidth <= fw + EPS && originalHeight <= fh + EPS) {
      const leftoverX = Math.max(0, fw - originalWidth);
      const leftoverY = Math.max(0, fh - originalHeight);
      const candidate: PlacementCandidate = {
        freeRectIndex: i,
        width: originalWidth,
        height: originalHeight,
        rotated: false,
        shortSideFit: Math.min(leftoverX, leftoverY),
        longSideFit: Math.max(leftoverX, leftoverY),
        areaFit: Math.max(0, fw * fh - originalWidth * originalHeight),
        freeRectX: rect.x,
        freeRectY: rect.y,
        mainRemnantArea: getMainRemnantArea(
          rect,
          originalWidth,
          originalHeight
        ),
      };
      if (isCandidateBetter(candidate, best, heuristic, splitRule)) {
        best = candidate;
      }
    }

    // Orientation 2: Rotated 90° (only if allowed and non-square)
    if (allowRotation && !isSquare) {
      const rw = originalHeight;
      const rh = originalWidth;
      if (rw <= fw + EPS && rh <= fh + EPS) {
        const leftoverX = Math.max(0, fw - rw);
        const leftoverY = Math.max(0, fh - rh);
        const candidate: PlacementCandidate = {
          freeRectIndex: i,
          width: rw,
          height: rh,
          rotated: true,
          shortSideFit: Math.min(leftoverX, leftoverY),
          longSideFit: Math.max(leftoverX, leftoverY),
          areaFit: Math.max(0, fw * fh - rw * rh),
          freeRectX: rect.x,
          freeRectY: rect.y,
          mainRemnantArea: getMainRemnantArea(rect, rw, rh),
        };
        if (isCandidateBetter(candidate, best, heuristic, splitRule)) {
          best = candidate;
        }
      }
    }
  }

  return best;
}

export function splitFreeRect(
  freeRect: Rect2D,
  placedWidth: number,
  placedHeight: number,
  kerf: number,
  splitRule: OptimizationOptions['splitRule']
): Rect2D[] {
  const { x: fx, y: fy, width: fw, height: fh } = freeRect;
  const rawRight = fw - placedWidth;
  const rawBottom = fh - placedHeight;

  const rightUsable = rawRight > kerf + EPS;
  const bottomUsable = rawBottom > kerf + EPS;

  // Shortcut: neither side can accommodate another piece after kerf
  if (!rightUsable && !bottomUsable) {
    return [];
  }

  let useHorizontalSplit: boolean;

  if (!rightUsable && bottomUsable) {
    // Preserve full-width bottom rectangle
    useHorizontalSplit = true;
  } else if (!bottomUsable && rightUsable) {
    // Preserve full-height right rectangle
    useHorizontalSplit = false;
  } else {
    // Both sides usable; evaluate splitRule
    if (splitRule === 'SHORTER_LEFTOVER_AXIS') {
      useHorizontalSplit = rawRight <= rawBottom + EPS;
    } else if (splitRule === 'LONGER_LEFTOVER_AXIS') {
      useHorizontalSplit = rawRight >= rawBottom - EPS;
    } else {
      // MAXIMIZE_SINGLE_REMNANT: pick the split whose largest
      // resulting sub-rectangle has the greatest area.
      const bottomHeight = fh - placedHeight - kerf;
      const rightWidth = fw - placedWidth - kerf;

      const horizontalBottomArea =
        fw > EPS && bottomHeight > EPS ? fw * bottomHeight : 0;
      const horizontalRightArea =
        rightWidth > EPS && placedHeight > EPS
          ? rightWidth * placedHeight
          : 0;
      const verticalRightArea =
        rightWidth > EPS && fh > EPS ? rightWidth * fh : 0;
      const verticalBottomArea =
        placedWidth > EPS && bottomHeight > EPS
          ? placedWidth * bottomHeight
          : 0;

      useHorizontalSplit =
        Math.max(horizontalBottomArea, horizontalRightArea) >=
        Math.max(verticalRightArea, verticalBottomArea) - EPS;
    }
  }

  const result: Rect2D[] = [];

  if (useHorizontalSplit) {
    // Opsi A: Horizontal cut edge-to-edge first
    const bottomHeight = fh - placedHeight - kerf;
    if (fw > EPS && bottomHeight > EPS) {
      result.push({
        x: fx,
        y: fy + placedHeight + kerf,
        width: fw,
        height: bottomHeight,
      });
    }

    const rightWidth = fw - placedWidth - kerf;
    if (rightWidth > EPS && placedHeight > EPS) {
      result.push({
        x: fx + placedWidth + kerf,
        y: fy,
        width: rightWidth,
        height: placedHeight,
      });
    }
  } else {
    // Opsi B: Vertical cut edge-to-edge first
    const rightWidth = fw - placedWidth - kerf;
    if (rightWidth > EPS && fh > EPS) {
      result.push({
        x: fx + placedWidth + kerf,
        y: fy,
        width: rightWidth,
        height: fh,
      });
    }

    const bottomHeight = fh - placedHeight - kerf;
    if (placedWidth > EPS && bottomHeight > EPS) {
      result.push({
        x: fx,
        y: fy + placedHeight + kerf,
        width: placedWidth,
        height: bottomHeight,
      });
    }
  }

  return result;
}

/**
 * Verifies anti-overlap and sheet boundary invariants for a sheet's placed parts.
 */
export function verifySheetInvariants(
  placedParts: readonly PlacedPart[],
  stock: StockSheet
): { valid: boolean; violations: string[] } {
  const violations: string[] = [];
  const minX = stock.edgeTrim - EPS;
  const minY = stock.edgeTrim - EPS;
  const maxX = stock.width - stock.edgeTrim + EPS;
  const maxY = stock.height - stock.edgeTrim + EPS;

  for (let i = 0; i < placedParts.length; i++) {
    const a = placedParts[i];
    if (a.x < minX || a.y < minY || a.x + a.width > maxX || a.y + a.height > maxY) {
      violations.push(
        `Part ${a.instanceId} exceeds usable bounds (${a.x}, ${a.y}, ${a.width}x${a.height}).`
      );
    }

    for (let j = i + 1; j < placedParts.length; j++) {
      const b = placedParts[j];
      const gapX = Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width));
      const gapY = Math.max(b.y - (a.y + a.height), a.y - (b.y + b.height));

      // Two parts are separated if at least one axis has gap >= kerf - EPS
      const separatedX = gapX >= stock.kerf - EPS;
      const separatedY = gapY >= stock.kerf - EPS;

      if (!separatedX && !separatedY) {
        violations.push(
          `Parts ${a.instanceId} and ${b.instanceId} overlap or violate kerf=${stock.kerf}.`
        );
      }
    }
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}
