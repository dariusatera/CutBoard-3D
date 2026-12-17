import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

// @types/node proyek masih v20; deklarasikan tipe minimal registerHooks (Node >= 22.15).
interface CabinetHookContext {
  parentURL?: string;
}
interface CabinetHookResult {
  url: string;
  shortCircuit?: boolean;
  format?: string;
}
declare module 'node:module' {
  export function registerHooks(hooks: {
    resolve?: (
      specifier: string,
      context: CabinetHookContext,
      nextResolve: (
        specifier: string,
        context?: CabinetHookContext
      ) => CabinetHookResult
    ) => CabinetHookResult;
  }): void;
}

import type { CabinetConfig, CabinetPartKey } from '@/src/types/cabinet';
import type { CutPart, StockSheet } from '@/src/types/cutlist';
import {
  CABINET_PART_META,
  DEFAULT_CABINET_CONFIG,
  cabinetCenterPoint,
  cabinetToBoxes,
  cabinetToComponents,
  cabinetToCutParts,
  componentsToCutParts,
  deriveCabinetDimensions,
  validateCabinetConfig,
} from './index.ts';
import { EPS } from './constants.ts';

// ---------------------------------------------------------------------------
// Resolver hook kecil agar modul optimizer (alias "@/..." + import tanpa ekstensi)
// bisa diuji langsung dengan node:test tanpa dependensi tambahan.
// ---------------------------------------------------------------------------
const projectRoot = process.cwd();
registerHooks({
  resolve(specifier, context, nextResolve) {
    let candidateBase: string | null = null;
    if (specifier.startsWith('@/')) {
      candidateBase = path.join(projectRoot, specifier.slice(2));
    } else if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      !path.extname(specifier)
    ) {
      const parentPath = context.parentURL
        ? fileURLToPath(context.parentURL)
        : projectRoot;
      candidateBase = path.resolve(path.dirname(parentPath), specifier);
    }
    if (candidateBase) {
      const candidates = [
        `${candidateBase}.ts`,
        path.join(candidateBase, 'index.ts'),
      ];
      for (const file of candidates) {
        if (fs.existsSync(file)) {
          return { url: pathToFileURL(file).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------
const base: CabinetConfig = { ...DEFAULT_CABINET_CONFIG };

function config(overrides: Partial<CabinetConfig> = {}): CabinetConfig {
  return { ...base, ...overrides };
}

function approx(actual: number, expected: number, message?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= 1e-6,
    message ?? `expected ${actual} ≈ ${expected}`
  );
}

function getPart(parts: readonly CutPart[], id: string): CutPart {
  const found = parts.find((p) => p.id === id);
  assert.ok(found, `part ${id} tidak ditemukan`);
  return found;
}

function findBox(
  boxes: ReturnType<typeof cabinetToBoxes>,
  key: string
): ReturnType<typeof cabinetToBoxes>[number] {
  const found = boxes.find((b) => b.key === key);
  assert.ok(found, `box ${key} tidak ditemukan`);
  return found;
}

// ---------------------------------------------------------------------------
// 1. Validasi config
// ---------------------------------------------------------------------------
test('config default valid', () => {
  const result = validateCabinetConfig(base);
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test('tolak dimensi luar nol/negatif dan bukan angka', () => {
  for (const overrides of [
    { width: 0 },
    { width: -1 },
    { height: 0 },
    { height: -100 },
    { depth: 0 },
    { depth: -5 },
    { width: Number.NaN },
    { height: Number.POSITIVE_INFINITY },
  ]) {
    const result = validateCabinetConfig(config(overrides));
    assert.equal(result.valid, false, JSON.stringify(overrides));
    assert.ok(result.errors.length > 0);
  }
  assert.throws(() => cabinetToCutParts(config({ width: 0 })), /tidak valid/);
});

test('tolak tebal papan <= 0', () => {
  assert.equal(validateCabinetConfig(config({ boardThickness: 0 })).valid, false);
  assert.equal(
    validateCabinetConfig(config({ boardThickness: -18 })).valid,
    false
  );
  assert.equal(
    validateCabinetConfig(config({ backPanelThickness: 0 })).valid,
    false
  );
  assert.equal(
    validateCabinetConfig(config({ backPanelThickness: Number.NaN })).valid,
    false
  );
});

test('tolak shelfCount di luar 0–5 atau bukan integer', () => {
  for (const shelfCount of [-1, 6, 2.5, Number.NaN]) {
    assert.equal(
      validateCabinetConfig(config({ shelfCount })).valid,
      false,
      `shelfCount=${shelfCount}`
    );
  }
  assert.equal(validateCabinetConfig(config({ shelfCount: 0 })).valid, true);
  assert.equal(validateCabinetConfig(config({ shelfCount: 5 })).valid, true);
});

test('tolak enum tidak dikenal dan nilai boolean tidak valid', () => {
  for (const bad of [
    { topBottomType: 'weird' },
    { doorType: 'triple' },
    { plinthMode: 'hidden' },
    { hasPlinth: 'yes' },
  ]) {
    const result = validateCabinetConfig(
      config(bad as unknown as Partial<CabinetConfig>)
    );
    assert.equal(result.valid, false, JSON.stringify(bad));
  }
});

test('tolak doorGap negatif atau terlalu besar', () => {
  assert.equal(validateCabinetConfig(config({ doorGap: -1 })).valid, false);
  // single: W - 2G <= 0
  assert.equal(
    validateCabinetConfig(
      config({ doorType: 'single', doorGap: 400 })
    ).valid,
    false
  );
  // double: W - 3G <= 0
  assert.equal(
    validateCabinetConfig(
      config({ doorType: 'double', doorGap: 300 })
    ).valid,
    false
  );
  // celah besar tidak masalah jika tidak ada pintu
  assert.equal(
    validateCabinetConfig(config({ doorType: 'none', doorGap: 500 })).valid,
    true
  );
});

test('validasi plinth: tinggi 0 saat aktif, >= tinggi kabinet, negatif', () => {
  assert.equal(
    validateCabinetConfig(config({ hasPlinth: true, plinthHeight: 0 })).valid,
    false
  );
  assert.equal(
    validateCabinetConfig(config({ hasPlinth: true, plinthHeight: 2000 })).valid,
    false
  );
  assert.equal(
    validateCabinetConfig(config({ hasPlinth: true, plinthHeight: 2500 })).valid,
    false
  );
  assert.equal(
    validateCabinetConfig(config({ hasPlinth: false, plinthHeight: 0 })).valid,
    true
  );
  assert.equal(
    validateCabinetConfig(config({ hasPlinth: false, plinthHeight: -5 })).valid,
    false
  );
});

test('tolak tinggi bodi terlalu rendah untuk tebal papan', () => {
  // H = 120, P = 100 -> Hc = 20 <= 2 * 18
  const result = validateCabinetConfig(
    config({ height: 120, plinthHeight: 100 })
  );
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('Tinggi bodi')));
});

test('tolak lebar terlalu kecil untuk 2 x tebal papan', () => {
  const result = validateCabinetConfig(config({ width: 36 }));
  assert.equal(result.valid, false);
  const result2 = validateCabinetConfig(config({ width: 30 }));
  assert.equal(result2.valid, false);
});

test('tolak kedalaman <= tebal papan atau tidak cukup untuk papan belakang', () => {
  assert.equal(validateCabinetConfig(config({ depth: 18 })).valid, false);
  assert.equal(
    validateCabinetConfig(config({ depth: 10, boardThickness: 18 })).valid,
    false
  );
});

test('tolak kedalaman rak tidak valid (D - Tb - 2 <= 0)', () => {
  // D=19 > T=18, D-Tb=2 > 0, tetapi shelfDepth = 19 - 17 - 2 = 0
  const cfg = config({
    depth: 19,
    boardThickness: 18,
    backPanelThickness: 17,
    hasPlinth: false,
  });
  const result = validateCabinetConfig(cfg);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('Kedalaman rak')));
  // tanpa rak, config yang sama valid
  assert.equal(
    validateCabinetConfig({ ...cfg, shelfCount: 0 }).valid,
    true
  );
});

test('tolak jumlah rak yang tidak muat di ruang dalam', () => {
  // Hc = 100, innerHeight = 64, 5 rak -> space = 64/6 < 18
  const result = validateCabinetConfig(
    config({ height: 200, plinthHeight: 100, shelfCount: 5 })
  );
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('Ruang dalam')));
});

test('tolak plinthRecess negatif atau terlalu besar', () => {
  assert.equal(
    validateCabinetConfig(
      config({ hasPlinth: true, plinthMode: 'recessed', plinthRecess: -1 })
    ).valid,
    false
  );
  // max = (500 - 36) / 2 = 232
  assert.equal(
    validateCabinetConfig(
      config({ hasPlinth: true, plinthMode: 'recessed', plinthRecess: 250 })
    ).valid,
    false
  );
  assert.equal(
    validateCabinetConfig(
      config({ hasPlinth: true, plinthMode: 'recessed', plinthRecess: 232 })
    ).valid,
    true
  );
  // flush mengabaikan plinthRecess
  assert.equal(
    validateCabinetConfig(
      config({ hasPlinth: true, plinthMode: 'flush', plinthRecess: 400 })
    ).valid,
    true
  );
});

// ---------------------------------------------------------------------------
// 2. Contoh terverifikasi SPEC_3D.md Bagian 4.7 (mode inset)
// ---------------------------------------------------------------------------
test('contoh inset default: 12 komponen, 13 unit, dimensi eksak', () => {
  const parts = cabinetToCutParts(base);
  assert.equal(parts.length, 12);

  const totalUnits = parts.reduce((sum, p) => sum + p.quantity, 0);
  assert.equal(totalUnits, 13);

  const expected: Record<string, [number, number, number]> = {
    'cab-sisi-kiri': [500, 1900, 1],
    'cab-sisi-kanan': [500, 1900, 1],
    'cab-atas': [764, 500, 1],
    'cab-bawah': [764, 500, 1],
    'cab-belakang': [764, 1864, 1],
    'cab-rak': [762, 492, 2],
    'cab-pintu-kiri': [397, 1896, 1],
    'cab-pintu-kanan': [397, 1896, 1],
    'cab-plinth-depan': [800, 100, 1],
    'cab-plinth-belakang': [800, 100, 1],
    'cab-plinth-kiri': [464, 100, 1],
    'cab-plinth-kanan': [464, 100, 1],
  };

  assert.deepEqual(
    parts.map((p) => p.id).sort(),
    Object.keys(expected).sort()
  );

  for (const part of parts) {
    const [w, h, q] = expected[part.id];
    approx(part.width, w, `${part.id} width`);
    approx(part.height, h, `${part.id} height`);
    assert.equal(part.quantity, q, `${part.id} qty`);
  }
});

// ---------------------------------------------------------------------------
// 3. Mode overlay
// ---------------------------------------------------------------------------
test('mode overlay: sisi berkurang 2T, atap & bawah selebar W, belakang tetap', () => {
  const parts = cabinetToCutParts(config({ topBottomType: 'overlay' }));

  const side = getPart(parts, 'cab-sisi-kiri');
  approx(side.width, 500);
  approx(side.height, 1864); // 1900 - 36
  const sideRight = getPart(parts, 'cab-sisi-kanan');
  approx(sideRight.width, 500);
  approx(sideRight.height, 1864);

  const top = getPart(parts, 'cab-atas');
  approx(top.width, 800);
  approx(top.height, 500);
  const bottom = getPart(parts, 'cab-bawah');
  approx(bottom.width, 800);
  approx(bottom.height, 500);

  // Komponen lain tidak berubah
  const back = getPart(parts, 'cab-belakang');
  approx(back.width, 764);
  approx(back.height, 1864);

  const shelf = getPart(parts, 'cab-rak');
  approx(shelf.width, 762);
  approx(shelf.height, 492);
  assert.equal(shelf.quantity, 2);

  const doorLeft = getPart(parts, 'cab-pintu-kiri');
  approx(doorLeft.width, 397);
  approx(doorLeft.height, 1896);

  assert.equal(parts.length, 12);
});

// ---------------------------------------------------------------------------
// 4. Rak dalam
// ---------------------------------------------------------------------------
test('shelfCount = 0 tidak menghasilkan komponen rak', () => {
  const parts = cabinetToCutParts(config({ shelfCount: 0 }));
  assert.equal(parts.some((p) => p.id === 'cab-rak'), false);
  assert.equal(parts.length, 11);
});

test('shelfCount = 5 menghasilkan rak qty 5', () => {
  const parts = cabinetToCutParts(config({ shelfCount: 5 }));
  const shelf = getPart(parts, 'cab-rak');
  approx(shelf.width, 762);
  approx(shelf.height, 492);
  assert.equal(shelf.quantity, 5);
});

test('rak memakai toleransi 2 mm pada lebar dan kedalaman', () => {
  const parts = cabinetToCutParts(
    config({ width: 900, depth: 600, shelfCount: 1 })
  );
  const shelf = getPart(parts, 'cab-rak');
  approx(shelf.width, 900 - 2 * 18 - 2); // 862
  approx(shelf.height, 600 - 6 - 2); // 592
});

// ---------------------------------------------------------------------------
// 5. Pintu
// ---------------------------------------------------------------------------
test('doorType none tidak menghasilkan komponen pintu', () => {
  const parts = cabinetToCutParts(config({ doorType: 'none' }));
  assert.equal(parts.some((p) => p.id.startsWith('cab-pintu')), false);
  assert.equal(parts.length, 10);
});

test('pintu tunggal: hanya door-left dengan lebar W - 2G', () => {
  const parts = cabinetToCutParts(config({ doorType: 'single', doorGap: 3 }));
  const doors = parts.filter((p) => p.id.startsWith('cab-pintu'));
  assert.equal(doors.length, 1);
  approx(doors[0].width, 800 - 2 * 3); // 794
  approx(doors[0].height, 1900 - 2 * 3); // 1894
  assert.equal(doors[0].id, 'cab-pintu-kiri');
  assert.equal(doors[0].allowRotation, false);
  assert.equal(doors[0].quantity, 1);
});

test('pintu ganda: dua daun (W - 3G)/2 dan tinggi Hc - 2G', () => {
  const parts = cabinetToCutParts(config({ doorType: 'double', doorGap: 4 }));
  const left = getPart(parts, 'cab-pintu-kiri');
  const right = getPart(parts, 'cab-pintu-kanan');
  const expectedWidth = (800 - 3 * 4) / 2; // 394
  approx(left.width, expectedWidth);
  approx(right.width, expectedWidth);
  approx(left.height, 1900 - 8); // 1892
  approx(right.height, 1892);
  assert.equal(left.allowRotation, false);
  assert.equal(right.allowRotation, false);
});

// ---------------------------------------------------------------------------
// 6. Plinth
// ---------------------------------------------------------------------------
test('tanpa plinth: tinggi sisi = H (inset), tidak ada komponen plinth', () => {
  const parts = cabinetToCutParts(
    config({ hasPlinth: false, plinthHeight: 100 })
  );
  assert.equal(parts.some((p) => p.id.startsWith('cab-plinth')), false);
  approx(getPart(parts, 'cab-sisi-kiri').height, 2000);
  approx(getPart(parts, 'cab-pintu-kiri').height, 2000 - 4);
  approx(getPart(parts, 'cab-belakang').height, 2000 - 36);
});

test('tanpa plinth mode overlay: tinggi sisi = H - 2T', () => {
  const parts = cabinetToCutParts(
    config({ hasPlinth: false, topBottomType: 'overlay' })
  );
  approx(getPart(parts, 'cab-sisi-kiri').height, 2000 - 36);
  approx(getPart(parts, 'cab-atas').width, 800);
});

test('plinth: 4 komponen dengan lebar & tinggi tepat', () => {
  const parts = cabinetToCutParts(config({ plinthHeight: 120 }));
  const front = getPart(parts, 'cab-plinth-depan');
  const back = getPart(parts, 'cab-plinth-belakang');
  const sideL = getPart(parts, 'cab-plinth-kiri');
  const sideR = getPart(parts, 'cab-plinth-kanan');

  approx(front.width, 800);
  approx(front.height, 120);
  approx(back.width, 800);
  approx(back.height, 120);
  approx(sideL.width, 500 - 36);
  approx(sideL.height, 120);
  approx(sideR.width, 464);
  approx(sideR.height, 120);

  // Tinggi bodi ikut berkurang menjadi 1880
  approx(getPart(parts, 'cab-sisi-kiri').height, 1880);
});

// ---------------------------------------------------------------------------
// 7. Aturan rotasi, ID, label, warna, konversi
// ---------------------------------------------------------------------------
test('allowRotation: panel serat vertikal terkunci, panel horizontal bebas', () => {
  const parts = cabinetToCutParts(base);
  const locked = [
    'cab-sisi-kiri',
    'cab-sisi-kanan',
    'cab-belakang',
    'cab-pintu-kiri',
    'cab-pintu-kanan',
    'cab-plinth-depan',
    'cab-plinth-belakang',
  ];
  const free = [
    'cab-atas',
    'cab-bawah',
    'cab-rak',
    'cab-plinth-kiri',
    'cab-plinth-kanan',
  ];
  for (const id of locked) {
    assert.equal(getPart(parts, id).allowRotation, false, `${id} harus terkunci`);
  }
  for (const id of free) {
    assert.equal(getPart(parts, id).allowRotation, true, `${id} harus bebas`);
  }
});

test('ID unik, semua CutPart valid, warna & label konsisten', () => {
  const parts = cabinetToCutParts(base);
  const ids = parts.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);

  for (const part of parts) {
    assert.ok(part.width > 0, `${part.id} width`);
    assert.ok(part.height > 0, `${part.id} height`);
    assert.ok(Number.isInteger(part.quantity) && part.quantity >= 1);
    assert.equal(typeof part.allowRotation, 'boolean');
    assert.ok(part.label.length > 0);
    assert.match(part.color ?? '', /^#[0-9A-Fa-f]{6}$/);
  }

  // Semua unit dari partId sama memakai warna sama; pintu kiri & kanan sama
  assert.equal(
    getPart(parts, 'cab-pintu-kiri').color,
    getPart(parts, 'cab-pintu-kanan').color
  );
  assert.equal(
    getPart(parts, 'cab-sisi-kiri').color,
    CABINET_PART_META['side-left'].color
  );
});

test('componentsToCutParts memetakan field dengan tepat', () => {
  const components = cabinetToComponents(base);
  const parts = componentsToCutParts(components);
  assert.equal(parts.length, components.length);
  components.forEach((c, idx) => {
    assert.deepEqual(parts[idx], {
      id: c.partId,
      label: c.label,
      width: c.width,
      height: c.height,
      quantity: c.quantity,
      allowRotation: c.allowRotation,
      color: c.color,
    });
  });
});

test('determinisme: dua pemanggilan menghasilkan array identik', () => {
  assert.deepEqual(cabinetToCutParts(base), cabinetToCutParts(base));
});

test('input desimal tidak dibulatkan', () => {
  const parts = cabinetToCutParts(config({ width: 800.5, doorGap: 2.5 }));
  approx(getPart(parts, 'cab-atas').width, 800.5 - 36); // 764.5
  approx(getPart(parts, 'cab-pintu-kiri').width, (800.5 - 7.5) / 2); // 396.5
  approx(getPart(parts, 'cab-pintu-kiri').height, 1900 - 5); // 1895
  approx(getPart(parts, 'cab-rak').width, 800.5 - 36 - 2); // 762.5
});

test('plinthMode/plinthRecess tidak memengaruhi hasil potong', () => {
  const a = cabinetToCutParts(
    config({ plinthMode: 'recessed', plinthRecess: 50 })
  );
  const b = cabinetToCutParts(config({ plinthMode: 'flush', plinthRecess: 0 }));
  const c = cabinetToCutParts(
    config({ plinthMode: 'recessed', plinthRecess: 120 })
  );
  assert.deepEqual(a, b);
  assert.deepEqual(a, c);
});

test('dimensi turunan default sesuai rumus', () => {
  const d = deriveCabinetDimensions(base);
  approx(d.plinthHeight, 100);
  approx(d.carcassHeight, 1900);
  approx(d.sideHeight, 1900);
  approx(d.topBottomWidth, 764);
  approx(d.innerWidth, 764);
  approx(d.innerHeight, 1864);
  approx(d.shelfWidth, 762);
  approx(d.shelfDepth, 492);
  approx(d.doorHeight, 1896);
  approx(d.doubleDoorWidth, 397);
  approx(d.plinthSideWidth, 464);
});

// ---------------------------------------------------------------------------
// 8. Tata letak 3D (CabinetBox)
// ---------------------------------------------------------------------------
test('layout 3D default: jumlah box, posisi & ukuran utama', () => {
  const boxes = cabinetToBoxes(base);
  assert.equal(boxes.length, 13); // 2 sisi + atap + bawah + belakang + 2 rak + 2 pintu + 4 plinth

  const left = findBox(boxes, 'side-left');
  assert.deepEqual(left.position, [9, 1050, 250]);
  assert.deepEqual(left.size, [18, 1900, 500]);

  const right = findBox(boxes, 'side-right');
  assert.deepEqual(right.position, [800 - 9, 1050, 250]);
  assert.deepEqual(right.size, [18, 1900, 500]);

  const top = findBox(boxes, 'top');
  assert.deepEqual(top.position, [400, 1991, 250]);
  assert.deepEqual(top.size, [764, 18, 500]);

  const bottom = findBox(boxes, 'bottom');
  assert.deepEqual(bottom.position, [400, 109, 250]);
  assert.deepEqual(bottom.size, [764, 18, 500]);

  const back = findBox(boxes, 'back');
  assert.equal(back.isBack, true);
  assert.deepEqual(back.position, [400, 1050, 3]);
  assert.deepEqual(back.size, [764, 1864, 6]);
});

test('layout 3D: rak terdistribusi rata & tidak menembus papan belakang', () => {
  const boxes = cabinetToBoxes(config({ shelfCount: 2 }));
  const space = 1864 / 3;
  const shelf1 = findBox(boxes, 'shelf-1');
  const shelf2 = findBox(boxes, 'shelf-2');
  approx(shelf1.position[0], 400);
  approx(shelf1.position[1], 100 + 18 + space);
  approx(shelf2.position[1], 100 + 18 + 2 * space);
  approx(shelf1.position[2], 6 + (500 - 6) / 2); // 253
  assert.deepEqual(shelf1.size, [762, 18, 492]);

  // Rak berada di dalam ruang dalam & tidak beririsan papan belakang
  for (const box of [shelf1, shelf2]) {
    const yMin = box.position[1] - box.size[1] / 2;
    const yMax = box.position[1] + box.size[1] / 2;
    assert.ok(yMin >= 100 + 18 - EPS);
    assert.ok(yMax <= 100 + 1900 - 18 + EPS);
    const zMin = box.position[2] - box.size[2] / 2;
    assert.ok(zMin >= 6 - EPS, 'rak tidak boleh masuk papan belakang');
    const zMax = box.position[2] + box.size[2] / 2;
    assert.ok(zMax <= 500 + EPS);
  }
});

test('layout 3D: pintu ganda & tunggal berada di muka depan', () => {
  const boxes = cabinetToBoxes(base);
  const left = findBox(boxes, 'door-left');
  const right = findBox(boxes, 'door-right');
  approx(left.position[0], 2 + 397 / 2); // 200.5
  approx(right.position[0], 800 - 2 - 397 / 2); // 599.5
  approx(left.position[1], 1050);
  approx(left.position[2], 500 + 9); // 509
  assert.deepEqual(left.size, [397, 1896, 18]);

  // Celah tengah tepat 2 mm
  const gapCenter =
    right.position[0] - right.size[0] / 2 - (left.position[0] + left.size[0] / 2);
  approx(gapCenter, 2);

  const singleBoxes = cabinetToBoxes(config({ doorType: 'single' }));
  assert.equal(singleBoxes.some((b) => b.key === 'door-right'), false);
  const single = findBox(singleBoxes, 'door-left');
  approx(single.position[0], 400);
  assert.deepEqual(single.size, [796, 1896, 18]);

  const noDoorBoxes = cabinetToBoxes(config({ doorType: 'none' }));
  assert.equal(
    noDoorBoxes.some((b) => b.partKey.startsWith('door')),
    false
  );
});

test('layout 3D: overlay menutup sisi tanpa celah & tanpa tumpang tindih', () => {
  const boxes = cabinetToBoxes(config({ topBottomType: 'overlay' }));
  const left = findBox(boxes, 'side-left');
  const top = findBox(boxes, 'top');
  const bottom = findBox(boxes, 'bottom');
  approx(left.position[1], 1050);
  approx(left.size[1], 1864);
  // Sisi: 118..1982, atap: 1982..2000, bawah: 100..118
  approx(left.position[1] - left.size[1] / 2, 118);
  approx(left.position[1] + left.size[1] / 2, 1982);
  approx(top.position[1] - top.size[1] / 2, 1982);
  approx(bottom.position[1] + bottom.size[1] / 2, 118);
});

test('layout 3D: plinth recessed & flush tepat di bawah bodi', () => {
  const recessed = cabinetToBoxes(config({ plinthRecess: 50 }));
  const front = findBox(recessed, 'plinth-front');
  const back = findBox(recessed, 'plinth-back');
  const side = findBox(recessed, 'plinth-side-left');
  assert.equal(front.isPlinth, true);
  assert.deepEqual(front.size, [800, 100, 18]);
  approx(front.position[2], 500 - 50 - 9); // 441 -> 432..450
  approx(back.position[2], 50 + 9); // 59 -> 50..68
  approx(side.position[2], 250);
  approx(side.size[2], 500 - 100 - 36); // 364 -> 68..432

  // Rapat tanpa celah antar rel plinth
  approx(front.position[2] - front.size[2] / 2, side.position[2] + side.size[2] / 2);
  approx(side.position[2] - side.size[2] / 2, back.position[2] + back.size[2] / 2);

  const flush = cabinetToBoxes(config({ plinthMode: 'flush' }));
  approx(findBox(flush, 'plinth-front').position[2], 500 - 9); // 491
  approx(findBox(flush, 'plinth-back').position[2], 9);
  approx(findBox(flush, 'plinth-side-left').size[2], 500 - 36); // 464
});

test('layout 3D: tanpa plinth tidak ada box plinth, tinggi bodi penuh', () => {
  const boxes = cabinetToBoxes(config({ hasPlinth: false }));
  assert.equal(boxes.some((b) => b.isPlinth), false);
  const left = findBox(boxes, 'side-left');
  approx(left.position[1], 1000);
  approx(left.size[1], 2000);
  assert.equal(cabinetCenterPoint(base)[0], 400);
  assert.equal(cabinetCenterPoint(base)[1], 1000);
  assert.equal(cabinetCenterPoint(base)[2], 250);
});

test('layout 3D: shelfCount mencerminkan jumlah box rak', () => {
  assert.equal(
    cabinetToBoxes(config({ shelfCount: 0 })).filter((b) => b.partKey === 'shelf')
      .length,
    0
  );
  assert.equal(
    cabinetToBoxes(config({ shelfCount: 5 })).filter((b) => b.partKey === 'shelf')
      .length,
    5
  );
});

test('layout 3D melempar error untuk config tidak valid', () => {
  assert.throws(() => cabinetToBoxes(config({ width: -10 })), /tidak valid/);
});

// ---------------------------------------------------------------------------
// 9. Integrasi ringan dengan optimizer 2D (tidak mengubah optimizer)
// ---------------------------------------------------------------------------
test('CutPart[] dari kabinet dapat dioptimasi optimizer 2D & lolos invarian', async () => {
  const optimizer = await import('../optimizer/index.ts');
  const stock: StockSheet = {
    id: 'plywood-18',
    name: 'Plywood 18mm',
    width: 1220,
    height: 2440,
    kerf: 3,
    edgeTrim: 10,
    pricePerSheet: 285000,
  };
  const parts = cabinetToCutParts(base);
  const result = optimizer.runCutlistOptimization(
    stock,
    parts,
    optimizer.DEFAULT_OPTIMIZATION_OPTIONS
  );

  assert.equal(result.unplacedParts.length, 0);
  assert.equal(result.totalPartsRequested, 13);
  assert.equal(result.totalPartsPlaced, 13);
  assert.ok(result.totalSheetsUsed >= 1);
  for (const sheet of result.sheets) {
    const invariant = optimizer.verifySheetInvariants(
      sheet.placedParts,
      sheet.stock
    );
    assert.equal(invariant.valid, true, invariant.violations.join('; '));
  }
});

// ---------------------------------------------------------------------------
// 10. Tipe kunci komponen lengkap di metadata
// ---------------------------------------------------------------------------
test('semua komponen hasil memakai metadata yang dikenal', () => {
  const parts = cabinetToCutParts(base);
  const metaPartIds = new Set(
    (Object.keys(CABINET_PART_META) as CabinetPartKey[]).map(
      (k) => CABINET_PART_META[k].partId
    )
  );
  for (const part of parts) {
    assert.ok(metaPartIds.has(part.id), `metadata untuk ${part.id}`);
  }
});
