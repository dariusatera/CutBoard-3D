import type { AssemblyPresetId, SnapStep } from '@/src/types/assembly';

/** Toleransi floating-point (mm). Sama dengan optimizer 2D & kabinet. */
export const EPS = 1e-6;

/** Material default untuk papan baru dan preset. */
export const DEFAULT_MATERIAL_ID = 'plywood-meranti';

/** Ukuran default papan baru (dipakai aksi "Tambah Papan"). */
export const DEFAULT_NEW_PART_SIZE = {
  width: 400,
  height: 600,
  thickness: 18,
} as const;

/** Pilihan kelipatan snapping translasi (mm). */
export const SNAP_STEPS: readonly SnapStep[] = [1, 5];

/** Snapping rotasi gizmo (derajat): kelipatan 90°. */
export const ROTATION_SNAP_DEG = 90;

/** Daftar template awal. */
export const ASSEMBLY_PRESETS: ReadonlyArray<{
  id: AssemblyPresetId;
  label: string;
  description: string;
}> = [
  {
    id: 'empty',
    label: 'Kanvas Kosong',
    description: 'Mulai dari nol tanpa papan.',
  },
  {
    id: 'cabinet',
    label: 'Kabinet',
    description: 'Kabinet 800 × 2000 × 500 mm · 13 papan.',
  },
  {
    id: 'desk',
    label: 'Meja',
    description: 'Meja kerja 1200 × 600 × 750 mm · 6 papan.',
  },
  {
    id: 'chair',
    label: 'Kursi',
    description: 'Kursi 400 × 400 × 750 mm · 8 papan.',
  },
  {
    id: 'open-shelf',
    label: 'Rak Terbuka',
    description: 'Rak 800 × 1200 × 300 mm · 8 papan.',
  },
];
