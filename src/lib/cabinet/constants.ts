import type {
  CabinetConfig,
  CabinetPartKey,
  CabinetViewOptions,
  DoorType,
  PlinthMode,
  TopBottomType,
} from '@/src/types/cabinet';

/** Toleransi floating-point untuk perbandingan dimensi (mm). Sama dengan optimizer 2D. */
export const EPS = 1e-6;

/** Toleransi pemasangan rak dalam (mm): total kelonggaran lebar & kedalaman. */
export const SHELF_TOLERANCE_MM = 2;

/** Batas nilai parameter kabinet. */
export const CABINET_LIMITS = {
  minShelfCount: 0,
  maxShelfCount: 5,
} as const;

export const TOP_BOTTOM_TYPES: readonly TopBottomType[] = ['inset', 'overlay'];
export const DOOR_TYPES: readonly DoorType[] = ['none', 'single', 'double'];
export const PLINTH_MODES: readonly PlinthMode[] = ['flush', 'recessed'];

/** Konfigurasi default kabinet (sesuai SPEC_3D.md Bagian 3.2). */
export const DEFAULT_CABINET_CONFIG: CabinetConfig = {
  width: 800,
  height: 2000,
  depth: 500,
  boardThickness: 18,
  backPanelThickness: 6,
  topBottomType: 'inset',
  shelfCount: 2,
  doorType: 'double',
  doorGap: 2,
  hasPlinth: true,
  plinthHeight: 100,
  plinthMode: 'recessed',
  plinthRecess: 50,
};

/** Opsi tampilan 3D default. */
export const DEFAULT_CABINET_VIEW_OPTIONS: CabinetViewOptions = {
  doorsOpen: false,
  exploded: false,
  materialId: 'plywood-meranti',
  showBackPanel: true,
};

/** Metadata tetap per kunci komponen: ID potong, label, arah serat, warna. */
export interface CabinetPartMeta {
  partId: string;
  label: string;
  allowRotation: boolean;
  color: string;
}

export const CABINET_PART_META: Record<CabinetPartKey, CabinetPartMeta> = {
  'side-left': {
    partId: 'cab-sisi-kiri',
    label: 'Sisi Kiri Kabinet',
    allowRotation: false,
    color: '#2563EB',
  },
  'side-right': {
    partId: 'cab-sisi-kanan',
    label: 'Sisi Kanan Kabinet',
    allowRotation: false,
    color: '#2563EB',
  },
  'top': {
    partId: 'cab-atas',
    label: 'Papan Atas',
    allowRotation: true,
    color: '#0D9488',
  },
  'bottom': {
    partId: 'cab-bawah',
    label: 'Papan Bawah',
    allowRotation: true,
    color: '#0D9488',
  },
  'back': {
    partId: 'cab-belakang',
    label: 'Papan Belakang',
    allowRotation: false,
    color: '#64748B',
  },
  'shelf': {
    partId: 'cab-rak',
    label: 'Rak Dalam',
    allowRotation: true,
    color: '#D97706',
  },
  'door-left': {
    partId: 'cab-pintu-kiri',
    label: 'Pintu Kiri',
    allowRotation: false,
    color: '#E11D48',
  },
  'door-right': {
    partId: 'cab-pintu-kanan',
    label: 'Pintu Kanan',
    allowRotation: false,
    color: '#E11D48',
  },
  'plinth-front': {
    partId: 'cab-plinth-depan',
    label: 'Plinth Depan',
    allowRotation: false,
    color: '#059669',
  },
  'plinth-back': {
    partId: 'cab-plinth-belakang',
    label: 'Plinth Belakang',
    allowRotation: false,
    color: '#059669',
  },
  'plinth-side-left': {
    partId: 'cab-plinth-kiri',
    label: 'Plinth Sisi Kiri',
    allowRotation: true,
    color: '#059669',
  },
  'plinth-side-right': {
    partId: 'cab-plinth-kanan',
    label: 'Plinth Sisi Kanan',
    allowRotation: true,
    color: '#059669',
  },
};
