/**
 * Satuan tampilan opsional untuk UI.
 * Kalkulasi internal tetap selalu menggunakan milimeter (mm).
 */
export type DisplayUnit = 'mm' | 'cm';

/**
 * Representasi dasar persegi panjang 2D dalam koordinat SVG (mm).
 */
export interface Rect2D {
  /** Koordinat X pojok kiri-atas dari origin papan (mm). */
  x: number;
  /** Koordinat Y pojok kiri-atas dari origin papan (mm). */
  y: number;
  /** Lebar aktual sepanjang sumbu X (mm). */
  width: number;
  /** Tinggi/panjang aktual sepanjang sumbu Y (mm). */
  height: number;
}

/**
 * Spesifikasi bahan baku lembaran utuh (mis. triplek 1220 x 2440 mm).
 */
export interface StockSheet {
  id: string;
  /** Nama material, mis. "Plywood 18mm". */
  name: string;
  /** Lebar total papan utuh (mm). Harus > 0. */
  width: number;
  /** Panjang/tinggi total papan utuh (mm). Harus > 0. */
  height: number;
  /** Ketebalan mata gergaji / jarak potong antar potongan (mm). Harus >= 0. */
  kerf: number;
  /** Batas potong pinggiran (trim) di keempat sisi papan (mm). Harus >= 0. */
  edgeTrim: number;
  /** Harga opsional per lembar untuk estimasi nilai material terpakai/sisa. */
  pricePerSheet?: number;
}

/**
 * Definisi item potongan yang diminta pengguna (sebelum ekspansi quantity).
 */
export interface CutPart {
  id: string;
  /** Nama/kode komponen, mis. "Pintu Kabinet A". */
  label: string;
  /** Lebar potongan yang diinginkan (mm). Harus > 0. */
  width: number;
  /** Panjang/tinggi potongan yang diinginkan (mm). Harus > 0. */
  height: number;
  /** Jumlah unit potongan yang dibutuhkan. Integer >= 1. */
  quantity: number;
  /**
   * Jika `false`, orientasi dikunci mengikuti arah serat material.
   * Jika `true`, algoritma boleh memutar potongan 90 derajat.
   */
  allowRotation: boolean;
  /** Warna identifikasi opsional (hex) agar konsisten di daftar & SVG. */
  color?: string;
}

/**
 * Potongan individual yang sudah berhasil ditempatkan pada suatu lembar papan.
 * Nilai `width` dan `height` mencerminkan dimensi AKTUAL setelah rotasi (jika diputar).
 */
export interface PlacedPart extends Rect2D {
  /** ID unik per unit hasil ekspansi quantity (mis. "part-1#2"). */
  instanceId: string;
  /** Referensi ke `CutPart.id` asal. */
  partId: string;
  /** Label yang ditampilkan di dalam kotak SVG. */
  label: string;
  /** Indeks lembar papan tempat potongan berada (berbasis 0). */
  sheetIndex: number;
  /** `true` jika potongan diputar 90 derajat dari dimensi input aslinya. */
  rotated: boolean;
  /** Dimensi asli sebelum rotasi untuk keperluan tooltip & label cetak. */
  originalWidth: number;
  originalHeight: number;
  /** Warna render pada SVG. */
  color: string;
}

/**
 * Area kosong tersisa pada papan setelah penempatan potongan (sisa/waste).
 */
export interface WasteRect extends Rect2D {
  id: string;
  /** Luas area sisa dalam mm^2 (width * height). */
  area: number;
  /**
   * Menandai apakah sisa cukup besar untuk disimpan sebagai bahan cadangan
   * berdasarkan ambang batas minimum dimensi.
   */
  isUsableRemnant: boolean;
}

/**
 * Alasan kegagalan penempatan sebuah potongan.
 */
export type UnplacedReason =
  | 'EXCEEDS_USABLE_SHEET_DIMENSIONS'
  | 'INVALID_DIMENSIONS';

/**
 * Potongan yang tidak dapat ditempatkan di papan mana pun.
 */
export interface UnplacedPart {
  partId: string;
  label: string;
  width: number;
  height: number;
  quantity: number;
  allowRotation: boolean;
  reason: UnplacedReason;
}

/**
 * Hasil tata letak untuk satu lembar papan utuh.
 */
export interface SheetLayout {
  /** Indeks papan berbasis 0 (0 = Lembar #1). */
  sheetIndex: number;
  /** Snapshot konfigurasi papan yang digunakan. */
  stock: StockSheet;
  /** Lebar bersih setelah dikurangi edgeTrim kiri & kanan (mm). */
  usableWidth: number;
  /** Tinggi bersih setelah dikurangi edgeTrim atas & bawah (mm). */
  usableHeight: number;
  /** Daftar seluruh potongan yang ditempatkan di lembar ini. */
  placedParts: PlacedPart[];
  /** Daftar seluruh area sisa untuk dirender dengan pola arsiran SVG. */
  wasteRects: WasteRect[];
  /** Total luas potongan terpakai pada lembar ini (mm^2). */
  usedArea: number;
  /** Total luas sisa (termasuk trim & kerf) pada lembar ini (mm^2). */
  wasteArea: number;
  /** Persentase efisiensi lembar ini terhadap luas papan utuh (0 - 100). */
  efficiencyPercent: number;
}

/**
 * Opsi konfigurasi heuristik untuk mesin 2D guillotine packing.
 */
export interface OptimizationOptions {
  /** Strategi pemilihan area kosong terbaik. */
  heuristic: 'BEST_SHORT_SIDE_FIT' | 'BEST_AREA_FIT';
  /** Aturan pembelahan sisa ruang setelah satu potongan ditempatkan. */
  splitRule:
    | 'MAXIMIZE_SINGLE_REMNANT'
    | 'SHORTER_LEFTOVER_AXIS'
    | 'LONGER_LEFTOVER_AXIS';
  /** Batas dimensi minimal (mm) agar WasteRect ditandai sebagai `isUsableRemnant`. */
  minRemnantSizeMm: number;
}

/**
 * Output akhir dari proses optimasi lintas seluruh lembaran papan.
 */
export interface OptimizationResult {
  /** Daftar seluruh lembar papan terpakai beserta koordinat potongannya. */
  sheets: SheetLayout[];
  /** Daftar potongan yang gagal ditempatkan (tidak boleh memicu crash). */
  unplacedParts: UnplacedPart[];
  /** Total lembar papan baku yang dibutuhkan. */
  totalSheetsUsed: number;
  /** Total unit potongan yang diminta (hasil penjumlahan seluruh quantity). */
  totalPartsRequested: number;
  /** Total unit potongan yang berhasil ditempatkan. */
  totalPartsPlaced: number;
  /** Total luas seluruh papan baku terpakai (mm^2). */
  totalStockArea: number;
  /** Total luas seluruh potongan yang berhasil ditempatkan (mm^2). */
  totalUsedArea: number;
  /** Total luas bahan terbuang termasuk kerf & edge trim (mm^2). */
  totalWasteArea: number;
  /** Persentase efisiensi keseluruhan: (totalUsedArea / totalStockArea) * 100. */
  overallEfficiencyPercent: number;
  /** Persentase sisa bahan keseluruhan: 100 - overallEfficiencyPercent. */
  overallWastePercent: number;
  /** Estimasi total biaya papan (terisi jika `pricePerSheet` disediakan). */
  estimatedTotalCost?: number;
  /** Durasi eksekusi kalkulasi algoritma dalam milidetik (ms). */
  computationTimeMs: number;
}

/**
 * Struktur state tersimpan pada localStorage & preset proyek.
 */
export interface CutlistProjectState {
  version: number;
  projectName: string;
  displayUnit: DisplayUnit;
  stock: StockSheet;
  parts: CutPart[];
  options: OptimizationOptions;
}
