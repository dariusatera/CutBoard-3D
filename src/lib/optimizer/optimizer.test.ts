import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  CutPart,
  OptimizationOptions,
  StockSheet,
} from '@/src/types/cutlist';
import {
  DEFAULT_OPTIMIZATION_OPTIONS,
  runCutlistOptimization,
  validateStockSheet,
  verifySheetInvariants,
} from './index';
import { splitFreeRect } from './geometry';

const baseStock: StockSheet = {
  id: 'stock-1',
  name: 'Plywood 18mm',
  width: 1220,
  height: 2440,
  kerf: 3,
  edgeTrim: 10,
  pricePerSheet: 285000,
};

test('validateStockSheet rejects invalid dimensions and excessive edgeTrim', () => {
  assert.equal(validateStockSheet(baseStock).valid, true);
  assert.equal(
    validateStockSheet({ ...baseStock, width: 0 }).valid,
    false
  );
  assert.equal(
    validateStockSheet({ ...baseStock, kerf: -1 }).valid,
    false
  );
  assert.equal(
    validateStockSheet({ ...baseStock, edgeTrim: 610 }).valid,
    false
  );
  assert.equal(
    validateStockSheet({ ...baseStock, pricePerSheet: -100 }).valid,
    false
  );
  assert.throws(() =>
    runCutlistOptimization({ ...baseStock, edgeTrim: 700 }, [])
  );
});

test('splitFreeRect preserves larger continuous area under SHORTER_LEFTOVER_AXIS', () => {
  // SPEC 3.5.3 example: fw=100, fh=100, pw=90, ph=40, kerf=0
  const splits = splitFreeRect(
    { x: 0, y: 0, width: 100, height: 100 },
    90,
    40,
    0,
    'SHORTER_LEFTOVER_AXIS'
  );
  assert.equal(splits.length, 2);
  // Horizontal split produces 100x60 bottom and 10x40 right
  assert.deepEqual(splits[0], { x: 0, y: 40, width: 100, height: 60 });
  assert.deepEqual(splits[1], { x: 90, y: 0, width: 10, height: 40 });
});

test('splitFreeRect respects kerf and discards slivers <= kerf', () => {
  const splits = splitFreeRect(
    { x: 10, y: 10, width: 100, height: 100 },
    98,
    40,
    3,
    'SHORTER_LEFTOVER_AXIS'
  );
  // rawRight = 2 <= kerf(3), so right sliver is discarded and horizontal split preserves full-width bottom
  assert.equal(splits.length, 1);
  assert.deepEqual(splits[0], { x: 10, y: 53, width: 100, height: 57 });
});

test('kerf and edgeTrim invariants hold across multi-sheet packing with decimals', () => {
  const decimalStock: StockSheet = {
    id: 'decimal-stock',
    name: 'MDF 15mm',
    width: 1220,
    height: 2440,
    kerf: 3.2,
    edgeTrim: 7.5,
    pricePerSheet: 210000,
  };

  const parts: CutPart[] = [
    {
      id: 'p-side',
      label: 'Panel Samping',
      width: 400.5,
      height: 1800,
      quantity: 4,
      allowRotation: false,
    },
    {
      id: 'p-shelf',
      label: 'Ambalan',
      width: 396.5,
      height: 760,
      quantity: 8,
      allowRotation: true,
    },
    {
      id: 'p-brace',
      label: 'Penyangga',
      width: 100,
      height: 760,
      quantity: 4,
      allowRotation: true,
    },
  ];

  const result = runCutlistOptimization(decimalStock, parts);
  assert.equal(result.unplacedParts.length, 0);
  assert.equal(result.totalPartsRequested, 16);
  assert.equal(result.totalPartsPlaced, 16);
  assert.ok(result.totalSheetsUsed >= 2);
  assert.equal(
    result.estimatedTotalCost,
    result.totalSheetsUsed * (decimalStock.pricePerSheet ?? 0)
  );

  for (const sheet of result.sheets) {
    const check = verifySheetInvariants(sheet.placedParts, decimalStock);
    assert.equal(check.valid, true, check.violations.join('; '));
    assert.ok(
      Math.abs(sheet.usedArea + sheet.wasteArea - 1220 * 2440) < 1e-4
    );
  }
});

test('rotation lock prevents rotating directional grain parts and allows non-locked rotation', () => {
  // Usable area = 1200 x 2420
  const lockedExceeding: CutPart = {
    id: 'locked-wide',
    label: 'Serat Terkunci',
    width: 1500,
    height: 500,
    quantity: 1,
    allowRotation: false,
  };
  const unlockedFitsRotated: CutPart = {
    id: 'unlocked-wide',
    label: 'Boleh Putar',
    width: 1500,
    height: 500,
    quantity: 1,
    allowRotation: true,
  };

  const result = runCutlistOptimization(baseStock, [
    lockedExceeding,
    unlockedFitsRotated,
  ]);
  assert.equal(result.unplacedParts.length, 1);
  assert.equal(result.unplacedParts[0].partId, 'locked-wide');
  assert.equal(
    result.unplacedParts[0].reason,
    'EXCEEDS_USABLE_SHEET_DIMENSIONS'
  );

  assert.equal(result.totalPartsPlaced, 1);
  const placed = result.sheets[0].placedParts[0];
  assert.equal(placed.partId, 'unlocked-wide');
  assert.equal(placed.rotated, true);
  assert.equal(placed.width, 500);
  assert.equal(placed.height, 1500);
});

test('squares are never marked rotated even when allowRotation is true', () => {
  const squarePart: CutPart = {
    id: 'sq',
    label: 'Persegi',
    width: 400,
    height: 400,
    quantity: 2,
    allowRotation: true,
  };
  const result = runCutlistOptimization(baseStock, [squarePart]);
  assert.equal(result.totalPartsPlaced, 2);
  for (const p of result.sheets[0].placedParts) {
    assert.equal(p.rotated, false);
  }
});

test('first-fit across open sheets places smaller parts into earlier sheet gaps', () => {
  const parts: CutPart[] = [
    {
      id: 'big',
      label: 'Pintu Besar',
      width: 800,
      height: 2000,
      quantity: 2,
      allowRotation: false,
    },
    {
      id: 'small',
      label: 'Laci Kecil',
      width: 300,
      height: 400,
      quantity: 2,
      allowRotation: true,
    },
  ];
  const result = runCutlistOptimization(baseStock, parts);
  // Two big parts require 2 sheets, and both small parts should fit into sheet #0's leftover space
  assert.equal(result.totalSheetsUsed, 2);
  const smallInSheet0 = result.sheets[0].placedParts.filter(
    (p) => p.partId === 'small'
  );
  assert.equal(smallInSheet0.length, 2);
});

test('invalid part dimensions are reported in unplacedParts without crashing', () => {
  const parts: CutPart[] = [
    {
      id: 'bad-zero',
      label: 'Lebar Nol',
      width: 0,
      height: 200,
      quantity: 2,
      allowRotation: true,
    },
    {
      id: 'ok',
      label: 'Valid',
      width: 300,
      height: 300,
      quantity: 1,
      allowRotation: true,
    },
  ];

  const result = runCutlistOptimization(baseStock, parts);
  assert.equal(result.totalPartsPlaced, 1);
  assert.equal(result.unplacedParts.length, 1);
  assert.equal(result.unplacedParts[0].reason, 'INVALID_DIMENSIONS');
});

test('iterative packing handles 400 parts deterministically without stack overflow', () => {
  const options: OptimizationOptions = {
    ...DEFAULT_OPTIMIZATION_OPTIONS,
    heuristic: 'BEST_AREA_FIT',
    splitRule: 'LONGER_LEFTOVER_AXIS',
  };
  const parts: CutPart[] = [
    {
      id: 'bulk-a',
      label: 'Komponen A',
      width: 180,
      height: 240,
      quantity: 200,
      allowRotation: true,
    },
    {
      id: 'bulk-b',
      label: 'Komponen B',
      width: 120,
      height: 150,
      quantity: 200,
      allowRotation: true,
    },
  ];

  const run1 = runCutlistOptimization(baseStock, parts, options);
  const run2 = runCutlistOptimization(baseStock, parts, options);
  assert.equal(run1.totalPartsPlaced, 400);
  assert.equal(run1.totalSheetsUsed, run2.totalSheetsUsed);
  assert.deepEqual(
    run1.sheets.map((s) => s.placedParts.map((p) => [p.x, p.y, p.width, p.height])),
    run2.sheets.map((s) => s.placedParts.map((p) => [p.x, p.y, p.width, p.height]))
  );
});
