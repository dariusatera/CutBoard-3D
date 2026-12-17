/**
 * Kontrak tipe data untuk Parametric Cabinet 3D Builder (lihat SPEC_3D.md).
 * Semua dimensi dalam milimeter (mm). Modul ini murni tipe: tanpa React/DOM.
 */

/**
 * Tipe konstruksi posisi papan atas & bawah terhadap papan samping.
 * - 'inset'   : atap & alas masuk DI ANTARA sisi kiri/kanan.
 * - 'overlay' : atap & alas menutup DI ATAS dan DI BAWAH sisi kiri/kanan.
 */
export type TopBottomType = 'inset' | 'overlay';

/** Jenis pintu depan kabinet. */
export type DoorType = 'none' | 'single' | 'double';

/** Posisi rel plinth (kaki) pada tampilan 3D. Hanya visual, tidak mengubah potongan. */
export type PlinthMode = 'flush' | 'recessed';

/**
 * Konfigurasi kabinet parametrik. Semua dimensi dalam milimeter (mm).
 */
export interface CabinetConfig {
  /** Lebar luar kabinet (sumbu X), mm. Harus > 0. */
  width: number;
  /** Tinggi luar kabinet (sumbu Y), mm. Termasuk plinth jika hasPlinth = true. Harus > 0. */
  height: number;
  /** Kedalaman luar kabinet (sumbu Z), mm. Harus > 0. */
  depth: number;
  /** Tebal triplek utama untuk sisi, atap, alas, rak, pintu, plinth. Default 18. */
  boardThickness: number;
  /** Tebal papan belakang. Default 6. */
  backPanelThickness: number;
  /** Tipe konstruksi papan atas & bawah. Default 'inset'. */
  topBottomType: TopBottomType;
  /** Jumlah rak dalam. Bilangan bulat 0–5. Default 2. */
  shelfCount: number;
  /** Tipe pintu. Default 'double'. */
  doorType: DoorType;
  /** Celah pintu (ke tepi kabinet, ke plinth, dan antar daun pintu). Default 2. */
  doorGap: number;
  /** Apakah kabinet memiliki plinth/kaki. Default true. */
  hasPlinth: boolean;
  /** Tinggi plinth, mm. Dipakai jika hasPlinth = true. Default 100. */
  plinthHeight: number;
  /** Opsi tampilan plinth (hanya visual 3D, tidak mengubah rumus potong). Default 'recessed'. */
  plinthMode: PlinthMode;
  /** Kedalaman reses plinth jika plinthMode = 'recessed'. Default 50 mm. */
  plinthRecess: number;
}

/** Kunci unik jenis komponen kabinet. */
export type CabinetPartKey =
  | 'side-left'
  | 'side-right'
  | 'top'
  | 'bottom'
  | 'back'
  | 'shelf'
  | 'door-left'
  | 'door-right'
  | 'plinth-front'
  | 'plinth-back'
  | 'plinth-side-left'
  | 'plinth-side-right';

/** Jenis bahan papan. */
export type CabinetBoardKind = 'main' | 'back';

/**
 * Satu jenis komponen papan hasil pemecahan kabinet (belum diekspansi quantity).
 */
export interface CabinetComponent {
  /** Kunci unik komponen, mis. 'side-left'. */
  key: CabinetPartKey;
  /** ID deterministik untuk CutPart, mis. 'cab-sisi-kiri'. */
  partId: string;
  /** Nama komponen berbahasa Indonesia untuk label CutPart. */
  label: string;
  /** Jenis bahan: papan utama (boardThickness) atau papan belakang (backPanelThickness). */
  boardKind: CabinetBoardKind;
  /** Lebar potong (mm) sebelum rotasi. */
  width: number;
  /** Tinggi potong (mm) sebelum rotasi. */
  height: number;
  /** Jumlah unit. */
  quantity: number;
  /** true = boleh diputar 90° di optimizer 2D; false = arah serat terkunci. */
  allowRotation: boolean;
  /** Warna hex opsional (deterministik dari palet). */
  color?: string;
}

/** Hasil validasi konfigurasi kabinet. */
export interface CabinetValidationResult {
  valid: boolean;
  errors: string[];
}

/** Koordinat 3D dalam mm. */
export type Vec3 = [number, number, number];

/**
 * Satu papan dalam ruang 3D (dipakai untuk render mesh).
 * x,y,z = titik pusat papan; w,h,d = ukuran penuh sepanjang X,Y,Z (mm).
 */
export interface CabinetBox {
  key: CabinetPartKey | `${CabinetPartKey}-${number}`;
  partKey: CabinetPartKey;
  /** Posisi pusat papan: X (kiri→kanan), Y (bawah→atas), Z (belakang→depan). */
  position: Vec3;
  /** Ukuran papan: [lebar X, tinggi Y, tebal/kedalaman Z]. */
  size: Vec3;
  /** true jika komponen adalah bagian plinth. */
  isPlinth: boolean;
  /** true jika komponen adalah papan belakang. */
  isBack: boolean;
}

/** Preset material/tekstur kayu prosedural untuk tampilan 3D. */
export interface CabinetMaterialPreset {
  id: string;
  label: string;
  /** Warna dasar hex untuk material MeshStandardMaterial. */
  baseColor: string;
  /** Warna urat kayu kedua untuk tekstur prosedural. */
  grainColor: string;
  /** Kekasaran permukaan 0–1. */
  roughness: number;
  /** Tingkat kilap logam 0–1 (0 untuk kayu). */
  metalness: number;
}

export interface CabinetViewOptions {
  /** Pintu sedang terbuka (animasi engsel). */
  doorsOpen: boolean;
  /** Mode exploded view. */
  exploded: boolean;
  /** Material aktif. */
  materialId: string;
  /** Menampilkan papan belakang. */
  showBackPanel: boolean;
}
