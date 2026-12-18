import type { Vec3 } from '@/src/types/cabinet';
import type {
  AssemblyPart3D,
  AssemblyPresetId,
  AssemblyState,
  PresetAssemblyOptions,
} from '@/src/types/assembly';
import {
  CABINET_PART_META,
  DEFAULT_CABINET_CONFIG,
  cabinetToBoxes,
} from '../cabinet/index.ts';
import type { CabinetBox } from '@/src/types/cabinet';
import { DEFAULT_MATERIAL_ID } from './constants.ts';

type PartSeed = {
  id: string;
  label: string;
  width: number;
  height: number;
  thickness: number;
  position: Vec3;
  rotation: Vec3;
  allowRotation: boolean;
};

function materialOf(options?: PresetAssemblyOptions): string {
  return options?.materialId ?? DEFAULT_MATERIAL_ID;
}

function toParts(
  seeds: readonly PartSeed[],
  materialId: string
): AssemblyPart3D[] {
  return seeds.map((s) => ({
    id: s.id,
    label: s.label,
    width: s.width,
    height: s.height,
    thickness: s.thickness,
    position: [s.position[0], s.position[1], s.position[2]],
    rotation: [s.rotation[0], s.rotation[1], s.rotation[2]],
    materialId,
    allowRotation: s.allowRotation,
  }));
}

/**
 * Mapping CabinetBox (layout 3D kabinet) → AssemblyPart3D.
 * Aturan sesuai SPEC_FREEFORM_3D.md Bagian 5.2.
 */
function cabinetBoxToAssemblyPart(
  box: CabinetBox,
  materialId: string
): AssemblyPart3D {
  const meta = CABINET_PART_META[box.partKey];
  let label = meta.label;
  if (box.partKey === 'shelf') {
    const suffix = box.key.split('-')[1];
    label = `Rak Dalam ${suffix}`;
  }

  let width: number;
  let height: number;
  let thickness: number;
  let rotation: Vec3;

  switch (box.partKey) {
    case 'side-left':
    case 'side-right':
    case 'plinth-side-left':
    case 'plinth-side-right':
      width = box.size[2];
      height = box.size[1];
      thickness = box.size[0];
      rotation = [0, 90, 0];
      break;
    case 'top':
    case 'bottom':
    case 'shelf':
      width = box.size[0];
      height = box.size[2];
      thickness = box.size[1];
      rotation = [-90, 0, 0];
      break;
    case 'back':
    case 'door-left':
    case 'door-right':
    case 'plinth-front':
    case 'plinth-back':
      width = box.size[0];
      height = box.size[1];
      thickness = box.size[2];
      rotation = [0, 0, 0];
      break;
  }

  return {
    id: `kab-${box.key}`,
    label,
    width,
    height,
    thickness,
    position: [box.position[0], box.position[1], box.position[2]],
    rotation,
    materialId,
    allowRotation: meta.allowRotation,
  };
}

/**
 * Preset Kabinet: 13 papan dari kalkulasi kabinet parametrik default.
 * Memakai plinthMode 'flush' agar ukuran visual plinth sisi sama dengan
 * ukuran potong (D - 2T = 464 mm). plinthMode tidak memengaruhi hasil potong.
 */
function createCabinetParts(materialId: string): AssemblyPart3D[] {
  const boxes = cabinetToBoxes({
    ...DEFAULT_CABINET_CONFIG,
    plinthMode: 'flush',
  });
  return boxes.map((box) => cabinetBoxToAssemblyPart(box, materialId));
}

/** Preset Meja Kerja 1200 × 600 × 750 mm, tebal 18 mm. */
const DESK_SEEDS: readonly PartSeed[] = [
  {
    id: 'desk-top',
    label: 'Top Meja',
    width: 1200,
    height: 600,
    thickness: 18,
    position: [600, 741, 300],
    rotation: [-90, 0, 0],
    allowRotation: true,
  },
  {
    id: 'desk-leg-left',
    label: 'Kaki Panel Kiri',
    width: 600,
    height: 732,
    thickness: 18,
    position: [9, 366, 300],
    rotation: [0, 90, 0],
    allowRotation: true,
  },
  {
    id: 'desk-leg-right',
    label: 'Kaki Panel Kanan',
    width: 600,
    height: 732,
    thickness: 18,
    position: [1191, 366, 300],
    rotation: [0, 90, 0],
    allowRotation: true,
  },
  {
    id: 'desk-apron-front',
    label: 'Apron Depan',
    width: 1164,
    height: 100,
    thickness: 18,
    position: [600, 682, 591],
    rotation: [0, 0, 0],
    allowRotation: true,
  },
  {
    id: 'desk-apron-back',
    label: 'Apron Belakang',
    width: 1164,
    height: 100,
    thickness: 18,
    position: [600, 682, 9],
    rotation: [0, 0, 0],
    allowRotation: true,
  },
  {
    id: 'desk-shelf',
    label: 'Rak Bawah Meja',
    width: 1164,
    height: 560,
    thickness: 18,
    position: [600, 250, 309],
    rotation: [-90, 0, 0],
    allowRotation: true,
  },
];

/** Preset Kursi 400 × 400 × 750 mm. */
const CHAIR_SEEDS: readonly PartSeed[] = [
  {
    id: 'chair-seat',
    label: 'Dudukan',
    width: 400,
    height: 400,
    thickness: 18,
    position: [200, 441, 200],
    rotation: [-90, 0, 0],
    allowRotation: true,
  },
  {
    id: 'chair-leg-fl',
    label: 'Kaki Depan Kiri',
    width: 40,
    height: 432,
    thickness: 40,
    position: [20, 216, 20],
    rotation: [0, 0, 0],
    allowRotation: true,
  },
  {
    id: 'chair-leg-fr',
    label: 'Kaki Depan Kanan',
    width: 40,
    height: 432,
    thickness: 40,
    position: [380, 216, 20],
    rotation: [0, 0, 0],
    allowRotation: true,
  },
  {
    id: 'chair-leg-bl',
    label: 'Kaki Belakang Kiri',
    width: 40,
    height: 432,
    thickness: 40,
    position: [20, 216, 380],
    rotation: [0, 0, 0],
    allowRotation: true,
  },
  {
    id: 'chair-leg-br',
    label: 'Kaki Belakang Kanan',
    width: 40,
    height: 432,
    thickness: 40,
    position: [380, 216, 380],
    rotation: [0, 0, 0],
    allowRotation: true,
  },
  {
    id: 'chair-back',
    label: 'Sandaran Punggung',
    width: 400,
    height: 300,
    thickness: 18,
    position: [200, 600, 11],
    rotation: [0, 0, 0],
    allowRotation: false,
  },
  {
    id: 'chair-stretcher-left',
    label: 'Penguat Samping Kiri',
    width: 320,
    height: 60,
    thickness: 18,
    position: [20, 180, 200],
    rotation: [0, 90, 0],
    allowRotation: true,
  },
  {
    id: 'chair-stretcher-right',
    label: 'Penguat Samping Kanan',
    width: 320,
    height: 60,
    thickness: 18,
    position: [380, 180, 200],
    rotation: [0, 90, 0],
    allowRotation: true,
  },
];

/** Preset Rak Terbuka 800 × 1200 × 300 mm, tebal 18 mm + belakang 6 mm. */
const OPEN_SHELF_SEEDS: readonly PartSeed[] = [
  {
    id: 'shelf-side-left',
    label: 'Sisi Kiri',
    width: 300,
    height: 1200,
    thickness: 18,
    position: [9, 600, 150],
    rotation: [0, 90, 0],
    allowRotation: false,
  },
  {
    id: 'shelf-side-right',
    label: 'Sisi Kanan',
    width: 300,
    height: 1200,
    thickness: 18,
    position: [791, 600, 150],
    rotation: [0, 90, 0],
    allowRotation: false,
  },
  {
    id: 'shelf-top',
    label: 'Papan Atas',
    width: 764,
    height: 292,
    thickness: 18,
    position: [400, 1191, 153],
    rotation: [-90, 0, 0],
    allowRotation: true,
  },
  {
    id: 'shelf-bottom',
    label: 'Papan Bawah',
    width: 764,
    height: 292,
    thickness: 18,
    position: [400, 9, 153],
    rotation: [-90, 0, 0],
    allowRotation: true,
  },
  {
    id: 'shelf-1',
    label: 'Rak 1',
    width: 764,
    height: 292,
    thickness: 18,
    position: [400, 309, 153],
    rotation: [-90, 0, 0],
    allowRotation: true,
  },
  {
    id: 'shelf-2',
    label: 'Rak 2',
    width: 764,
    height: 292,
    thickness: 18,
    position: [400, 600, 153],
    rotation: [-90, 0, 0],
    allowRotation: true,
  },
  {
    id: 'shelf-3',
    label: 'Rak 3',
    width: 764,
    height: 292,
    thickness: 18,
    position: [400, 891, 153],
    rotation: [-90, 0, 0],
    allowRotation: true,
  },
  {
    id: 'shelf-back',
    label: 'Papan Belakang',
    width: 764,
    height: 1164,
    thickness: 6,
    position: [400, 600, 3],
    rotation: [0, 0, 0],
    allowRotation: false,
  },
];

/** Generator preset rakitan awal. */
export function createPresetAssembly(
  presetId: AssemblyPresetId,
  options?: PresetAssemblyOptions
): AssemblyState {
  const materialId = materialOf(options);

  switch (presetId) {
    case 'empty':
      return { name: options?.name ?? 'Rakitan Baru', parts: [] };
    case 'cabinet':
      return {
        name: options?.name ?? 'Kabinet 800×2000×500',
        parts: createCabinetParts(materialId),
      };
    case 'desk':
      return {
        name: options?.name ?? 'Meja Kerja 1200×600×750',
        parts: toParts(DESK_SEEDS, materialId),
      };
    case 'chair':
      return {
        name: options?.name ?? 'Kursi 400×400×750',
        parts: toParts(CHAIR_SEEDS, materialId),
      };
    case 'open-shelf':
      return {
        name: options?.name ?? 'Rak Terbuka 800×1200×300',
        parts: toParts(OPEN_SHELF_SEEDS, materialId),
      };
  }
}
