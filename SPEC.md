# SPEC.md — Material Cutlist Optimizer

---

## 1. Gambaran Proyek & Struktur Folder

### 1.1 Ringkasan Proyek
**Material Cutlist Optimizer** adalah aplikasi web *100% client-side* (tanpa API eksternal dan tanpa database backend) untuk menghitung dan memvisualisasikan pola potong optimal pada material lembaran (triplek, MDF, kaca, pelat logam) menggunakan algoritma *2D Guillotine Bin-Packing*.

### 1.2 Stack & Batasan Arsitektur
* **Framework:** Next.js (App Router) + React + TypeScript (`strict: true`)
* **Styling:** Tailwind CSS (termasuk dukungan `@media print` untuk ekspor cetak/PDF)
* **Visualisasi:** Native SVG (`<svg>` dengan `viewBox` berbasis koordinat real dalam milimeter)
* **Persistensi:** `localStorage` browser + preset proyek bawaan (*in-memory demo data*)
* **Prinsip Modularitas:**
  * **Pure Computation Layer (`src/lib/optimizer/`):** Seluruh algoritma packing dan kalkulasi geometri ditulis dalam TypeScript murni tanpa ketergantungan React atau DOM agar deterministik dan mudah diuji (*unit-testable*).
  * **Strict Data Contracts (`src/types/`):** Satu sumber kebenaran (*single source of truth*) antara form input, mesin optimasi, dan renderer SVG.
  * **Client Boundary Minimal (`src/app/`):** `page.tsx` bertindak sebagai *entry shell*, sementara seluruh state interaktif dikelola di *Client Components* terisolasi.

### 1.3 Struktur Folder Next.js (App Router)

```text
material-cutlist-optimizer/
├── SPEC.md
├── package.json
├── tsconfig.json
├── next.config.ts
└── src/
    ├── app/
    │   ├── layout.tsx                  # Root layout, metadata, & font setup
    │   ├── globals.css                 # Tailwind directives & aturan @media print
    │   └── page.tsx                    # Entry page utama (merender CutlistWorkspace)
    │
    ├── types/
    │   └── cutlist.ts                  # Seluruh interface & type contract aplikasi
    │
    ├── lib/
    │   ├── optimizer/
    │   │   ├── index.ts                # Public entry point (runCutlistOptimization)
    │   │   ├── guillotine.ts           # Core 2D guillotine bin-packing algorithm
    │   │   ├── geometry.ts             # Helper rotasi, overlap check, split free-rect
    │   │   └── validator.ts            # Validasi dimensi papan, kerf, trim, & parts
    │   ├── storage.ts                  # Abstraksi baca/tulis & migrasi localStorage
    │   └── formatters.ts               # Konversi tampilan unit (mm/cm) & format persentase
    │
    ├── data/
    │   └── presets.ts                  # Data proyek contoh (mis. Rak Buku, Kabinet Dapur)
    │
    ├── hooks/
    │   └── useCutlistState.ts          # State management input, preset, & auto-save lokal
    │
    └── components/
        ├── workspace/
        │   └── CutlistWorkspace.tsx    # Orchestrator utama (2-kolom desktop, stacked mobile)
        ├── inputs/
        │   ├── StockSheetForm.tsx      # Form ukuran bahan baku, kerf, & edge trim
        │   ├── CutPartList.tsx         # Daftar CRUD potongan + toggle kunci rotasi
        │   └── PresetToolbar.tsx       # Tombol Muat Data Contoh, Reset, & Cetak PDF
        ├── visualizer/
        │   ├── SheetCanvasSvg.tsx      # Renderer SVG 1 lembar papan (parts + arsiran sisa)
        │   ├── SheetPaginator.tsx      # Navigasi antar lembar jika hasil > 1 papan
        │   └── PartTooltip.tsx         # Info dimensi & status rotasi saat hover potongan
        ├── summary/
        │   ├── EfficiencyMetrics.tsx   # Kartu KPI (% terpakai, % sisa, total lembar)
        │   ├── UnplacedAlert.tsx       # Peringatan potongan yang melebihi ukuran papan
        │   └── CutTableSummary.tsx     # Tabel rekap potongan & daftar sisa (remnants)
        └── ui/                         # Primitif UI reusable (Button, Input, Badge, Card)
```

---

## 2. Definisi Tipe Data (TypeScript Interfaces)

### 2.1 Konvensi Satuan & Sistem Koordinat
1. **Satuan Internal Tunggal:** Seluruh nilai dimensi (`width`, `height`, `kerf`, `edgeTrim`, `x`, `y`) disimpan secara ketat dalam **milimeter (`mm`)** untuk mencegah kesalahan pembulatan pecahan.
2. **Origin Koordinat:** Titik `(0, 0)` berada di **pojok kiri-atas** papan utuh (mengikuti sistem koordinat standar SVG). Sumbu `X` mengarah ke kanan (`width`), sumbu `Y` mengarah ke bawah (`height`).
3. **Aturan Area Efektif:** Area potong bersih pada setiap papan dibatasi oleh `edgeTrim` di keempat sisi:
   * `usableWidth = stock.width - (2 * stock.edgeTrim)`
   * `usableHeight = stock.height - (2 * stock.edgeTrim)`

### 2.2 Kontrak Tipe Data (`src/types/cutlist.ts`)

```ts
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
  splitRule: 'SHORTER_LEFTOVER_AXIS' | 'LONGER_LEFTOVER_AXIS';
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
```

### 2.3 Invarian Kontrak Data (Aturan Wajib Implementasi)
* **Anti-Overlap:** Pada satu `SheetLayout`, tidak boleh ada dua `PlacedPart` yang saling beririsan, dan setiap batas potong bersebelahan wajib menyisakan jarak minimal sebesar `stock.kerf`.
* **Batas Geometri:** Untuk setiap `PlacedPart`, wajib memenuhi:
  * `x >= stock.edgeTrim` dan `y >= stock.edgeTrim`
  * `x + width <= stock.width - stock.edgeTrim` dan `y + height <= stock.height - stock.edgeTrim`
* **Konsistensi Luas:** `efficiencyPercent` selalu dihitung terhadap **luas papan utuh (`stock.width * stock.height`)**, sehingga kerugian luas akibat `edgeTrim` dan `kerf` otomatis tercermin secara jujur di dalam `wasteArea`.

---

## 3. Spesifikasi Algoritma 2D Guillotine Bin Packing

### 3.1 Konstanta, Presisi & Pembagian Modul
1. **Toleransi Floating-Point:** Definisikan `const EPS = 1e-6;` untuk seluruh perbandingan batas dimensi (`mm`) dan penolakan *sliver* akibat galat aritmetika IEEE 754 (mis. `0.0000000001`). **Jangan** membulatkan koordinat `x, y, width, height` dengan `Math.floor` atau `Math.round` selama proses *packing*, agar input desimal (mis. `kerf = 3.2` atau lebar `12.5`) tetap akurat.
2. **Pembagian Tanggung Jawab Modul (`src/lib/optimizer/`):**
   * `validator.ts` — Validasi `StockSheet`, deteksi `UnplacedPart`, dan kalkulasi area bersih papan.
   * `geometry.ts` — Pembuatan *free rect* awal, evaluasi skor orientasi/rotasi, pembelahan *guillotine split* dengan `kerf`, dan fungsi verifikasi invarian *anti-overlap*.
   * `guillotine.ts` — Ekspansi `quantity`, *sorting* deterministik, iterasi *multi-sheet*, dan pembentukan `SheetLayout`.
   * `index.ts` — *Entry point* publik `runCutlistOptimization(stock, parts, options)` yang mengagregasi metrik akhir menjadi `OptimizationResult` beserta pengukuran `computationTimeMs`.
3. **Default Warna Potongan:** Jika `CutPart.color` tidak diisi, assign warna secara deterministik berdasarkan indeks item menggunakan palet hex tetap (mis. 12 warna kontras tinggi dengan `index % palette.length`) agar warna identik untuk semua unit dari `partId` yang sama.
4. **Sifat Eksekusi:** Seluruh algoritma wajib berjalan secara **iteratif** (tanpa rekursi) agar aman untuk ratusan hingga ribuan unit potongan dan terhindar dari *stack overflow*.

---

### 3.2 Tahap 1 — Validasi Input & Kalkulasi Area Bersih (`validator.ts`)

1. **Validasi `StockSheet` (`validateStockSheet`):**
   Kembalikan `{ valid: boolean; errors: string[] }` dengan aturan:
   * `stock.width`, `stock.height`, `stock.kerf`, `stock.edgeTrim` harus `Number.isFinite(...)`.
   * `stock.width > 0` dan `stock.height > 0`.
   * `stock.kerf >= 0` dan `stock.edgeTrim >= 0`.
   * `usableWidth = stock.width - 2 * stock.edgeTrim` wajib `> EPS`.
   * `usableHeight = stock.height - 2 * stock.edgeTrim` wajib `> EPS`.
   * Jika `pricePerSheet !== undefined`, nilainya harus *finite* dan `>= 0`.
   * Jika `validateStockSheet` tidak valid, `runCutlistOptimization` wajib melempar `Error` deskriptif (UI wajib memvalidasi form sebelum memanggil optimizer).

2. **Klasifikasi Awal Setiap `CutPart`:**
   * **`totalPartsRequested`:** Jumlahkan seluruh `part.quantity` yang bernilai bilangan bulat positif (atau `Math.max(0, Math.floor(part.quantity))` untuk proteksi input UI).
   * **Cek Validitas Dimensi:**
     * Jika `!Number.isFinite(part.width) || !Number.isFinite(part.height) || part.width <= EPS || part.height <= EPS || !Number.isInteger(part.quantity) || part.quantity < 1`
       → masukkan ke `unplacedParts` dengan `reason: 'INVALID_DIMENSIONS'` dan lewati dari ekspansi.
   * **Cek Kecocokan Terhadap Papan Kosong:**
     * `fitsNormal = part.width <= usableWidth + EPS && part.height <= usableHeight + EPS`
     * `fitsRotated = part.allowRotation && part.height <= usableWidth + EPS && part.width <= usableHeight + EPS`
     * Jika `!fitsNormal && !fitsRotated`
       → masukkan ke `unplacedParts` dengan `reason: 'EXCEEDS_USABLE_SHEET_DIMENSIONS'` dan lewati dari ekspansi.
   * *Catatan penting:* Pengecekan kecocokan **tidak** menambahkan `kerf` pada tepi luar papan, karena batas potong pinggiran sudah dikurangi oleh `edgeTrim` di keempat sisi.

---

### 3.3 Tahap 2 — Ekspansi Quantity & Pengurutan Deterministik

1. **Ekspansi `quantity`:**
   Ubah setiap `CutPart` valid menjadi `part.quantity` objek internal `ExpandedPart`:
   * `instanceId`: `"${part.id}#${copyIndex}"` dengan `copyIndex` mulai dari `1` hingga `part.quantity` (sesuai contoh di Bagian 2).
   * `partId`: `part.id`
   * `label`: `part.label`
   * `originalWidth`: `part.width`
   * `originalHeight`: `part.height`
   * `allowRotation`: `part.allowRotation`
   * `color`: `part.color ?? defaultPalette[partIndex % defaultPalette.length]`
   * `area`: `part.width * part.height`
   * `maxSide`: `Math.max(part.width, part.height)`
   * `minSide`: `Math.min(part.width, part.height)`

2. **Urutan Pengurutan (Default: Area Descending + Tie-Breaker Deterministik):**
   Urutkan array `ExpandedPart[]` dengan komparator 5 tingkat berikut agar potongan besar selalu menempati ruang kontinu lebih dulu dan hasil selalu identik di setiap *re-render*:
   1. `area` **menurun** (`if (Math.abs(b.area - a.area) > EPS) return b.area - a.area`)
   2. `maxSide` **menurun** (`if (Math.abs(b.maxSide - a.maxSide) > EPS) return b.maxSide - a.maxSide`)
   3. `minSide` **menurun** (`if (Math.abs(b.minSide - a.minSide) > EPS) return b.minSide - a.minSide`)
   4. `partId` **menaik** (`const cmp = a.partId.localeCompare(b.partId); if (cmp !== 0) return cmp`)
   5. `copyIndex` **menaik** (`return a.copyIndex - b.copyIndex`)

   > Alasan pemilihan: *Largest Area First* dengan *tie-breaker* `maxSide` menjaga strip panjang tidak tertinggal di akhir ketika sisa ruang sudah terfragmentasi.

---

### 3.4 Tahap 3 — Pengecekan Kecocokan, Rotasi 90° & Skoring

Untuk satu `ExpandedPart` dan satu area kosong `freeRect = { x: fx, y: fy, width: fw, height: fh }`:

1. **Kandidat Orientasi:**
   * **Orientasi Normal (selalu diuji):**
     * `w = part.originalWidth`, `h = part.originalHeight`, `rotated = false`
     * Sah jika `w <= fw + EPS && h <= fh + EPS`
   * **Orientasi Rotasi 90° (hanya jika diizinkan & non-persegi):**
     * Syarat evaluasi: `part.allowRotation === true && Math.abs(part.originalWidth - part.originalHeight) > EPS`
     * *Tujuan pengecekan non-persegi:* Menghindari potongan persegi (`width === height`) ditandai `rotated: true` tanpa manfaat.
     * `w = part.originalHeight`, `h = part.originalWidth`, `rotated = true`
     * Sah jika `w <= fw + EPS && h <= fh + EPS`

2. **Perhitungan Skor Heuristik (makin kecil makin baik):**
   Untuk setiap kombinasi `(freeRectIndex, orientasi)` yang sah:
   * `leftoverX = fw - w`
   * `leftoverY = fh - h`
   * `shortSideFit = Math.min(leftoverX, leftoverY)`
   * `longSideFit = Math.max(leftoverX, leftoverY)`
   * `areaFit = (fw * fh) - (w * h)`

   Aturan perbandingan kandidat `A` vs kandidat terbaik saat ini `B` (menggunakan `options.heuristic`):

   | `options.heuristic` | Kunci Skor #1 | Kunci Skor #2 | Kunci Skor #3 | Tie-breaker #4 & #5 |
   |---|---|---|---|---|
   | `'BEST_SHORT_SIDE_FIT'` | `shortSideFit` min | `longSideFit` min | `rotated === false` lebih unggul | `freeRect.y` min, lalu `freeRect.x` min |
   | `'BEST_AREA_FIT'` | `areaFit` min | `shortSideFit` min | `rotated === false` lebih unggul | `freeRect.y` min, lalu `freeRect.x` min |

   * Gunakan `EPS` saat membandingkan skor numerik (`Math.abs(scoreA - scoreB) > EPS`).
   * Tie-breaker `(y min, x min)` menjaga potongan menempel rapi ke pojok kiri-atas papan sehingga praktis diikuti tukang pada *fence* mesin gergaji.
   * Tie-breaker `rotated === false` memastikan orientasi arah serat asli tetap dipertahankan jika skor kedua orientasi seri.

---

### 3.5 Tahap 4 — Aturan Guillotine Cut, Pembagian Ruang & Kalkulasi Kerf

#### 3.5.1 Prinsip Fisik Guillotine Cut & Kerf
* Setiap potongan selalu ditempatkan di **pojok kiri-atas** `(fx, fy)` dari `freeRect` terpilih:
  * Area potongan: `x ∈ [fx, fx + pw]` dan `y ∈ [fy, fy + ph]`.
* **Aturan Potongan Lurus Ujung-ke-Ujung (*Edge-to-Edge*):** Sisa area `freeRect` dibelah dengan **satu garis potong utama** dari satu tepi `freeRect` ke tepi seberangnya, lalu potongan sekunder membelah bagian yang tersisa.
* **Posisi Pengurangan `kerf`:**
  * Ketebalan mata gergaji `kerf` **selalu** berada di antara sisi potongan terpasang dan sub-persegi panjang kosong di sebelahnya/bawahnya.
  * `kerf` **tidak** pernah dikurangi pada tepi luar `freeRect` (karena tepi luar sudah merupakan batas potong sebelumnya atau `edgeTrim`).
  * Jika setelah dikurangi `kerf`, lebar atau tinggi sub-persegi panjang bernilai `<= EPS` (termasuk *sliver* tipis yang lebih kecil dari tebal mata gergaji), sub-persegi panjang tersebut **tidak** ditambahkan ke `freeRects` (otomatis terhitung ke `wasteArea`).

#### 3.5.2 Dua Opsi Pembelahan (`splitFreeRect`)

Misalkan `rawRight = fw - pw` dan `rawBottom = fh - ph`.

**Opsi A — Horizontal Split (potong horizontal penuh dulu dari kiri ke kanan)**
1. Garis potong utama horizontal selebar `fw` di `y = fy + ph` s.d. `y = fy + ph + kerf`.
2. Sub-persegi **Bawah** (`bottomRect`, lebar penuh `fw`):
   * `x = fx`
   * `y = fy + ph + kerf`
   * `width = fw`
   * `height = fh - ph - kerf`
   * Tambahkan ke `freeRects` hanya jika `width > EPS && height > EPS`.
3. Sub-persegi **Kanan** (`rightRect`, tinggi dibatasi `ph`):
   * `x = fx + pw + kerf`
   * `y = fy`
   * `width = fw - pw - kerf`
   * `height = ph`
   * Tambahkan ke `freeRects` hanya jika `width > EPS && height > EPS`.

> Catatan validitas fisik: jika `0 < rawRight <= kerf` (sisa kanan lebih tipis dari mata gergaji), **Horizontal Split** tetap sah karena potongan horizontal dilakukan lebih dulu sehingga `bottomRect` tetap memperoleh lebar penuh `fw`, sementara sisa tipis di kanan atas terbuang bersama potongan trim vertikal.

**Opsi B — Vertical Split (potong vertikal penuh dulu dari atas ke bawah)**
1. Garis potong utama vertikal setinggi `fh` di `x = fx + pw` s.d. `x = fx + pw + kerf`.
2. Sub-persegi **Kanan** (`rightRect`, tinggi penuh `fh`):
   * `x = fx + pw + kerf`
   * `y = fy`
   * `width = fw - pw - kerf`
   * `height = fh`
   * Tambahkan ke `freeRects` hanya jika `width > EPS && height > EPS`.
3. Sub-persegi **Bawah** (`bottomRect`, lebar dibatasi `pw`):
   * `x = fx`
   * `y = fy + ph + kerf`
   * `width = pw`
   * `height = fh - ph - kerf`
   * Tambahkan ke `freeRects` hanya jika `width > EPS && height > EPS`.

#### 3.5.3 Aturan Memilih Horizontal vs Vertical Split
Evaluasi berurutan:
1. **Shortcut Batas Tunggal (menghindari memotong sisa yang memang habis):**
   * Jika `rawRight <= kerf + EPS && rawBottom > kerf + EPS` → pilih **Horizontal Split** (menjaga lebar penuh `bottomRect`).
   * Else if `rawBottom <= kerf + EPS && rawRight > kerf + EPS` → pilih **Vertical Split** (menjaga tinggi penuh `rightRect`).
   * Else if `rawRight <= kerf + EPS && rawBottom <= kerf + EPS` → tidak ada sub-persegi baru (kedua sisi habis terpakai/terbuang oleh `kerf`).
2. **Evaluasi `options.splitRule` (ketika kedua sisa masih lebih besar dari `kerf`):**
   * **`'SHORTER_LEFTOVER_AXIS'` (default — memaksimalkan 1 area sisa terbesar yang utuh):**
     * Jika `rawRight <= rawBottom + EPS` → pilih **Horizontal Split**.
     * Else → pilih **Vertical Split**.
     * *Verifikasi cepat:* `fw=100, fh=100, pw=90, ph=40` (`rawRight=10 < rawBottom=60`). Horizontal Split menghasilkan `100×60 = 6000` (utuh) dan `10×40 = 400`, lebih baik daripada Vertical Split (`10×100 = 1000` dan `90×60 = 5400`).
   * **`'LONGER_LEFTOVER_AXIS'`:**
     * Jika `rawRight >= rawBottom - EPS` → pilih **Horizontal Split**.
     * Else → pilih **Vertical Split**.
3. **Catatan Penting Mengenai Penggabungan (*Coalescing*):**
   * Pada MVP, **jangan** menggabungkan (*merge*) dua `freeRect` yang bersebelahan. Setiap pembelahan diperlakukan sebagai potongan fisik nyata sehingga menambahkan kompleksitas *merging* berisiko merusak batas `kerf` dan melanggar syarat *guillotine cut*.

---

### 3.6 Tahap 5 — Alur Multi-Lembar (*First-Fit Open Sheet*)

Strategi yang digunakan adalah **First-Fit Across Open Sheets**: setiap potongan akan mencoba masuk ke papan yang sudah terbuka dari indeks terlama (`0`) ke terbaru (`openSheets.length - 1`) sebelum membuka lembar bahan baru. Keuntungannya, potongan kecil yang muncul belakangan di urutan *sorting* tetap bisa mengisi lubang sisa di Lembar #1.

1. Inisialisasi `openSheets = []`.
2. Untuk setiap `part` di array `sortedExpandedParts`:
   * Set `placed = false`.
   * Loop `sheetIndex = 0` hingga `openSheets.length - 1`:
     * Cari `(freeRectIndex, placement)` terbaik pada `openSheets[sheetIndex].freeRects` menggunakan **Tahap 3**.
     * Jika ditemukan kandidat sah:
       * Hapus `freeRect` terpilih dari `openSheets[sheetIndex].freeRects` (gunakan `.splice(freeRectIndex, 1)`).
       * Panggil `splitFreeRect(chosenFreeRect, placement.width, placement.height, stock.kerf, options.splitRule)` lalu masukkan sub-persegi hasil (0, 1, atau 2 item) kembali ke `openSheets[sheetIndex].freeRects`.
       * Tambahkan `PlacedPart` ke `openSheets[sheetIndex].placedParts`.
       * Set `placed = true`, hentikan loop lembar (`break`).
   * Jika `!placed`:
     * Buat lembar baru dengan `sheetIndex = openSheets.length`:
       ```
       freeRects = [{
         x: stock.edgeTrim,
         y: stock.edgeTrim,
         width: usableWidth,
         height: usableHeight
       }]
       placedParts = []
       ```
     * Jalankan pencarian kandidat (Tahap 3) pada lembar baru tersebut.
     * Jika sah: tempatkan, lakukan `splitFreeRect`, dan `push` lembar baru ke `openSheets`.
     * *Defensive Guard:* Jika karena alasan tak terduga tetap tidak bisa ditempatkan pada lembar kosong, catat error internal / masukkan ke `unplacedParts` dengan `reason: 'EXCEEDS_USABLE_SHEET_DIMENSIONS'` (jangan sampai terjadi *infinite loop* membuka lembar baru tanpa henti).

---

### 3.7 Tahap 6 — Finalisasi `WasteRect`, Metrik & Guard `NaN`

1. **Konversi `freeRects` menjadi `WasteRect[]` per Lembar:**
   * Untuk setiap `rect` tersisa di `openSheet.freeRects` (dengan `rect.width > EPS && rect.height > EPS`):
     * `id`: `"waste-${sheetIndex}-${idx}"`
     * `area`: `rect.width * rect.height`
     * `isUsableRemnant`: `Math.min(rect.width, rect.height) >= options.minRemnantSizeMm - EPS`
       *(Kedua sisi harus memenuhi ambang minimum agar potongan memanjang tipis seperti `2000 × 15 mm` tidak dianggap bahan cadangan layak pakai.)*
   * Urutkan `wasteRects` berdasarkan `area` **menurun** agar tabel sisa di UI menampilkan bahan cadangan terbesar lebih dulu.

2. **Kalkulasi Metrik Per Lembar (`SheetLayout`):**
   * `stockArea = stock.width * stock.height`
   * `usedArea = sum(p.width * p.height for p in placedParts)`
   * `wasteArea = Math.max(0, stockArea - usedArea)`
   * `efficiencyPercent = stockArea > 0 ? (usedArea / stockArea) * 100 : 0`
   * **Catatan Rekonsiliasi Luas (Wajib Dipahami untuk Unit Test):**
     Nilai `sum(wasteRects.area) + usedArea` dapat **lebih kecil** dari `stockArea`. Selisihnya merupakan jumlah pasti dari:
     * Area pinggiran `edgeTrim`: `stockArea - (usableWidth * usableHeight)`
     * Area jalur mata gergaji (`kerf`) dan *sliver* tipis (`<= kerf`) yang dibuang saat `splitFreeRect`.

3. **Kalkulasi Metrik Global (`OptimizationResult`):**
   * `totalSheetsUsed = sheets.length`
   * `totalPartsPlaced = sum(sheet.placedParts.length for sheet in sheets)`
   * `totalStockArea = totalSheetsUsed * (stock.width * stock.height)`
   * `totalUsedArea = sum(sheet.usedArea for sheet in sheets)`
   * `totalWasteArea = Math.max(0, totalStockArea - totalUsedArea)`
   * Guard pembagian nol (kasus input kosong atau seluruh potongan gagal ditempatkan):
     * `overallEfficiencyPercent = totalStockArea > 0 ? (totalUsedArea / totalStockArea) * 100 : 0`
     * `overallWastePercent = totalStockArea > 0 ? Math.max(0, 100 - overallEfficiencyPercent) : 0`
   * `estimatedTotalCost = stock.pricePerSheet !== undefined ? totalSheetsUsed * stock.pricePerSheet : undefined`
   * `computationTimeMs`: dihitung memakai `(typeof performance !== 'undefined' ? performance.now() : Date.now())` sejak awal `runCutlistOptimization` hingga objek hasil selesai dibentuk.

---

### 3.8 Pseudocode Referensi Lengkap

```text
FUNCTION splitFreeRect(free, pw, ph, kerf, splitRule):
    rawRight  = free.width - pw
    rawBottom = free.height - ph

    IF rawRight <= kerf + EPS AND rawBottom > kerf + EPS:
        splitHorizontal = true
    ELSE IF rawBottom <= kerf + EPS AND rawRight > kerf + EPS:
        splitHorizontal = false
    ELSE IF rawRight <= kerf + EPS AND rawBottom <= kerf + EPS:
        RETURN []
    ELSE IF splitRule == 'SHORTER_LEFTOVER_AXIS':
        splitHorizontal = (rawRight <= rawBottom + EPS)
    ELSE: // 'LONGER_LEFTOVER_AXIS'
        splitHorizontal = (rawRight >= rawBottom - EPS)

    result = []
    IF splitHorizontal:
        bottomRect = { x: free.x, y: free.y + ph + kerf, width: free.width, height: free.height - ph - kerf }
        rightRect  = { x: free.x + pw + kerf, y: free.y, width: free.width - pw - kerf, height: ph }
        IF bottomRect.width > EPS AND bottomRect.height > EPS: PUSH bottomRect TO result
        IF rightRect.width > EPS  AND rightRect.height > EPS:  PUSH rightRect TO result
    ELSE:
        rightRect  = { x: free.x + pw + kerf, y: free.y, width: free.width - pw - kerf, height: free.height }
        bottomRect = { x: free.x, y: free.y + ph + kerf, width: pw, height: free.height - ph - kerf }
        IF rightRect.width > EPS  AND rightRect.height > EPS:  PUSH rightRect TO result
        IF bottomRect.width > EPS AND bottomRect.height > EPS: PUSH bottomRect TO result

    RETURN result


FUNCTION findBestPlacement(part, freeRects, heuristic):
    best = NULL
    FOR idx = 0 TO freeRects.length - 1:
        free = freeRects[idx]
        candidates = [{ w: part.originalWidth, h: part.originalHeight, rotated: false }]
        IF part.allowRotation AND ABS(part.originalWidth - part.originalHeight) > EPS:
            PUSH { w: part.originalHeight, h: part.originalWidth, rotated: true } TO candidates

        FOR EACH cand IN candidates:
            IF cand.w > free.width + EPS OR cand.h > free.height + EPS:
                CONTINUE

            leftoverX    = free.width - cand.w
            leftoverY    = free.height - cand.h
            shortSideFit = MIN(leftoverX, leftoverY)
            longSideFit  = MAX(leftoverX, leftoverY)
            areaFit      = (free.width * free.height) - (cand.w * cand.h)

            primary   = (heuristic == 'BEST_SHORT_SIDE_FIT') ? shortSideFit : areaFit
            secondary = (heuristic == 'BEST_SHORT_SIDE_FIT') ? longSideFit  : shortSideFit

            scoreObj = {
                freeRectIndex: idx,
                x: free.x,
                y: free.y,
                width: cand.w,
                height: cand.h,
                rotated: cand.rotated,
                primary: primary,
                secondary: secondary
            }

            IF best == NULL OR isBetterCandidate(scoreObj, best):
                best = scoreObj

    RETURN best


FUNCTION isBetterCandidate(a, b):
    IF ABS(a.primary - b.primary) > EPS:     RETURN a.primary < b.primary
    IF ABS(a.secondary - b.secondary) > EPS: RETURN a.secondary < b.secondary
    IF a.rotated != b.rotated:               RETURN a.rotated == false
    IF ABS(a.y - b.y) > EPS:                 RETURN a.y < b.y
    RETURN a.x < b.x
```

---

### 3.9 Matriks Edge Cases & Invarian Pengujian Wajib

#### A. Kasus Batas yang Wajib Ditangani Tanpa Bug
| Kasus Uji | Ekspektasi Hasil |
|---|---|
| `parts` kosong (`[]`) | `sheets: []`, `totalSheetsUsed: 0`, `overallEfficiencyPercent: 0`, `overallWastePercent: 0` (tanpa `NaN`). |
| `2 * stock.edgeTrim >= stock.width` atau `height` | `validateStockSheet` mengembalikan `valid: false`; optimizer melempar `Error` jelas. |
| Potongan `width <= 0`, `height <= 0`, atau `quantity` non-integer / `< 1` | Masuk `unplacedParts` dengan `reason: 'INVALID_DIMENSIONS'`, item valid lain tetap diproses. |
| Potongan tepat sebesar `usableWidth × usableHeight` dengan `kerf = 4` | Berhasil ditempatkan di Lembar #1 (karena `kerf` tidak dipotong di tepi luar), `wasteRects: []`. |
| Dua potongan berdampingan: `p1.width + kerf + p2.width === usableWidth` | Keduanya muat di baris yang sama dengan jarak tepat `kerf`. |
| Dua potongan berdampingan: `p1.width + kerf + p2.width === usableWidth + 0.1` | Tidak boleh dipaksakan satu baris (tidak overlap); `p2` pindah ke baris bawah atau lembar baru. |
| `allowRotation: false`, `part.width > usableWidth`, namun `part.height <= usableWidth && part.width <= usableHeight` | Masuk `unplacedParts` (`EXCEEDS_USABLE_SHEET_DIMENSIONS`). |
| Kondisi sama dengan `allowRotation: true` | Berhasil ditempatkan dengan `rotated: true`, `width: originalHeight`, `height: originalWidth`. |
| Potongan persegi (`width === height`) dengan `allowRotation: true` | Berhasil ditempatkan dengan `rotated: false`. |
| `kerf = 0` | Potongan saling bersentuhan tanpa jarak dan tanpa celah kosong semu. |
| Volume besar (500+ unit potongan dalam 1 proyek) | Berjalan iteratif, deterministik, dan selesai di bawah `50 ms` di browser desktop modern. |

#### B. Fungsi Verifikasi Invarian (`verifyLayoutInvariants` di `geometry.ts`)
Setiap `SheetLayout` hasil optimasi wajib lolos 3 pemeriksaan matematis berikut pada unit test:

1. **Batas Papan (Boundary Invariant):**
   Untuk setiap `p` di `sheet.placedParts`:
   * `p.x >= stock.edgeTrim - EPS`
   * `p.y >= stock.edgeTrim - EPS`
   * `p.x + p.width <= stock.width - stock.edgeTrim + EPS`
   * `p.y + p.height <= stock.height - stock.edgeTrim + EPS`
2. **Anti-Overlap & Kepatuhan Kerf (Separation Invariant):**
   Untuk setiap pasangan berbeda `(a, b)` di `sheet.placedParts`, minimal **satu** kondisi berikut wajib bernilai `true`:
   * `a.x + a.width + stock.kerf <= b.x + EPS`
   * `b.x + b.width + stock.kerf <= a.x + EPS`
   * `a.y + a.height + stock.kerf <= b.y + EPS`
   * `b.y + b.height + stock.kerf <= a.y + EPS`
3. **Konservasi Jumlah Unit:**
   * `totalPartsPlaced + sum(u.quantity for u in unplacedParts) === totalPartsRequested`
   * Semua `instanceId` di seluruh lembar bersifat **unik**.

---

## 4. Spesifikasi UI/UX & Visualisasi Denah Potong (SVG)

### 4.1 Arsitektur Layout Responsif, Toolbar & Prinsip Visual

#### 4.1.1 Pola Tata Letak (`CutlistWorkspace.tsx`)
* **Desktop (`lg` / `>= 1024px`):** Layout 2 kolom penuh tanpa *horizontal scroll*.
  * **Kolom Kiri (Panel Input):** Lebar tetap `380px–420px`, *scrollable* mandiri (`lg:max-h-[calc(100vh-4rem)] lg:overflow-y-auto`), berisi `StockSheetForm` dan `CutPartList`.
  * **Kolom Kanan (Panel Hasil & Visualisasi):** Mengisi sisa lebar (`flex-1 min-w-0`), tersusun vertikal dari atas ke bawah: `UnplacedAlert` (kondisional) → `EfficiencyMetrics` → `SheetPaginator` → `SheetCanvasSvg` → `CutTableSummary`.
* **Tablet & Mobile (`< 1024px`):** Ditumpuk vertikal (*single column stack*) dengan urutan: Header/Toolbar → Panel Input (sediakan tombol *collapse/expand* agar tidak perlu *scroll* jauh) → Ringkasan KPI → Kanvas Denah SVG → Tabel Rekap.
* **Header / `PresetToolbar.tsx`:** Berisi:
  * Input *inline* untuk `projectName` (default: `"Proyek Tanpa Nama"`).
  * *Segmented toggle* satuan tampilan `DisplayUnit`: **`mm`** | **`cm`** (mengubah tampilan label, input, SVG, tabel, dan cetakan via `src/lib/formatters.ts`; **kalkulasi internal dan state penyimpanan tetap selalu dalam `mm`** dengan rasio `1 cm = 10 mm`).
  * Tombol **`Muat Data Contoh`** (opsi preset dari `src/data/presets.ts`, mis. *Rak Buku Minimalis* dan *Kabinet Dapur*).
  * Tombol **`Reset`** (dengan konfirmasi singkat agar input user tidak terhapus tanpa sengaja).
  * Tombol aksi utama **`Cetak / Simpan PDF`** (memanggil `window.print()`).

#### 4.1.2 Prinsip Tema & Palet Warna Fungsional
Gunakan tema **terang berkonsep *workshop blueprint*** (latar putih/abu-abu sangat muda, teks gelap berkontras tinggi) agar nyaman dibaca di lingkungan bengkel yang terang sekaligus hemat tinta ketika dicetak ke PDF.

| Elemen | Warna Layar / Cetak | Catatan Kontras & Fungsi |
|---|---|---|
| Latar Workspace | `#F8FAFC` (`slate-50`) | Memisahkan kartu panel input & kanvas |
| Latar Kartu / Papan Dasar | `#FFFFFF` (`white`) | Bersih di layar maupun kertas A4 |
| Border Utama / Teks Primer | `#0F172A` (`slate-900`) | Rasio kontras tinggi untuk angka ukuran |
| Batas `edgeTrim` | `#DC2626` (`red-600`, putus-putus) | Tanda visual area pinggiran yang dipapas |
| Sisa Layak Pakai (`isUsableRemnant: true`) | Latar `#FEF3C7` + arsiran `#D97706` | Mudah dikenali tukang sebagai bahan cadangan |
| Sisa Kecil (`isUsableRemnant: false`) | Latar `#F1F5F9` + arsiran `#94A3B8` | Terbedakan jelas dari bahan cadangan |
| Indikator Jalur `kerf` | `#FCA5A5` / `#FEE2E2` (halus) | Menandai celah mata gergaji aktual |
| Kotak Potongan (`PlacedPart`) | Palet pastel deterministik + border gelap | Teks label gelap selalu terbaca (target WCAG AA) |

#### 4.1.3 State Wajib UI & Performa Interaksi
* **Auto-Compute dengan Debounce Ringan:** Jalankan `runCutlistOptimization` secara otomatis lewat `useMemo` atau *debounce* `120–150 ms` saat input berubah agar tidak membebani UI saat user mengetik angka panjang.
* **Empty State:** Saat `parts.length === 0`, kanvas SVG tidak menampilkan papan kosong yang membingungkan—tampilkan kartu ajakan dengan 2 tombol: **`+ Tambah Potongan Pertama`** dan **`Muat Data Contoh`**.
* **Validation State:** Saat `validateStockSheet` gagal, tampilkan pesan error tepat di bawah field terkait dan tampilkan placeholder aman di area hasil (jangan memicu *runtime error*).
* **Warning State (`UnplacedAlert.tsx`):** Jika `unplacedParts.length > 0`, munculkan banner peringatan di atas KPI berisi nama, dimensi, jumlah, dan alasan gagal (`Melebihi area bersih papan` atau `Dimensi tidak valid`), sambil **tetap** merender semua potongan lain yang valid.

---

### 4.2 Spesifikasi Panel Input

#### 4.2.1 Form Bahan Utama (`StockSheetForm.tsx`)
Memetakan langsung ke objek `StockSheet` dan `OptimizationOptions`:

| Field UI | Properti State | Default | Aturan Input & Validasi UI |
|---|---|---|---|
| **Preset Ukuran Cepat** | *(helper pengisi)* | `Triplek 1220 × 2440` | Dropdown opsi standar (mis. `Triplek 1220×2440 mm`, `MDF 1220×2440 mm`, `Kaca 1000×2000 mm`, `Custom`) |
| **Nama Material** | `stock.name` | `"Plywood 18mm"` | Teks bebas, tampil di header cetakan PDF |
| **Lebar Bahan (`W`)** | `stock.width` | `1220 mm` | Angka positif (`> 0`), tampil sesuai `displayUnit` |
| **Panjang / Tinggi Bahan (`H`)** | `stock.height` | `2440 mm` | Angka positif (`> 0`), tampil sesuai `displayUnit` |
| **Tebal Mata Gergaji (`Kerf`)** | `stock.kerf` | `3 mm` | Angka `>= 0`, dukung desimal (mis. `2.5`, `3.2`) |
| **Potong Pinggiran (`Edge Trim`)** | `stock.edgeTrim` | `10 mm` | Angka `>= 0`; error jika `2 * edgeTrim >= width` atau `height` |
| **Harga per Lembar (Opsional)** | `stock.pricePerSheet` | kosong / `undefined` | Angka `>= 0` (Rp); jika kosong KPI estimasi biaya disembunyikan |

* **Indikator Area Bersih (Live Preview):** Tepat di bawah field `width`/`height`/`edgeTrim`, tampilkan teks bantu kecil seperti:
  `Area potong bersih: 1200 × 2420 mm` (berubah warna merah jika `<= 0`).
* **Accordion "Pengaturan Lanjutan":** Tertutup secara default agar panel awal ringkas; berisi dropdown `options.heuristic` (`BEST_SHORT_SIDE_FIT` / `BEST_AREA_FIT`), `options.splitRule` (`SHORTER_LEFTOVER_AXIS` / `LONGER_LEFTOVER_AXIS`), dan input `options.minRemnantSizeMm` (default `150 mm`).

#### 4.2.2 Tabel Dinamis Daftar Potongan (`CutPartList.tsx`)
Menangani operasi tambah, ubah, duplikat, dan hapus untuk `CutPart[]`:

* **Kolom Tabel (Desktop):**
  1. **Warna:** Swatch kotak kecil (`12×12 px`) terikat ke `part.color` (bisa diklik untuk ganti warna).
  2. **Label:** Input teks singkat (mis. `"Pintu A"`, `"Rak"`).
  3. **Lebar (`W`):** Input numerik mengikuti `displayUnit` (tanpa spinner panah bawaan yang makan tempat).
  4. **Tinggi/Panjang (`H`):** Input numerik mengikuti `displayUnit`.
  5. **Qty:** Input bilangan bulat `>= 1` (otomatis dibulatkan / divalidasi integer).
  6. **Rotasi / Serat (`allowRotation`):** Tombol *icon-toggle* dengan `title`/`aria-label` jelas:
     * Aktif (`true`): ikon panah putar 90° (`"Boleh diputar 90°"`).
     * Terkunci (`false`): ikon gembok / garis serat (`"Kunci arah serat — tidak boleh diputar"`).
  7. **Aksi:** Tombol *Duplikat Baris* (sangat membantu untuk variasi ukuran mirip) dan tombol *Hapus*.
* **Adaptasi Mobile (`< 640px`):** Setiap baris berubah menjadi **kartu ringkas 2 baris** (Baris 1: warna + label + hapus; Baris 2: `W`, `H`, `Qty`, toggle rotasi) agar tidak terjadi *overflow* horizontal dan area sentuh minimal `40×40 px`.
* **Aturan Interaksi & Error per Baris:**
  * Tombol **`+ Tambah Potongan`** di bagian bawah tabel menambahkan baris baru dengan ID unik (`crypto.randomUUID()`), `quantity: 1`, `allowRotation: true`, warna otomatis dari palet deterministik, lalu otomatis memindahkan fokus kursor ke input `Label` baris baru.
  * Baris yang masuk ke `unplacedParts` wajib mendapat aksen border kiri merah (`border-l-4 border-red-500`) dan teks peringatan mikro di bawah barisnya (`"Melebihi ukuran bersih papan"` atau `"Ukuran/qty tidak valid"`).
  * **Sinkronisasi Sorot 2 Arah (*Cross-Highlight*):** Mengarahkan kursor (*hover*) ke satu baris di `CutPartList` menyorot semua kotak `PlacedPart` dengan `partId` yang sama pada kanvas SVG (kotak lain sedikit diredupkan ke `opacity: 0.45`).
* **Footer Ringkas Tabel:** Menampilkan `X jenis item · Y total unit` serta tombol teks `Hapus Semua`.

---

### 4.3 Spesifikasi Kanvas Denah Potong SVG

#### 4.3.1 Aturan Skalasi & Proporsi (`SheetCanvasSvg.tsx`)
Tujuan: papan berukuran apa pun (baik *portrait* `1220×2440 mm`, *landscape* `2440×1220 mm`, maupun sampel kecil `600×400 mm`) selalu tampil pas di viewport, tajam di resolusi retina maupun PDF, dan tidak pernah terdistorsi.

* **Padding Koordinat untuk Garis Ukur Eksternal:**
  * `baseSize = Math.max(stock.width, stock.height)`
  * `padTop = baseSize * 0.08` (ruang garis ukuran lebar + label `edgeTrim`)
  * `padLeft = baseSize * 0.08` (ruang garis ukuran tinggi yang diputar `-90°`)
  * `padRight = baseSize * 0.03`
  * `padBottom = baseSize * 0.03`
  * `viewBox = "${-padLeft} ${-padTop} ${stock.width + padLeft + padRight} ${stock.height + padTop + padBottom}"`
  * Wajib set `preserveAspectRatio="xMidYMid meet"`.
* **Pembatas Ukuran di Layar:**
  * Pembungkus SVG memakai `w-full max-h-[68vh]` (di layar desktop) agar seluruh lembar tetap terlihat utuh tanpa memaksa user *scroll* naik-turun untuk melihat ujung bawah papan.
  * Tambahkan kontrol ringan di toolbar atas kanvas (`SheetPaginator.tsx`):
    * **Navigasi Lembar** (jika `totalSheetsUsed > 1`): `Sebelumnya` | `Lembar 1 / N` | `Berikutnya` + tombol *mode*: **`1 Lembar`** | **`Semua Lembar`**.
    * **Toggle Tampilan:** checkbox/pil **`Jalur Kerf`**, **`Label Sisa`**, dan **`Batas Trim`**.
    * **Kontrol Zoom Layar:** `Fit`, `125%`, `175%` (mengatur lebar wrapper di dalam kontainer `overflow-auto` sehingga garis dan teks tetap vektor murni tanpa pecah).
* **Konsistensi Ketebalan Garis:**
  * Gunakan `vectorEffect="non-scaling-stroke"` pada seluruh `<rect>` batas papan, border kotak potongan, dan garis putus-putus `edgeTrim` agar ketebalan garis tetap tajam (~`1px`–`1.5px` visual) di ukuran papan apa pun dan di level zoom berapa pun.
* **Konversi Format Teks Ukuran:**
  * Jika `displayUnit === 'mm'`: tampilkan bulat atau maksimal 1 desimal jika ada pecahan (mis. `600 × 400`, `122.5 × 300`).
  * Jika `displayUnit === 'cm'`: bagi `10`, maksimal 2 desimal tanpa nol di belakang koma (mis. `60 × 40`, `12.25 × 30`).
  * Tuliskan keterangan satuan secara eksplisit sekali di sub-header kanvas (`Satuan: mm` atau `Satuan: cm`) agar tidak memenuhi ruang dalam kotak potongan.

#### 4.3.2 Urutan Layer Rendering SVG (`z-order` Bawah ke Atas)
Semua ID `<pattern>` dan `<clipPath>` **wajib** menyertakan `sheetIndex` (contoh: `id="waste-hatch-${sheetIndex}"`) agar tidak terjadi bentrok ID DOM saat mode `Semua Lembar` atau saat dicetak PDF.

1. **Layer 0 — `<defs>`:**
   * Pola arsiran diagonal 45° untuk **sisa layak pakai** (`waste-remnant-pattern-${sheetIndex}`) dan **limbah kecil** (`waste-scrap-pattern-${sheetIndex}`).
   * Gunakan `patternUnits="userSpaceOnUse"` dengan ukuran *tile* proporsional terhadap papan: `tileSize = Math.max(12, baseSize * 0.018)` supaya kepadatan arsiran seragam baik untuk triplek besar maupun kaca kecil.
   * `<clipPath id="clip-${part.instanceId}">` untuk masing-masing `PlacedPart` dan `WasteRect` agar teks tidak mungkin meluber keluar kotak.
2. **Layer 1 — Dasar Papan Utuh (`Stock Sheet`):**
   * `<rect x="0" y="0" width={stock.width} height={stock.height} fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />`.
3. **Layer 2 — Indikator `edgeTrim` & Latar Jalur `kerf`:**
   * Jika `stock.edgeTrim > 0` dan toggle `Batas Trim` aktif: gambar area buangan pinggiran (4 strip antara tepi `0` sampai `edgeTrim`, isi `#FEF2F2` tipis) dan garis batas area bersih putus-putus merah (`stroke="#DC2626"`, `strokeDasharray="6 4"`, `vectorEffect="non-scaling-stroke"`).
   * Di dalam area bersih `(edgeTrim, edgeTrim, usableWidth, usableHeight)`:
     * Saat toggle `Jalur Kerf` **aktif**, isi latar dengan `#FECACA` (merah muda tegas). Karena seluruh `PlacedPart` dan `WasteRect` di Layer 3 & 4 bersifat *opaque* dan terpisah tepat sebesar `stock.kerf`, **seluruh celah potong selebar `kerf` maupun *sliver* tipis yang terbuang otomatis tervisualisasi akurat sebagai garis jalur gergaji** tanpa risiko salah hitung koordinat garis manual.
     * Saat toggle `Jalur Kerf` **non-aktif**, isi latar dengan `#E2E8F0` netral.
4. **Layer 3 — Area Sisa (`wasteRects`):**
   * Render setiap `WasteRect` dengan pola arsiran sesuai `isUsableRemnant` (kuning/amber lembut untuk layak pakai, abu-abu netral untuk limbah kecil) dan border tipis putus-putus (`strokeDasharray="4 3"`).
   * Jika toggle `Label Sisa` aktif dan dimensi kotak cukup besar (`Math.min(w, h) >= baseSize * 0.06` dan `Math.max(w, h) >= baseSize * 0.12`), tampilkan teks di tengah: `"Sisa"` dan `${displayW}×${displayH}` (berwarna cokelat tua `#92400E` untuk *remnant* atau abu-abu `#475569` untuk limbah).
5. **Layer 4 — Kotak Potongan Terpakai (`placedParts`):**
   * Render setiap `PlacedPart` dengan:
     * `fill` = warna pastel `part.color` (untuk keterbacaan teks gelap).
     * `stroke` = `#1E293B` (solid tajam, `strokeWidth="1"`, `vectorEffect="non-scaling-stroke"`). Saat aktif/di-hover pada layar, border dipertebal menjadi `2.5` dengan warna biru fokus (`#2563EB`).
     * Opsional tanda `kerf` ekstra: untuk memastikan pemisahan antar potongan tetap mudah dilihat pada layar normal (mengingat `3 mm` pada papan `2440 mm` hanya ~`0.12%` lebar layar), border gelap pada tiap kotak menjamin batas potong selalu tegas walau tidak sedang di-zoom.
6. **Layer 5 — Label Ukuran & Nomor Referensi Adaptif (Anti-Overflow):**
   Hitung `cx = x + width / 2`, `cy = y + height / 2`, dan gunakan `<clipPath>` per kotak. Aturan ukuran teks & tampilan bertingkat:
   * **Opsi Orientasi Teks:** Jika kotak berbentuk strip vertikal sempit (`height > width * 1.6` dan `width < baseSize * 0.12`), rotasi `<g transform="rotate(-90, cx, cy)">` sehingga teks memanjang mengikuti sisi tinggi kotak (tukar `boxW = height`, `boxH = width` untuk perhitungan muat teks).
   * **Ukuran Font Dinamis:** Batasi ukuran font dengan rumus `fontSize = clamp(minBound, maxBound, Math.min(boxH * 0.28, (boxW * 0.82) / (longestLineLength * 0.6)))` dalam koordinat SVG (`mm`), di mana `minBound = baseSize * 0.013` dan `maxBound = baseSize * 0.036`.
   * **Fallback 3 Tingkat:**
     1. **Kotak Besar** (`boxH >= minBound * 3.0` dan `boxW >= minBound * 5.0`): Tampilkan 2 baris — Baris 1: `label` (dipotong `…` bila terlalu panjang), Baris 2: `${displayW} × ${displayH}` + simbol `↻` jika `rotated === true`.
     2. **Kotak Sedang** (`boxH >= minBound * 1.6` dan `boxW >= minBound * 3.2`): Tampilkan 1 baris — `${displayW}×${displayH}` (plus `↻` kecil jika diputar).
     3. **Kotak Sangat Kecil** (di bawah ambang batas keterbacaan): Tampilkan **nomor referensi singkat** (`1`, `2`, `3`...) yang mengacu ke tabel `CutTableSummary`, atau kosongkan jika bahkan 1 karakter tidak muat di dalam kotak (tetap bisa dibaca melalui tooltip hover dan tabel cetak).
7. **Layer 6 — Garis Ukur Eksternal (*Dimension Callouts*):**
   * Di **atas** papan (`y = -padTop * 0.45`): garis ukur horizontal dari `x = 0` ke `x = stock.width` dengan tanda ujung (*tick mark*) dan teks tengah `${displayStockW} ${unit}`. Jika `edgeTrim > 0`, tambahkan teks kecil di pojok: `Trim tepi: ${displayTrim} ${unit}`.
   * Di **kiri** papan (`x = -padLeft * 0.45`): garis ukur vertikal dari `y = 0` ke `y = stock.height` dengan teks vertikal (`rotate(-90)`) `${displayStockH} ${unit}`.

#### 4.3.3 Tooltip Interaktif (`PartTooltip.tsx`)
* Hanya aktif pada layar (`pointer-events-none`, otomatis disembunyikan pada `@media print`).
* Dirender di luar `<svg>` dengan `position: fixed` mengikuti koordinat kursor (dan otomatis dibalik arahnya agar tidak terpotong di tepi kanan/bawah viewport).
* Konten tooltip **Potongan (`PlacedPart`):** Label lengkap, dimensi aktual (`W × H`), dimensi asli input jika `rotated === true` + badge `"Diputar 90°"`, koordinat posisi dari kiri-atas (`X, Y`), dan `Lembar #`.
* Konten tooltip **Sisa (`WasteRect`):** Status (`"Sisa Layak Pakai"` / `"Limbah Kecil"`), dimensi (`W × H`), dan luas (dalam `m²` atau `cm²`).

#### 4.3.4 Ringkasan KPI & Tabel Rekap (`EfficiencyMetrics`, `CutTableSummary`)
* **`EfficiencyMetrics.tsx`:** 4–5 kartu kompak di atas kanvas: **Total Lembar**, **Efisiensi Terpakai (`%`)**, **Sisa / Waste (`%`)**, **Unit Terpasang (`placed / requested`)**, serta **Estimasi Biaya** (muncul hanya jika `pricePerSheet` diisi).
* **`CutTableSummary.tsx`:** Menyediakan tab:
  * **Daftar Potongan:** Kolom `No. Ref`, `Label`, `Ukuran (${unit})`, `Qty`, `Rotasi`, dan `Lokasi Lembar` (sinkron dengan nomor referensi pada kotak SVG kecil).
  * **Daftar Sisa Layak Pakai (`Remnants`):** Menampilkan `WasteRect` dengan `isUsableRemnant === true`, diurutkan dari luas terbesar ke terkecil (kolom: `Lembar #`, `Ukuran`, `Luas`).
* **Legenda Kompak** tepat di bawah SVG menjelaskan arti: Kotak Warna (Terpakai), Arsiran Kuning (Sisa Layak Pakai), Arsiran Abu-abu (Limbah Kecil), Celah Merah Tipis (Jalur Kerf), Garis Merah Putus-putus (Batas Trim), dan `↻` (Diputar 90°).

---

### 4.4 Spesifikasi Fitur Print / Export PDF (`@media print`)

#### 4.4.1 Struktur Dokumen Cetak (Lembar Kerja Tukang)
Saat tombol **`Cetak / Simpan PDF`** ditekan (`window.print()`), hasil dokumen PDF harus rapi, siap dibawa ke bengkel, dan **otomatis mencetak seluruh lembar** meskipun user di layar sedang membuka mode paginasi 1 lembar saja.

* **Yang WAJIB Disembunyikan (`.no-print` / `print:hidden`):**
  * Header navigasi web & seluruh `PresetToolbar` (tombol Muat Contoh, Reset, Switcher Satuan, Cetak PDF).
  * Seluruh panel input (`StockSheetForm`, `CutPartList`, Accordion algoritma).
  * Kontrol `SheetPaginator`, tombol mode tampilan, toggle overlay UI, dan tombol zoom.
  * `PartTooltip` dan seluruh efek *hover* / *box-shadow*.
* **Yang WAJIB Tampil & Tercetak (`.print-only` / `hidden print:block`):**
  1. **Header Lembar Kerja (Halaman 1):** Nama Proyek, tanggal cetak lokal, nama material & ukuran papan baku, nilai `kerf`, `edgeTrim`, satuan (`mm`/`cm`), serta ringkasan 1 baris (`Total Lembar`, `Efisiensi Keseluruhan`, `Total Potongan`).
  2. **1 Lembar Papan = 1 Blok Halaman Terstruktur (`.print-sheet-block`):**
     * Sub-header lembar: `Lembar #1 dari N — Efisiensi: XX.X% | Sisa: YY.Y% | Satuan: mm`.
     * **Kanvas SVG** ukuran penuh proporsional (batas tinggi agar tidak terpotong ke halaman berikut).
     * **Legenda 1 baris** di bawah SVG.
     * **Mini-tabel Daftar Potongan Khusus Lembar Ini** (`No.`, `Label`, `Ukuran W × H`, `Orientasi / Rotasi`, `Koordinat X, Y`) agar tukang cukup memegang 1 lembar kertas untuk 1 triplek.
  3. **Halaman Rekap Akhir (kondisional jika ada data):** Tabel **Daftar Sisa Layak Pakai (`Remnants`)** seluruh lembar + peringatan **Potongan Tidak Muat (`UnplacedParts`)** jika ada.

#### 4.4.2 Arsitektur DOM Layar vs Cetak (Anti-Duplikasi SVG)
* **Jangan** membuat salinan komponen SVG ganda khusus print. Render satu array `result.sheets.map(...)` di dalam DOM:
  * Pada tampilan layar dengan mode `1 Lembar`, lembar non-aktif diberi kelas `hidden print:block`.
  * Dengan begitu, setiap SVG tetap hanya punya satu instance ID `<pattern>` / `<clipPath>` unik per `sheetIndex`, dan otomatis muncul semua saat dicetak.
* Tambahkan juga kelas utilitas pada pembungkus *root*: pastikan tidak ada `overflow: hidden`, `overflow: auto`, `max-h-[...]`, atau `h-screen` yang tetap aktif saat `@media print` (penyebab utama hasil cetak PDF terpotong hanya 1 halaman di Chrome/Edge/Firefox).

#### 4.4.3 Kontrak Aturan CSS (`src/app/globals.css`)

```css
@media print {
  /* Ukuran kertas default A4 Portrait dengan margin nyaman untuk klip/map bengkel */
  @page {
    size: A4 portrait;
    margin: 10mm 12mm;
  }

  /* Paksa warna pastel & arsiran SVG ikut tercetak di Chrome/Edge/Safari */
  * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
    box-shadow: none !important;
  }

  /* Reset root container agar seluruh halaman mengalir tanpa terpotong */
  html,
  body {
    background: #ffffff !important;
    color: #000000 !important;
    height: auto !important;
    overflow: visible !important;
    margin: 0 !important;
    padding: 0 !important;
  }

  .no-print {
    display: none !important;
  }

  .print-only {
    display: block !important;
  }

  /* Ubah layout 2 kolom desktop menjadi 1 kolom cetak penuh */
  .workspace-layout {
    display: block !important;
    width: 100% !important;
    max-width: none !important;
    padding: 0 !important;
    margin: 0 !important;
  }

  .results-panel {
    width: 100% !important;
    max-height: none !important;
    overflow: visible !important;
  }

  /* Satu lembar papan dijaga utuh dan memulai halaman baru setelahnya */
  .print-sheet-block {
    display: block !important;
    break-inside: avoid;
    page-break-inside: avoid;
    break-after: page;
    page-break-after: always;
    margin: 0 !important;
    padding: 0 !important;
    border: none !important;
  }

  /* Hindari halaman kosong ekstra setelah lembar terakhir (jika tanpa halaman rekap) */
  .print-sheet-block:last-of-type.no-trailing-break {
    break-after: auto;
    page-break-after: auto;
  }

  /* Batasi tinggi SVG agar Header + SVG + Mini-Tabel muat dalam 1 halaman A4 */
  .print-sheet-svg-wrapper {
    width: 100% !important;
    max-height: 170mm !important;
    overflow: visible !important;
    display: flex !important;
    justify-content: center !important;
    align-items: center !important;
  }

  .print-sheet-svg-wrapper svg {
    width: 100% !important;
    height: auto !important;
    max-height: 170mm !important;
  }

  /* Pengulangan header tabel & pencegahan baris terbelah antar halaman */
  table {
    width: 100% !important;
    border-collapse: collapse !important;
    font-size: 9pt !important;
  }

  thead {
    display: table-header-group;
  }

  tr {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  th,
  td {
    border: 0.5pt solid #94a3b8 !important;
    padding: 4px 6px !important;
  }
}

/* Sembunyikan elemen khusus cetak ketika dibuka di layar normal */
@media screen {
  .print-only {
    display: none !important;
  }
}
```

#### 4.4.4 Catatan UX Cetak Lintas Orientasi
* Jika papan bahan baku berorientasi melebar (*landscape*, `stock.width > stock.height`), tampilkan tips mikro di dekat tombol cetak: *"Tip: Pilih orientasi Landscape di dialog print untuk hasil gambar lebih besar."* (Ukuran `@page` default tetap `A4 portrait` agar aman untuk triplek standar `1220 × 2440 mm`).
* Pastikan teks SVG dan tabel cetak minimal setara `8pt–9pt` agar tetap jelas dibaca saat dicetak di printer hitam-putih standar bengkel.

---

### 4.5 Checklist Kriteria Penerimaan UI/UX & Visual
* [ ] Mengubah `DisplayUnit` dari `mm` ke `cm` memperbarui angka di form, label SVG, garis ukur, tabel, dan hasil cetak tanpa mengubah hasil *layout* atau *packing*.
* [ ] Papan `1220×2440 mm`, `2440×1220 mm`, dan `600×400 mm` semuanya tampil proporsional di dalam `viewBox` tanpa terpotong atau gepeng.
* [ ] Tidak ada label teks di dalam `PlacedPart` maupun `WasteRect` yang meluber melewati border kotaknya (teruji dengan label panjang dan potongan tipis/kecil).
* [ ] Pola arsiran `waste` tetap terlihat konsisten dan jelas membedakan *sisa layak pakai* dari *limbah kecil*, termasuk pada mode hitam-putih.
* [ ] Celah potong `kerf` dan garis `edgeTrim` dapat dinyalakan/dimatikan di layar tanpa memengaruhi hasil kalkulasi algoritma.
* [ ] Menekan **`Cetak / Simpan PDF`** saat sedang membuka Lembar #1 (dari total 3 lembar) tetap mencetak **Lembar #1, #2, dan #3 lengkap** beserta tabel potongannya, tanpa panel input, tombol navigasi, ataupun halaman kosong di akhir.
* [ ] Layout responsif tidak mengalami *overflow* horizontal pada lebar layar `375px` (mobile) hingga `1440px` (desktop).

---

## 5. Rencana Pengerjaan Bertahap (Milestones) & Aturan Eksekusi untuk AI Agent

Dokumen ini menggunakan strategi **eksekusi bertahap berbasis gerbang konfirmasi (*gated phases*)**. AI Coding Agent hanya diizinkan mengerjakan **satu fase dalam satu waktu** dan **wajib berhenti** untuk meminta review serta konfirmasi pengguna sebelum melangkah ke fase berikutnya.

---

### 5.1 Peta Jalan Pengerjaan (4 Fase / Milestones)

| Fase | Fokus Utama | Status Persetujuan |
|---|---|---|
| **Fase 1** | Setup Proyek, Tipe Data, & Unit Test Algoritma Inti | `[ ] Menunggu` |
| **Fase 2** | Form Input, Preset Data, & State Management (In-Memory) | `[ ] Menunggu` |
| **Fase 3** | Visualisasi Denah SVG Interaktif & Statistik Efisiensi | `[ ] Menunggu` |
| **Fase 4** | Fitur Print/Export PDF & Persistensi `localStorage` | `[ ] Menunggu` |

---

#### Fase 1 — Setup Proyek & Unit Test Algoritma
**Tujuan:** Membangun pondasi proyek Next.js yang bersih serta menyelesaikan seluruh mesin komputasi *2D Guillotine Bin Packing* murni (tanpa UI) yang terverifikasi bebas bug matematis.

* **Cakupan File:**
  * Konfigurasi proyek: `package.json`, `tsconfig.json` (`strict: true`), `next.config.ts`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx` (*placeholder shell* minimal).
  * Kontrak data: `src/types/cutlist.ts` (salin persis sesuai Bagian 2).
  * Modul algoritma murni:
    * `src/lib/optimizer/validator.ts` (`validateStockSheet`, klasifikasi `UnplacedPart`)
    * `src/lib/optimizer/geometry.ts` (`splitFreeRect`, `findBestPlacement`, `verifyLayoutInvariants`)
    * `src/lib/optimizer/guillotine.ts` (ekspansi `quantity`, *sorting* 5 tingkat, alur *multi-sheet* First-Fit)
    * `src/lib/optimizer/index.ts` (`runCutlistOptimization` & agregasi metrik `OptimizationResult`)
  * Unit test: `src/lib/optimizer/__tests__/optimizer.test.ts` (menggunakan **Vitest** atau `node:test` sebagai `devDependency` saja).
* **Daftar Tugas:**
  1. Inisialisasi Next.js (App Router) + TypeScript + Tailwind CSS dengan struktur folder Bagian 1.3.
  2. Aktifkan `"strict": true` dan `"noUncheckedIndexedAccess": true` (disarankan) pada `tsconfig.json`.
  3. Implementasikan seluruh kontrak `src/types/cutlist.ts` dan modul `src/lib/optimizer/` sesuai pseudocode & rumus Bagian 3 (`EPS = 1e-6`, iteratif tanpa rekursi, tanpa pembulatan koordinat internal).
  4. Tulis unit test otomatis yang mencakup **seluruh** baris pada Matriks Edge Cases Bagian 3.9A plus 3 pemeriksaan invarian Bagian 3.9B (`Boundary`, `Anti-Overlap + Kerf`, dan `Konservasi Jumlah Unit`), termasuk uji beban 500+ unit potongan.
* **Di Luar Cakupan (Jangan Dikerjakan di Fase Ini):** Form input, komponen SVG, CSS `@media print`, dan `localStorage`.
* **Kriteria Selesai (*Exit Criteria*):**
  * `npx tsc --noEmit` lulus dengan **0 error**.
  * Seluruh unit test algoritma **100% pass** (termasuk `verifyLayoutInvariants` pada semua skenario uji).
  * **🛑 Checkpoint Wajib:** Berhenti di sini, tampilkan ringkasan hasil test, dan tunggu konfirmasi pengguna sebelum masuk ke Fase 2.

---

#### Fase 2 — Form Input & State Management
**Tujuan:** Membangun seluruh antarmuka input bahan baku, tabel dinamis daftar potongan, konversi unit tampilan (`mm` / `cm`), dan *state management* lokal (masih *in-memory*, belum terhubung ke `localStorage`).

* **Cakupan File:**
  * Utilitas & data awal: `src/lib/formatters.ts`, `src/data/presets.ts` (minimal 2 preset realistis dalam satuan `mm`, mis. *Rak Buku Minimalis* dan *Kabinet Dapur*).
  * Hook state: `src/hooks/useCutlistState.ts` (mengelola `CutlistProjectState`, aksi CRUD potongan, duplikat baris, preset, reset, dan pemanggilan `runCutlistOptimization` ter-debounce `120–150 ms` / `useMemo`).
  * Primitif UI: `src/components/ui/` (`Button`, `Input`, `Badge`, `Card`).
  * Komponen input & shell:
    * `src/components/inputs/PresetToolbar.tsx` (`projectName`, toggle `mm`/`cm`, tombol `Muat Data Contoh`, `Reset`; tombol `Cetak / Simpan PDF` boleh disiapkan dalam kondisi *disabled* atau placeholder hingga Fase 4).
    * `src/components/inputs/StockSheetForm.tsx` (preset ukuran standar, `width`, `height`, `kerf`, `edgeTrim`, `pricePerSheet` opsional, live preview area bersih, dan accordion Pengaturan Lanjutan).
    * `src/components/inputs/CutPartList.tsx` (tabel dinamis desktop + layout kartu 2 baris mobile, warna swatch, toggle `allowRotation`, duplikat, hapus, highlight error per baris untuk `unplacedParts`).
    * `src/components/workspace/CutlistWorkspace.tsx` (layout 2 kolom desktop & *stacked* mobile; sisi kanan sementara cukup menampilkan ringkasan JSON/teks debug terstruktur untuk verifikasi state).
  * Integrasikan `CutlistWorkspace` ke `src/app/page.tsx`.
* **Di Luar Cakupan (Jangan Dikerjakan di Fase Ini):** Kanvas SVG akhir, tooltip hover, CSS `@media print`, dan integrasi `localStorage`.
* **Kriteria Selesai (*Exit Criteria*):**
  * Tambah, edit, duplikat, hapus, reset, dan muat preset berjalan mulus tanpa error console/hydration.
  * Mengganti `DisplayUnit` (`mm` ↔ `cm`) mengubah tampilan input tanpa mengubah nilai *packing* internal.
  * Validasi form `StockSheet` dan baris `CutPart` tidak valid tertangkap aman tanpa memicu *crash*.
  * Tidak ada *horizontal overflow* di lebar `375px` maupun `1440px`.
  * `npx tsc --noEmit` dan `npm run build` lulus tanpa error.
  * **🛑 Checkpoint Wajib:** Berhenti di sini, laporkan fitur input yang siap dicoba, dan tunggu konfirmasi pengguna sebelum masuk ke Fase 3.

---

#### Fase 3 — Visualisasi SVG & Statistik Efisiensi
**Tujuan:** Mengganti tampilan debug kolom kanan dengan kanvas denah potong SVG interaktif berskala asli, lengkap dengan metrik KPI, legenda, dan tabel rekap.

* **Cakupan File:**
  * Komponen visualisasi:
    * `src/components/visualizer/SheetCanvasSvg.tsx` (rendering Layer 0–6 sesuai Bagian 4.3.2: `<defs>` pattern ber-`sheetIndex`, `<clipPath>`, papan utuh, batas `edgeTrim`, latar jalur `kerf`, `wasteRects` berarsir, `placedParts`, label 3 tingkat + rotasi vertikal untuk strip sempit, dan garis ukur eksternal).
    * `src/components/visualizer/SheetPaginator.tsx` (mode `1 Lembar` vs `Semua Lembar`, navigasi lembar, toggle `Jalur Kerf` / `Label Sisa` / `Batas Trim`, kontrol zoom `Fit` / `125%` / `175%`).
    * `src/components/visualizer/PartTooltip.tsx` (tooltip `position: fixed` anti-terpotong viewport untuk `PlacedPart` dan `WasteRect`).
  * Komponen ringkasan:
    * `src/components/summary/UnplacedAlert.tsx`
    * `src/components/summary/EfficiencyMetrics.tsx` (Total Lembar, Efisiensi `%`, Sisa `%`, Unit Terpasang, Estimasi Biaya kondisional)
    * `src/components/summary/CutTableSummary.tsx` (Tab `Daftar Potongan` & Tab `Daftar Sisa Layak Pakai / Remnants` + Legenda kompak)
  * Update `CutlistWorkspace.tsx` dan `CutPartList.tsx` untuk menyambungkan *cross-highlight* 2 arah (hover baris input ↔ sorot kotak SVG dengan `partId` sama) serta *empty state* bersih saat `parts.length === 0`.
* **Di Luar Cakupan (Jangan Dikerjakan di Fase Ini):** Styling akhir `@media print` / halaman khusus cetak dan `localStorage`.
* **Kriteria Selesai (*Exit Criteria*):**
  * Papan *portrait* (`1220×2440 mm`), *landscape* (`2440×1220 mm`), dan kecil (`600×400 mm`) semuanya ter-render proporsional via `viewBox` + `preserveAspectRatio="xMidYMid meet"` dan `vectorEffect="non-scaling-stroke"`.
  * Tidak ada teks label yang meluber keluar kotak maupun bentrok ID `<pattern>`/`<clipPath>` saat mode `Semua Lembar`.
  * Tooltip, zoom, paginasi, toggle overlay, dan *cross-highlight* bekerja responsif tanpa error.
  * `npx tsc --noEmit` dan `npm run build` lulus tanpa error.
  * **🛑 Checkpoint Wajib:** Berhenti di sini dan tunggu konfirmasi visual pengguna sebelum masuk ke Fase 4.

---

#### Fase 4 — Fitur Print/Export & Simpan Proyek di `localStorage`
**Tujuan:** Menyelesaikan fitur siap pakai di bengkel (cetak denah rapi per lembar via PDF browser) dan persistensi data otomatis di `localStorage` yang aman terhadap SSR/hydration dan perubahan skema.

* **Cakupan File:**
  * Persistensi lokal: `src/lib/storage.ts`
    * Key terstandar (mis. `cutlist_optimizer_project_v1`).
    * Menyimpan objek `CutlistProjectState` secara utuh dengan field `version`.
    * Guard validasi struktur saat `JSON.parse` (jika data korup/gagal dibaca/kuota penuh, *fallback* aman ke default tanpa *crash*).
    * Utilitas opsional ringan: **Ekspor/Impor JSON proyek** untuk backup file lokal pengguna (tetap tanpa server).
  * Update `src/hooks/useCutlistState.ts`:
    * Baca `localStorage` hanya di dalam `useEffect` (bukan saat render awal) agar bebas *React hydration mismatch* pada Next.js.
    * Gunakan penanda `isHydrated` agar auto-save awal tidak menimpa data tersimpan sebelum proses pemuatan selesai.
    * Auto-save dengan *debounce* ringan (`300 ms`) serta pembersihan aman saat klik `Reset`.
  * Styling & struktur cetak:
    * `src/app/globals.css` — terapkan aturan `@media print` sesuai Bagian 4.4.3 (`.no-print`, `.print-only`, `.workspace-layout`, `.results-panel`, `.print-sheet-block`, `.no-trailing-break`, `.print-sheet-svg-wrapper`).
    * Aktifkan tombol **`Cetak / Simpan PDF`** (`window.print()`) pada `PresetToolbar.tsx`, termasuk tip mikro orientasi *Landscape* jika `stock.width > stock.height`.
    * Pastikan mode `1 Lembar` di layar tetap merender lembar lain dengan `hidden print:block` (tanpa duplikasi DOM SVG), lengkap dengan Header Lembar Kerja, mini-tabel potongan per lembar, dan halaman rekap `Remnants` / `UnplacedParts` kondisional.
* **Kriteria Selesai (*Exit Criteria*):**
  * Data proyek tetap utuh setelah *hard refresh* browser dan bebas peringatan *hydration mismatch* di console Next.js.
  * Menguji Print Preview (Save as PDF) saat membuka Lembar #1 (dari >= 2 lembar) menghasilkan **seluruh lembar** secara utuh: 1 lembar papan + mini-tabel per halaman, tanpa panel input/toolbar, warna arsiran SVG ikut tercetak, dan tidak ada halaman kosong berlebih di akhir.
  * `npx tsc --noEmit`, unit test Fase 1, `npm run lint`, dan `npm run build` semuanya lulus tanpa error.
  * **🛑 Checkpoint Wajib:** Berhenti di sini, tampilkan ringkasan verifikasi akhir, dan serahkan status selesai kepada pengguna.

---

### 5.2 Aturan Ketat & Daftar Larangan (*Hard Rules*) untuk AI Agent

Setiap AI Coding Agent yang mengeksekusi `SPEC.md` ini **WAJIB** mematuhi aturan berikut tanpa pengecualian:

#### A. Kontrak Data & Arsitektur
1. **DILARANG mengubah, mengganti nama, atau menghapus** nama interface, type alias, maupun properti yang sudah dikunci pada **Bagian 2** (`DisplayUnit`, `Rect2D`, `StockSheet`, `CutPart`, `PlacedPart`, `WasteRect`, `UnplacedReason`, `UnplacedPart`, `SheetLayout`, `OptimizationOptions`, `OptimizationResult`, `CutlistProjectState`). Jika benar-benar butuh field internal baru untuk algoritma/UI, definisikan tipe lokal terpisah atau minta persetujuan pengguna terlebih dahulu.
2. **DILARANG mengubah struktur folder** pada Bagian 1.3 atau menumpuk logika algoritma *packing* ke dalam komponen React (`.tsx`).
3. **DILARANG menggunakan `localStorage` atau `window` di luar boundary browser** (`'use client'`, `useEffect`, atau event handler) agar tidak merusak SSR/build Next.js App Router.
4. **DILARANG menduplikasi elemen `<svg>`** khusus untuk kebutuhan cetak — gunakan satu array hasil dengan visibilitas `hidden print:block`.

#### B. Disiplin TypeScript & Algoritma
5. **WAJIB menggunakan TypeScript strict mode (`strict: true`).**
6. **DILARANG** memakai `any`, `@ts-ignore`, `@ts-expect-error`, atau *type assertion* paksa yang menyembunyikan bug (seperti `as unknown as ...`).
7. **DILARANG** membulatkan koordinat/dimensi (`Math.floor` / `Math.round`) selama kalkulasi algoritma di `src/lib/optimizer/`, dan **wajib** memakai satuan internal `mm` serta toleransi `EPS = 1e-6`.
8. **DILARANG** menulis algoritma *packing* secara rekursif atau menggunakan `Math.random()` / data non-deterministik yang merusak konsistensi hasil & unit test.

#### C. Batasan Scope & Dependensi
9. **DILARANG menambahkan backend, API route, database, autentikasi, atau `fetch()` eksternal** apa pun — aplikasi ini murni *100% client-side*.
10. **DILARANG memasang library pihak ketiga untuk algoritma bin-packing, render Canvas (`konva`/`fabric`), atau generator PDF berat (`jspdf`/`html2canvas`/`pdfmake`)**. Gunakan *pure TypeScript*, native `<svg>`, dan `window.print()` + `@media print`. Dependensi tambahan yang diizinkan seperlunya hanyalah ikon ringan (mis. `lucide-react`) dan test runner (`vitest`) di `devDependencies`.
11. **DILARANG memodifikasi atau memformat ulang file di luar cakupan fase aktif**, kecuali untuk memperbaiki bug integrasi yang disetujui pengguna.

#### D. Protokol Checkpoint & Konfirmasi
12. **WAJIB berhenti dan meminta konfirmasi pengguna setiap selesai 1 fase.** Dilarang menggabungkan 2 fase sekaligus atau langsung memulai fase berikutnya sebelum pengguna menjawab setuju (mis. *"Lanjut Fase 2"*).
13. **DILARANG mengklaim fase selesai** sebelum menjalankan pemeriksaan teknis yang relevan (`npx tsc --noEmit`, unit test untuk Fase 1/4, dan `npm run build` untuk Fase 2–4) dan melaporkan hasilnya apa adanya—jika ada error atau peringatan, perbaiki dulu atau laporkan secara transparan.
14. **Jika ditemukan ambiguitas atau konflik aturan di SPEC**, tanyakan dulu secara singkat ke pengguna alih-alih menebak dan mengubah spesifikasi secara diam-diam.

---

### 5.3 Format Laporan Wajib AI Agent di Setiap Akhir Fase

Setiap kali berhenti di checkpoint akhir fase, AI Agent wajib menyampaikan ringkasan singkat dengan format berikut:

```text
## Laporan Selesai — Fase [N]: [Nama Fase]

1. File yang dibuat / diubah:
   - path/to/file.ts (ringkasan singkat)
2. Hasil verifikasi:
   - TypeScript (npx tsc --noEmit): [PASS / FAIL]
   - Unit Test: [PASS X/X / N/A]
   - Build / Lint: [PASS / FAIL / N/A]
3. Cara pengguna mengecek hasil fase ini:
   - [Langkah uji singkat]
4. Catatan / kendala (jika ada):
   - [Tidak ada / penjelasan singkat]

Menunggu konfirmasi Anda untuk lanjut ke Fase [N+1].
```