import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

import type { Vec3 } from '@/src/types/cabinet';
import type { CutPart, StockSheet } from '@/src/types/cutlist';
import type { AssemblyPart3D, AssemblyPresetId } from '@/src/types/assembly';
import {
  ASSEMBLY_PRESETS,
  EPS,
  assemblyToCutParts,
  createDefaultPart,
  createDuplicatePart,
  createPresetAssembly,
  getAssemblyBoundingBox,
  getPartWorldAabb,
  normalizeRotation,
  rotateBy,
  snapPosition,
  snapRotation,
  snapValue,
  validateAssembly,
  validateAssemblyPart,
} from './index.ts';
import {
  DEFAULT_CABINET_CONFIG,
  cabinetToCutParts,
} from '../cabinet/index.ts';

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
function approx(actual: number, expected: number, message?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= 1e-6,
    message ?? `expected ${actual} ≈ ${expected}`
  );
}

function seed(overrides: Partial<AssemblyPart3D> = {}): AssemblyPart3D {
  return {
    id: 'p1',
    label: 'Papan A',
    width: 600,
    height: 400,
    thickness: 18,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    materialId: 'plywood-meranti',
    allowRotation: true,
    ...overrides,
  };
}

/** Apakah dua AABB 3D beririsan volume (bukan sekadar bersentuhan)? */
function aabbOverlap(
  a: { min: Vec3; max: Vec3 },
  b: { min: Vec3; max: Vec3 }
): boolean {
  for (let i = 0; i < 3; i += 1) {
    if (a.max[i] <= b.min[i] + EPS || b.max[i] <= a.min[i] + EPS) {
      return false;
    }
  }
  return true;
}

// ---------------------------------------------------------------------------
// 1. Transform helpers
// ---------------------------------------------------------------------------
test('snapValue & snapPosition membulatkan ke kelipatan 1 atau 5 mm', () => {
  assert.equal(snapValue(12.4, 1), 12);
  assert.equal(snapValue(12.6, 1), 13);
  assert.equal(snapValue(12.4, 5), 10);
  assert.equal(snapValue(13, 5), 15);
  assert.deepEqual(snapPosition([12.4, 17.6, -3.2], 5), [10, 20, -5]);
  assert.deepEqual(snapPosition([12.4, 17.6, 3.2], 1), [12, 18, 3]);
});

test('normalizeRotation & snapRotation ke rentang [0, 360) dan kelipatan 90', () => {
  assert.deepEqual(normalizeRotation([-90, 360, 450]), [270, 0, 90]);
  assert.deepEqual(normalizeRotation([720, -1, 359.5]), [0, 359, 359.5]);
  assert.deepEqual(snapRotation([88, 44, -46]), [90, 0, 270]);
  assert.deepEqual(snapRotation([360, -90, 135]), [0, 270, 180]);
  assert.deepEqual(snapRotation([-89, 271, 449]), [270, 270, 90]);
});

test('rotateBy menambah 90° pada sumbu terpilih dan menormalisasi', () => {
  assert.deepEqual(rotateBy([0, 270, 0], 1), [0, 0, 0]);
  assert.deepEqual(rotateBy([350, 0, 0], 0), [80, 0, 0]);
  assert.deepEqual(rotateBy([0, 0, 180], 2), [0, 0, 270]);
});

test('getPartWorldAabb menghitung rotasi 90° dengan benar', () => {
  // Papan datar: width 800 (X), height 300 (Z setelah rx=-90), tebal 18 (Y)
  const horizontal = seed({
    width: 800,
    height: 300,
    thickness: 18,
    position: [400, 500, 150],
    rotation: [-90, 0, 0],
  });
  const a = getPartWorldAabb(horizontal);
  approx(a.min[0], 0);
  approx(a.max[0], 800);
  approx(a.min[1], 491);
  approx(a.max[1], 509);
  approx(a.min[2], 0);
  approx(a.max[2], 300);

  // Papan samping: rotasi ry=90 menukar sumbu X dan Z
  const side = seed({
    width: 300,
    height: 900,
    thickness: 18,
    position: [9, 450, 150],
    rotation: [0, 90, 0],
  });
  const b = getPartWorldAabb(side);
  approx(b.min[0], 0);
  approx(b.max[0], 18);
  approx(b.min[1], 0);
  approx(b.max[1], 900);
  approx(b.min[2], 0);
  approx(b.max[2], 300);
});

test('getAssemblyBoundingBox menghitung Panjang x Lebar x Tinggi total', () => {
  const parts = createPresetAssembly('desk').parts;
  const bb = getAssemblyBoundingBox(parts);
  approx(bb.length, 1200);
  approx(bb.width, 600);
  approx(bb.height, 750);
  approx(bb.min[0], 0);
  approx(bb.max[1], 750);

  const empty = getAssemblyBoundingBox([]);
  assert.deepEqual(empty, {
    length: 0,
    width: 0,
    height: 0,
    min: [0, 0, 0],
    max: [0, 0, 0],
  });
});

test('createDefaultPart & createDuplicatePart membuat ID unik dan offset', () => {
  const ids = new Set(['asm-x']);
  const p = createDefaultPart(ids, 'oak-natural', 3);
  assert.equal(p.label, 'Papan Baru 3');
  assert.equal(p.materialId, 'oak-natural');
  assert.equal(p.width, 400);
  assert.equal(p.height, 600);
  assert.equal(p.thickness, 18);
  assert.equal(p.allowRotation, true);
  assert.ok(!ids.has(p.id));

  const dup = createDuplicatePart(p, new Set([...ids, p.id]), 5);
  assert.notEqual(dup.id, p.id);
  assert.equal(dup.label, `${p.label} (Salinan)`);
  approx(dup.position[0], p.position[0] + 28); // thickness 18 + 10
  assert.deepEqual(dup.rotation, p.rotation);
  assert.equal(dup.materialId, p.materialId);
});

// ---------------------------------------------------------------------------
// 2. Validasi
// ---------------------------------------------------------------------------
test('validateAssemblyPart menerima papan valid dan menolak nilai rusak', () => {
  assert.equal(validateAssemblyPart(seed()).valid, true);
  for (const bad of [
    { width: 0 },
    { width: -5 },
    { height: Number.NaN },
    { thickness: 0 },
    { position: [0, Number.POSITIVE_INFINITY, 0] as Vec3 },
    { rotation: [0, 0, Number.NaN] as Vec3 },
    { label: '   ' },
    { materialId: '' },
  ]) {
    const result = validateAssemblyPart(seed(bad));
    assert.equal(result.valid, false, JSON.stringify(bad));
    assert.ok(result.errors.length > 0);
  }
});

test('validateAssembly mendeteksi ID duplikat', () => {
  const parts = [seed({ id: 'a' }), seed({ id: 'a' }), seed({ id: 'b' })];
  const result = validateAssembly(parts);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('duplikat')));
  assert.equal(result.invalidPartIds.length, 1);
});

// ---------------------------------------------------------------------------
// 3. Preset
// ---------------------------------------------------------------------------
test('daftar ASSEMBLY_PRESETS memuat 5 template', () => {
  assert.deepEqual(
    ASSEMBLY_PRESETS.map((p) => p.id),
    ['empty', 'cabinet', 'desk', 'chair', 'open-shelf']
  );
});

test('preset empty: rakitan kosong', () => {
  const state = createPresetAssembly('empty');
  assert.equal(state.name, 'Rakitan Baru');
  assert.deepEqual(state.parts, []);
});

test('preset kabinet: 13 papan, dimensi sama dengan cabinetToCutParts', () => {
  const state = createPresetAssembly('cabinet');
  assert.equal(state.parts.length, 13);
  assert.equal(state.name, 'Kabinet 800×2000×500');
  // Semua papan valid
  assert.equal(validateAssembly(state.parts).valid, true);
  // 13 ID unik
  assert.equal(new Set(state.parts.map((p) => p.id)).size, 13);

  // Setiap papan memiliki dimensi bidang yang cocok dengan salah satu CutPart kabinet
  const cabinetParts = cabinetToCutParts(DEFAULT_CABINET_CONFIG);
  const signature = (w: number, h: number) => `${w}x${h}`;
  const cabinetSignatures = new Set(
    cabinetParts.map((c) => signature(c.width, c.height))
  );
  for (const part of state.parts) {
    assert.ok(
      cabinetSignatures.has(signature(part.width, part.height)),
      `${part.label}: ${part.width}x${part.height}`
    );
  }

  // Rak dalam memiliki label berindeks
  assert.equal(
    state.parts.filter((p) => p.label.startsWith('Rak Dalam ')).length,
    2
  );
  // Tebal papan belakang = 6, lainnya 18
  const back = state.parts.find((p) => p.id === 'kab-back');
  assert.ok(back);
  assert.equal(back.thickness, 6);
  const sideLeft = state.parts.find((p) => p.id === 'kab-side-left');
  assert.ok(sideLeft);
  assert.equal(sideLeft.thickness, 18);
  assert.equal(sideLeft.width, 500);
  assert.equal(sideLeft.height, 1900);
  assert.equal(sideLeft.allowRotation, false);
});

test('preset meja: 6 papan, dimensi & bounding box tepat', () => {
  const state = createPresetAssembly('desk');
  assert.equal(state.parts.length, 6);
  assert.equal(state.name, 'Meja Kerja 1200×600×750');
  assert.equal(validateAssembly(state.parts).valid, true);

  const byId = new Map(state.parts.map((p) => [p.id, p]));

  const top = byId.get('desk-top');
  assert.ok(top);
  assert.deepEqual(
    [top.width, top.height, top.thickness],
    [1200, 600, 18]
  );
  assert.deepEqual(top.rotation, [-90, 0, 0]);
  assert.deepEqual(top.position, [600, 741, 300]);

  const legLeft = byId.get('desk-leg-left');
  assert.ok(legLeft);
  assert.deepEqual(
    [legLeft.width, legLeft.height, legLeft.thickness],
    [600, 732, 18]
  );
  assert.deepEqual(legLeft.rotation, [0, 90, 0]);

  const apron = byId.get('desk-apron-back');
  assert.ok(apron);
  assert.deepEqual(apron.position, [600, 682, 9]);

  const shelf = byId.get('desk-shelf');
  assert.ok(shelf);
  assert.deepEqual([shelf.width, shelf.height], [1164, 560]);

  // Semua papan bebas rotasi
  assert.ok(state.parts.every((p) => p.allowRotation === true));
});

test('preset kursi: 8 papan, dimensi tepat, sandaran terkunci', () => {
  const state = createPresetAssembly('chair');
  assert.equal(state.parts.length, 8);
  assert.equal(state.name, 'Kursi 400×400×750');
  assert.equal(validateAssembly(state.parts).valid, true);

  const byId = new Map(state.parts.map((p) => [p.id, p]));
  assert.deepEqual(
    [
      byId.get('chair-seat')?.width,
      byId.get('chair-seat')?.height,
      byId.get('chair-seat')?.thickness,
    ],
    [400, 400, 18]
  );
  assert.equal(byId.get('chair-leg-fl')?.width, 40);
  assert.equal(byId.get('chair-leg-fl')?.height, 432);
  assert.equal(byId.get('chair-leg-fl')?.thickness, 40);
  assert.equal(byId.get('chair-back')?.allowRotation, false);
  assert.deepEqual(
    [
      byId.get('chair-stretcher-left')?.width,
      byId.get('chair-stretcher-left')?.height,
    ],
    [320, 60]
  );
  assert.equal(
    state.parts.filter((p) => p.id.startsWith('chair-leg-')).length,
    4
  );
});

test('preset rak terbuka: 8 papan, termasuk papan belakang 6 mm', () => {
  const state = createPresetAssembly('open-shelf');
  assert.equal(state.parts.length, 8);
  assert.equal(state.name, 'Rak Terbuka 800×1200×300');
  assert.equal(validateAssembly(state.parts).valid, true);

  const byId = new Map(state.parts.map((p) => [p.id, p]));
  const back = byId.get('shelf-back');
  assert.ok(back);
  assert.deepEqual([back.width, back.height, back.thickness], [764, 1164, 6]);
  assert.equal(back.allowRotation, false);

  const shelf1 = byId.get('shelf-1');
  assert.ok(shelf1);
  assert.deepEqual([shelf1.width, shelf1.height], [764, 292]);
  assert.deepEqual(shelf1.position, [400, 309, 153]);

  assert.equal(byId.get('shelf-side-left')?.allowRotation, false);
  assert.equal(state.parts.filter((p) => p.id.startsWith('shelf-')).length, 8);
});

test('preset menerima opsi materialId dan name', () => {
  const state = createPresetAssembly('desk', {
    materialId: 'walnut-gelap',
    name: 'Meja Custom',
  });
  assert.equal(state.name, 'Meja Custom');
  assert.ok(state.parts.every((p) => p.materialId === 'walnut-gelap'));
});

test('semua preset: tidak ada papan yang saling menembus (AABB)', () => {
  const presets: AssemblyPresetId[] = ['cabinet', 'desk', 'chair', 'open-shelf'];
  for (const id of presets) {
    const { parts } = createPresetAssembly(id);
    for (let i = 0; i < parts.length; i += 1) {
      for (let j = i + 1; j < parts.length; j += 1) {
        const a = getPartWorldAabb(parts[i]);
        const b = getPartWorldAabb(parts[j]);
        assert.equal(
          aabbOverlap(a, b),
          false,
          `${id}: "${parts[i].label}" menembus "${parts[j].label}"`
        );
      }
    }
  }
});

test('bounding box tiap preset sesuai dimensi total', () => {
  const expected: Record<
    Exclude<AssemblyPresetId, 'empty'>,
    [number, number, number]
  > = {
    // [panjang(X), lebar(Z), tinggi(Y)]
    cabinet: [800, 518, 2000], // pintu overlay menonjol 18 mm ke depan
    desk: [1200, 600, 750],
    chair: [400, 400, 750],
    'open-shelf': [800, 300, 1200],
  };

  for (const [id, [length, width, height]] of Object.entries(expected)) {
    const result = assemblyToCutParts(
      createPresetAssembly(id as AssemblyPresetId).parts
    );
    approx(result.boundingBox.length, length, `${id} length`);
    approx(result.boundingBox.width, width, `${id} width`);
    approx(result.boundingBox.height, height, `${id} height`);
  }
});

// ---------------------------------------------------------------------------
// 4. assemblyToCutParts — pengelompokan
// ---------------------------------------------------------------------------
test('array kosong menghasilkan hasil kosong tanpa error', () => {
  const result = assemblyToCutParts([]);
  assert.deepEqual(result.parts, []);
  assert.deepEqual(result.groups, []);
  assert.deepEqual(result.warnings, []);
  assert.equal(result.boundingBox.length, 0);
  assert.equal(result.boundingBox.width, 0);
  assert.equal(result.boundingBox.height, 0);
});

test('satu papan valid menjadi satu grup qty 1', () => {
  const result = assemblyToCutParts([seed()]);
  assert.equal(result.groups.length, 1);
  assert.equal(result.parts.length, 1);
  assert.equal(result.parts[0].id, 'asm-600x400x18');
  assert.equal(result.parts[0].label, 'Papan A');
  assert.equal(result.parts[0].width, 600);
  assert.equal(result.parts[0].height, 400);
  assert.equal(result.parts[0].quantity, 1);
  assert.equal(result.parts[0].allowRotation, true);
  assert.equal(result.parts[0].color, undefined);
  assert.deepEqual(result.warnings, []);
});

test('dua papan identik digabung menjadi qty 2', () => {
  const result = assemblyToCutParts([
    seed({ id: 'a', label: 'Kaki' }),
    seed({ id: 'b', label: 'Kaki Lain', position: [50, 0, 0] }),
  ]);
  assert.equal(result.groups.length, 1);
  assert.equal(result.groups[0].quantity, 2);
  assert.equal(result.parts[0].quantity, 2);
  assert.equal(result.parts[0].label, 'Kaki');
  assert.deepEqual(result.groups[0].partIds, ['a', 'b']);
});

test('papan sama dimensi, beda tebal menjadi grup terpisah dengan sufiks tebal', () => {
  const result = assemblyToCutParts([
    seed({ id: 'a', label: 'Papan X', thickness: 18 }),
    seed({ id: 'b', label: 'Papan X', thickness: 6 }),
    seed({ id: 'c', label: 'Papan X', thickness: 18 }),
  ]);
  assert.equal(result.groups.length, 2);
  // urutan: tebal lebih besar dulu (18 lalu 6)
  assert.equal(result.groups[0].thickness, 18);
  assert.equal(result.groups[0].quantity, 2);
  assert.equal(result.groups[0].label, 'Papan X · 18 mm');
  assert.equal(result.groups[0].partIds.length, 2);
  assert.equal(result.groups[1].thickness, 6);
  assert.equal(result.groups[1].quantity, 1);
  assert.equal(result.groups[1].label, 'Papan X · 6 mm');
  // ID unik dan memuat tebal
  assert.equal(result.parts[0].id, 'asm-600x400x18');
  assert.equal(result.parts[1].id, 'asm-600x400x6');
});

test('sufiks tebal tidak muncul bila hanya ada satu tebal untuk dimensi itu', () => {
  const result = assemblyToCutParts([
    seed({ id: 'a', label: 'Papan X', thickness: 18 }),
    seed({ id: 'b', label: 'Papan Y', width: 300, height: 200, thickness: 6 }),
  ]);
  assert.equal(result.parts.length, 2);
  assert.equal(result.parts[0].label, 'Papan X');
  assert.equal(result.parts[1].label, 'Papan Y');
});

test('allowRotation grup false jika ada satu papan terkunci', () => {
  const result = assemblyToCutParts([
    seed({ id: 'a', allowRotation: true }),
    seed({ id: 'b', allowRotation: false }),
    seed({ id: 'c', allowRotation: true }),
  ]);
  assert.equal(result.groups.length, 1);
  assert.equal(result.groups[0].quantity, 3);
  assert.equal(result.groups[0].allowRotation, false);
  assert.equal(result.parts[0].allowRotation, false);
});

test('rotasi 3D berbeda tidak memengaruhi pengelompokan', () => {
  const result = assemblyToCutParts([
    seed({ id: 'a', rotation: [0, 0, 0] }),
    seed({ id: 'b', rotation: [0, 90, 0], position: [100, 200, 300] }),
    seed({ id: 'c', rotation: [-90, 0, 0], position: [-50, 0, 80] }),
  ]);
  assert.equal(result.groups.length, 1);
  assert.equal(result.groups[0].quantity, 3);
});

test('dimensi width/height tertukar tidak digabung', () => {
  const result = assemblyToCutParts([
    seed({ id: 'a', width: 600, height: 400 }),
    seed({ id: 'b', width: 400, height: 600 }),
  ]);
  assert.equal(result.groups.length, 2);
  assert.equal(result.parts.length, 2);
});

test('dimensi tidak valid dilewati dengan peringatan, papan valid tetap diproses', () => {
  const result = assemblyToCutParts([
    seed({ id: 'a', width: 0 }),
    seed({ id: 'b', height: -3 }),
    seed({ id: 'c', thickness: Number.NaN }),
    seed({ id: 'd', position: [0, Number.NaN, 0] }),
    seed({ id: 'ok', width: 500, height: 300, thickness: 18 }),
  ]);
  assert.equal(result.parts.length, 1);
  assert.equal(result.parts[0].width, 500);
  assert.equal(result.parts[0].quantity, 1);
  assert.equal(result.warnings.length, 4);
  // Bounding box hanya dari papan valid
  approx(result.boundingBox.length, 500);
  approx(result.boundingBox.width, 18);
  approx(result.boundingBox.height, 300);
});

test('ID duplikat: kemunculan kedua dilewati dengan peringatan', () => {
  const result = assemblyToCutParts([
    seed({ id: 'same', label: 'Pertama', width: 600, height: 400 }),
    seed({ id: 'same', label: 'Kedua', width: 100, height: 100 }),
  ]);
  assert.equal(result.parts.length, 1);
  assert.equal(result.parts[0].label, 'Pertama');
  assert.equal(result.parts[0].quantity, 1);
  assert.ok(result.warnings.some((w) => w.includes('duplikat')));
});

test('label kosong memakai fallback dan menambah peringatan', () => {
  const result = assemblyToCutParts([
    seed({ id: 'a', label: '' }),
    seed({ id: 'b', label: '   ' }),
  ]);
  assert.equal(result.groups.length, 1);
  assert.equal(result.groups[0].quantity, 2);
  assert.equal(result.parts[0].label, 'Papan 600×400');
  assert.ok(result.warnings.length >= 1);
});

test('nilai desimal diteruskan tanpa pembulatan, ID memakai p', () => {
  const result = assemblyToCutParts([
    seed({ id: 'a', width: 600.5, height: 400.25, thickness: 18.5 }),
  ]);
  assert.equal(result.parts[0].width, 600.5);
  assert.equal(result.parts[0].height, 400.25);
  assert.equal(result.parts[0].id, 'asm-600p5x400p25x18p5');
  assert.equal(result.parts[0].quantity, 1);
});

test('warna diambil dari papan pertama yang punya color', () => {
  const result = assemblyToCutParts([
    seed({ id: 'a', color: undefined }),
    seed({ id: 'b', color: '#2563EB' }),
    seed({ id: 'c', color: '#E11D48' }),
  ]);
  assert.equal(result.parts[0].color, '#2563EB');
});

test('urutan keluaran: width desc, height desc, thickness desc, label asc', () => {
  const result = assemblyToCutParts([
    seed({ id: '1', label: 'Kecil', width: 300, height: 200, thickness: 18 }),
    seed({ id: '2', label: 'Besar', width: 800, height: 400, thickness: 18 }),
    seed({ id: '3', label: 'B', width: 600, height: 400, thickness: 18 }),
    seed({ id: '4', label: 'A', width: 600, height: 400, thickness: 12 }),
    seed({ id: '5', label: 'Tinggi', width: 600, height: 500, thickness: 18 }),
  ]);
  assert.deepEqual(
    result.groups.map((g) => g.groupKey),
    [
      '800|400|18',
      '600|500|18',
      '600|400|18',
      '600|400|12',
      '300|200|18',
    ]
  );
});

test('determinisme: dua pemanggilan menghasilkan hasil identik', () => {
  const input = createPresetAssembly('cabinet').parts;
  assert.deepEqual(assemblyToCutParts(input), assemblyToCutParts(input));
});

// ---------------------------------------------------------------------------
// 5. Hasil konversi preset
// ---------------------------------------------------------------------------
test('preset desk: 6 papan → 4 grup, 6 unit', () => {
  const result = assemblyToCutParts(createPresetAssembly('desk').parts);
  assert.equal(result.groups.length, 4);
  assert.equal(
    result.parts.reduce((s, p) => s + p.quantity, 0),
    6
  );
  const byKey = new Map(result.groups.map((g) => [g.groupKey, g]));
  assert.equal(byKey.get('600|732|18')?.quantity, 2);
  assert.equal(byKey.get('1200|600|18')?.quantity, 1);
  assert.equal(byKey.get('1164|100|18')?.quantity, 2);
  assert.equal(byKey.get('1164|560|18')?.quantity, 1);
  assert.equal(byKey.get('1164|100|18')?.label, 'Apron Depan');
  assert.deepEqual(result.warnings, []);
});

test('preset chair: 8 papan → 4 grup, 8 unit', () => {
  const result = assemblyToCutParts(createPresetAssembly('chair').parts);
  assert.equal(result.groups.length, 4);
  assert.equal(
    result.parts.reduce((s, p) => s + p.quantity, 0),
    8
  );
  const byKey = new Map(result.groups.map((g) => [g.groupKey, g]));
  assert.equal(byKey.get('400|400|18')?.quantity, 1);
  assert.equal(byKey.get('40|432|40')?.quantity, 4);
  assert.equal(byKey.get('400|300|18')?.quantity, 1);
  assert.equal(byKey.get('400|300|18')?.allowRotation, false);
  assert.equal(byKey.get('320|60|18')?.quantity, 2);
});

test('preset open-shelf: 8 papan → 3 grup, 8 unit', () => {
  const result = assemblyToCutParts(createPresetAssembly('open-shelf').parts);
  assert.equal(result.groups.length, 3);
  assert.equal(
    result.parts.reduce((s, p) => s + p.quantity, 0),
    8
  );
  const byKey = new Map(result.groups.map((g) => [g.groupKey, g]));
  assert.equal(byKey.get('300|1200|18')?.quantity, 2);
  assert.equal(byKey.get('300|1200|18')?.allowRotation, false);
  assert.equal(byKey.get('764|292|18')?.quantity, 5);
  assert.equal(byKey.get('764|1164|6')?.quantity, 1);
  assert.equal(byKey.get('764|1164|6')?.allowRotation, false);
});

test('preset kabinet: 13 papan → 7 grup, 13 unit', () => {
  const result = assemblyToCutParts(createPresetAssembly('cabinet').parts);
  assert.equal(result.groups.length, 7);
  assert.equal(
    result.parts.reduce((s, p) => s + p.quantity, 0),
    13
  );
  const byKey = new Map(result.groups.map((g) => [g.groupKey, g]));
  assert.equal(byKey.get('500|1900|18')?.quantity, 2);
  assert.equal(byKey.get('764|500|18')?.quantity, 2);
  assert.equal(byKey.get('764|1864|6')?.quantity, 1);
  assert.equal(byKey.get('762|492|18')?.quantity, 2);
  assert.equal(byKey.get('397|1896|18')?.quantity, 2);
  assert.equal(byKey.get('800|100|18')?.quantity, 2);
  assert.equal(byKey.get('464|100|18')?.quantity, 2);
  // Semua pintu dan sisi terkunci
  assert.equal(byKey.get('397|1896|18')?.allowRotation, false);
  assert.equal(byKey.get('500|1900|18')?.allowRotation, false);
  assert.equal(byKey.get('764|292|18'), undefined);
});

// ---------------------------------------------------------------------------
// 6. Integrasi dengan optimizer 2D
// ---------------------------------------------------------------------------
test('semua preset dapat dioptimasi optimizer 2D dan lolos invarian', async () => {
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

  const presets: AssemblyPresetId[] = ['cabinet', 'desk', 'chair', 'open-shelf'];
  for (const presetId of presets) {
    const cutResult = assemblyToCutParts(
      createPresetAssembly(presetId).parts
    );
    const result = optimizer.runCutlistOptimization(
      stock,
      cutResult.parts,
      optimizer.DEFAULT_OPTIMIZATION_OPTIONS
    );
    assert.equal(
      result.unplacedParts.length,
      0,
      `${presetId}: ada potongan tidak muat`
    );
    assert.equal(
      result.totalPartsPlaced,
      cutResult.parts.reduce((s, p) => s + p.quantity, 0),
      `${presetId}: jumlah unit terpasang`
    );
    for (const sheet of result.sheets) {
      const invariant = optimizer.verifySheetInvariants(
        sheet.placedParts,
        sheet.stock
      );
      assert.equal(
        invariant.valid,
        true,
        `${presetId}: ${invariant.violations.join('; ')}`
      );
    }
  }
});
