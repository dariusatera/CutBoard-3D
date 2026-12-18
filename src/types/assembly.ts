import type { Vec3 } from '@/src/types/cabinet';
import type { CutPart } from '@/src/types/cutlist';

/** ID template rakitan awal. */
export type AssemblyPresetId =
  | 'empty'
  | 'cabinet'
  | 'desk'
  | 'chair'
  | 'open-shelf';

/** Mode TransformControls yang aktif di kanvas 3D. */
export type GizmoMode = 'translate' | 'rotate';

/** Pilihan kelipatan snapping translasi (mm). */
export type SnapStep = 1 | 5;

/**
 * Satu papan/balok mandiri di kanvas 3D.
 * Geometri lokal: BoxGeometry(width, height, thickness).
 * - width  : sumbu lokal X (lebar bidang papan)
 * - height : sumbu lokal Y (tinggi/panjang bidang papan)
 * - thickness : sumbu lokal Z (tebal bahan)
 * Dimensi potong = width x height. Semua satuan mm; rotasi dalam derajat Euler XYZ.
 */
export interface AssemblyPart3D {
  /** ID unik papan, mis. "asm-…" atau "kab-side-left". */
  id: string;
  /** Nama komponen yang tampil di inspector, daftar, dan label 2D. */
  label: string;
  /** Lebar bidang papan sepanjang sumbu lokal X (mm). Harus > 0. */
  width: number;
  /** Tinggi bidang papan sepanjang sumbu lokal Y (mm). Harus > 0. */
  height: number;
  /** Tebal bahan sepanjang sumbu lokal Z (mm). Harus > 0. */
  thickness: number;
  /** Titik pusat papan di ruang dunia (mm). */
  position: Vec3;
  /** Rotasi Euler XYZ dalam derajat. */
  rotation: Vec3;
  /** ID material kayu (lihat src/data/cabinetMaterials.ts). */
  materialId: string;
  /** true = boleh diputar 90° oleh optimizer 2D. */
  allowRotation: boolean;
  /** Warna hex opsional; jika kosong memakai material + variasi deterministik. */
  color?: string;
}

/** Keadaan editor rakitan. */
export interface AssemblyState {
  /** Nama rakitan/proyek pratinjau 3D. */
  name: string;
  /** Daftar seluruh papan di kanvas. */
  parts: AssemblyPart3D[];
}

/** Opsi tampilan kanvas (tidak disimpan ke 2D). */
export interface AssemblyViewOptions {
  gizmoMode: GizmoMode;
  snapStep: SnapStep;
  showGrid: boolean;
  showEdges: boolean;
  /** Kamera di-reset setiap nilai ini berubah. */
  resetToken: number;
}

/** Ringkasan hasil pengelompokan sebelum menjadi CutPart. */
export interface AssemblyCutGroup {
  /** Kunci grup: `${width}|${height}|${thickness}`. */
  groupKey: string;
  width: number;
  height: number;
  thickness: number;
  quantity: number;
  allowRotation: boolean;
  label: string;
  partIds: string[];
}

/**
 * Dimensi total bounding box rakitan dalam mm.
 * Konvensi furnitur: Panjang = sumbu X, Lebar = sumbu Z, Tinggi = sumbu Y.
 */
export interface AssemblyBoundingBox {
  /** Ukuran total sepanjang sumbu X dunia (Panjang), mm. */
  length: number;
  /** Ukuran total sepanjang sumbu Z dunia (Lebar), mm. */
  width: number;
  /** Ukuran total sepanjang sumbu Y dunia (Tinggi), mm. */
  height: number;
  /** Titik sudut minimum (mm). */
  min: Vec3;
  /** Titik sudut maksimum (mm). */
  max: Vec3;
}

/** Hasil konversi rakitan ke daftar potong. */
export interface AssemblyCutResult {
  parts: CutPart[];
  groups: AssemblyCutGroup[];
  warnings: string[];
  /** Dimensi total rakitan (Panjang x Lebar x Tinggi) dari papan valid. */
  boundingBox: AssemblyBoundingBox;
}

/** Pilihan opsi untuk createPresetAssembly. */
export interface PresetAssemblyOptions {
  materialId?: string;
  name?: string;
}
