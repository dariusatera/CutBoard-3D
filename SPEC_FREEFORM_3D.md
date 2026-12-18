# SPEC_FREEFORM_3D.md — Hybrid 3D Assembly (Desain Furnitur Bebas)

> **Status:** Usulan spesifikasi (menunggu review).
> **Hubungan dengan dokumen lain:** Melanjutkan `SPEC_3D.md`. Tab 3D yang sebelumnya hanya untuk kabinet parametrik diubah menjadi **editor rakitan 3D bebas** (*Hybrid 3D Assembly*). Pengguna dapat mulai dari template (Kabinet, Meja, Kursi, Rak Terbuka) atau dari kanvas kosong, lalu menambah, menggeser, memutar, menduplikasi, dan menghapus papan secara langsung.
> **Yang tetap tidak berubah:** Mesin optimizer 2D (`src/lib/optimizer/`), `src/types/cutlist.ts`, dan renderer SVG 2D (`SheetCanvasSvg.tsx`) tetap 100% native SVG/TypeScript murni. Logika kabinet di `src/lib/cabinet/` tetap dipakai sebagai generator preset Kabinet.

---

## 1. Ringkasan & Prinsip

```text
┌─────────────────────── Tab 3D: Hybrid 3D Assembly ───────────────────────┐
│  Template: [Kosong] [Kabinet] [Meja] [Kursi] [Rak Terbuka]              │
│                                                                          │
│  ┌───────────────┐   ┌──────────────────────────────────────────────┐    │
│  │ Inspector     │   │  Kanvas WebGL                                │    │
│  │ (papan aktif) │   │  - klik papan → pilih                        │    │
│  │ + daftar      │   │  - TransformControls: geser / putar 90°      │    │
│  │   komponen    │   │  - snapping 1 mm / 5 mm                      │    │
│  │ + tombol      │   │  - grid lantai & OrbitControls               │    │
│  │   Duplikat /  │   └──────────────────────────────────────────────┘    │
│  │   Hapus       │   ┌──────────────────────────────────────────────┐    │
│  └───────────────┘   │ Tombol: Kirim ke Kalkulator Potong →         │    │
│                      └──────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────────────────────┘
```

**Prinsip desain:**

1. **Satu model data universal:** semua papan/balok adalah `AssemblyPart3D`. Tidak ada tipe khusus kabinet di kanvas.
2. **WYSIWYG:** posisi, ukuran, rotasi, dan tebal di kanvas adalah sumber kebenaran untuk hasil potong. Tidak ada "mode" tersembunyi.
3. **Logika murni terpisah:** generator preset, aturan snapping, validasi, dan `assemblyToCutParts` ada di `src/lib/assembly/` (tanpa React/Three.js) agar deterministik dan mudah diuji.
4. **Three.js hanya di UI:** komponen Three.js hanya ada di `src/components/assembly3d/`.
5. **Kompatibel dengan 2D:** hasil akhirnya tetap `CutPart[]` yang dikirim lewat tombol yang sama ke kalkulator potong.

---

## 2. Struktur Folder Tambahan

```text
src/
├── types/
│   ├── cutlist.ts                  # (existing — JANGAN diubah)
│   ├── cabinet.ts                  # (existing)
│   └── assembly.ts                 # (BARU) Model data universal & state rakitan
│
├── lib/
│   ├── optimizer/                  # (existing — JANGAN diubah)
│   ├── cabinet/                    # (existing — dipakai generator preset Kabinet)
│   └── assembly/                   # (BARU) Logika murni (tanpa React/Three/DOM)
│       ├── index.ts                # Re-export publik
│       ├── constants.ts            # Default, batas, snap, palet, material default
│       ├── presets.ts              # Generator: kosong, kabinet, meja, kursi, rak terbuka
│       ├── transform.ts            # snapPosition, normalizeRotation, createDuplicate, dsb.
│       ├── cutParts.ts             # assemblyToCutParts (grouping → CutPart[])
│       ├── validate.ts             # Validasi AssemblyPart3D & daftar rakitan
│       └── assembly.test.ts        # Unit test (node:test)
│
├── hooks/
│   ├── useCutlistState.ts          # (existing — tetap)
│   └── useAssemblyState.ts         # (BARU) State rakitan, seleksi, undo ringan, aksi CRUD
│
├── data/
│   ├── cabinetMaterials.ts         # (existing) Dipakai ulang untuk material 3D
│   └── ...                         # Tidak perlu file material baru
│
└── components/
    ├── workspace/
    │   ├── CutlistWorkspace.tsx    # (existing — ganti isi tab 3D ke AssemblyWorkspace)
    │   └── WorkspaceTabs.tsx       # (existing — perubahan label tab)
    ├── cabinet3d/                  # (existing — diganti oleh assembly3d; lihat Bagian 9)
    └── assembly3d/                 # (BARU)
        ├── AssemblyWorkspace.tsx   # Orchestrator tab 3D bebas (form/kiri, kanvas/kanan)
        ├── AssemblyPresetPicker.tsx# Dropdown/segmented template awal
        ├── AssemblyToolbar.tsx     # Mode geser/putar, snapping 1/5 mm, material, reset kamera
        ├── AssemblyCanvas3D.tsx    # <Canvas> R3F + kamera + OrbitControls + grid
        ├── AssemblyPartMesh.tsx    # Mesh satu AssemblyPart3D + highlight seleksi
        ├── AssemblyTransformGizmo.tsx # <TransformControls> untuk papan terpilih
        ├── AssemblyInspector.tsx   # Form properti papan terpilih + Duplikat/Hapus
        └── AssemblyPartList.tsx    # Daftar komponen ringkas + total unit
```

**Aturan folder:**

- `src/lib/assembly/*.ts` tidak boleh meng-import `react`, `three`, `@react-three/*`, atau DOM.
- Satu-satunya import eksternal yang boleh: tipe dari `@/src/types/cutlist`, `@/src/types/assembly`, `@/src/types/cabinet`, dan fungsi murni dari `@/src/lib/cabinet`.
- Semua komponen 3D memakai `'use client'`. `AssemblyCanvas3D` dimuat dengan `next/dynamic(..., { ssr: false })`.

---

## 3. Model Data Universal (`src/types/assembly.ts`)

### 3.1 Konvensi Satuan, Geometri & Koordinat

- **Satuan:** seluruh nilai panjang dalam **milimeter (mm)**, sudut rotasi dalam **derajat**.
- **Bentuk lokal papan:** balok dengan ukuran lokal `BoxGeometry(width, height, thickness)`:
  - `width` sepanjang sumbu lokal **X** (lebar bidang papan),
  - `height` sepanjang sumbu lokal **Y** (tinggi/panjang bidang papan),
  - `thickness` sepanjang sumbu lokal **Z** (tebal bahan / normal papan).
- **Dimensi potong** sebuah papan = `width × height` (bidang muka papan). `thickness` adalah tebal bahan dan dipakai untuk pengelompokan di 2D.
- **Posisi** `(x, y, z)` adalah **titik pusat** papan di ruang dunia. Origin dunia `(0, 0, 0)` berada di lantai (Y = 0), pojok kiri-belakang area kerja. Sumbu: X = kiri→kanan, Y = bawah→atas, Z = belakang→depan.
- **Rotasi** `[rx, ry, rz]` dalam derajat, urutan Euler `'XYZ'` (sama dengan default Three.js). Rotasi diterapkan ke mesh lokal terhadap titik pusat papan.
- **Papan mendatar** (mis. top meja, rak): bidang `width × height` terletak di XZ, sehingga diputar `rx = -90` (sumbu lokal Y masuk ke -Z, tebal lokal Z menjadi +Y). Aturan ini dipakai konsisten di preset.
- **Papan vertikal menghadap depan** (mis. pintu, back panel): rotasi `[0, 0, 0]`.
- **Papan samping** (bidang ZY, tebal di X): rotasi `[0, 90, 0]`.

### 3.2 Interface Utama

```ts
import type { Vec3 } from '@/src/types/cabinet';

/** ID template rakitan awal. */
export type AssemblyPresetId = 'empty' | 'cabinet' | 'desk' | 'chair' | 'open-shelf';

/** Mode TransformControls yang aktif di kanvas 3D. */
export type GizmoMode = 'translate' | 'rotate';

/** Pilihan kelipatan snapping translasi (mm). */
export type SnapStep = 1 | 5;

/**
 * Satu papan/balok mandiri di kanvas 3D.
 */
export interface AssemblyPart3D {
  /** ID unik papan, mis. "asm-…" atau "kab-sisi-kiri". */
  id: string;
  /** Nama komponen yang tampil di inspector, daftar, dan label 2D. */
  label: string;
  /** Lebar bidang papan sepanjang sumbu lokal X (mm). Harus > 0. */
  width: number;
  /** Tinggi/panjang bidang papan sepanjang sumbu lokal Y (mm). Harus > 0. */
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
 * Dimensi total bounding box rakitan (mm).
 * Konvensi furnitur: Panjang = sumbu X, Lebar = sumbu Z, Tinggi = sumbu Y.
 */
export interface AssemblyBoundingBox {
  length: number; // sumbu X
  width: number;  // sumbu Z
  height: number; // sumbu Y
  min: Vec3;
  max: Vec3;
}

/** Hasil konversi rakitan ke daftar potong. */
export interface AssemblyCutResult {
  parts: CutPart[];
  groups: AssemblyCutGroup[];
  warnings: string[];
  /** Dimensi total Panjang × Lebar × Tinggi dari papan valid (nol jika kosong). */
  boundingBox: AssemblyBoundingBox;
}
```

### 3.3 Aturan Validasi Part

`validateAssemblyPart(part)` mengembalikan daftar error string. Sebuah part tidak valid jika:

- `id` kosong atau duplikat di dalam rakitan,
- `width`, `height`, `thickness`, bukan angka finite atau `<= 0`,
- ada elemen `position` atau `rotation` yang bukan angka finite,
- `label` kosong,
- `materialId` kosong.

`validateAssembly(parts)` mengembalikan `{ valid, errors, invalidPartIds }`. Part tidak valid tidak ditampilkan rusak di kanvas: mesh hanya dirender untuk part valid; Inspector menampilkan error input. `assemblyToCutParts` melewati part tidak valid dan mencatat peringatan (tidak melempar error agar sisa rakitan tetap bisa dikirim).

---

## 4. Manipulasi Visual di Kanvas 3D

### 4.1 Pemilihan (Selection)

- Klik papan (kiri) → papan terpilih. Papan terpilih diberi sorotan: garis tepi biru `#2563EB` (mengganti warna tepi normal) dan `TransformControls` muncul menempel padanya.
- Klik area kosong kanvas → seleksi dibatalkan (gizmo hilang).
- Klik baris di `AssemblyPartList` → memilih papan yang sama.
- Hanya **satu** papan terpilih pada satu waktu.
- Kursor berubah menjadi `pointer` saat di atas papan yang bisa diklik.

### 4.2 TransformControls (`AssemblyTransformGizmo.tsx`)

- Memakai `<TransformControls>` dari `@react-three/drei` yang membungkus papan terpilih (objek `group`/`mesh` yang sama dengan yang dirender).
- **Mode translasi (`translate`):**
  - `translationSnap = viewOptions.snapStep` (1 mm atau 5 mm).
  - Pengguna dapat menggeser bebas di bidang mana pun (sumbu X, Y, Z, atau bidang XY/XZ/YZ bawaan gizmo).
  - Saat `mouseUp` (akhir drag): posisi dibulatkan ke kelipatan `snapStep` (`Math.round(v / step) * step`), lalu disimpan ke state dan Inspector.
- **Mode rotasi (`rotate`):**
  - `rotationSnap = Math.PI / 2` (90° per langkah).
  - Setelah drag selesai: rotasi Euler dikonversi ke derajat, dinormalisasi ke rentang `[0, 360)`, dan dibulatkan ke kelipatan 90°.
- **Saat drag (`onMouseDown` / `dragging-changed = true`):** `OrbitControls` dinonaktifkan sementara agar kamera tidak ikut berputar/zoom. Setelah dilepas, `OrbitControls` aktif kembali.
- **Sinkronisasi state:** selama drag, objek Three.js bergerak bebas (snap diterapkan oleh TransformControls). Pada `dragging-changed = false` (selesai), `AssemblyTransformGizmo` memanggil `onTransformCommit(id, { position, rotation })` dengan nilai yang sudah di-snap dan dibulatkan. State React diperbarui di situ, sehingga tidak terjadi render loop.
- **Gizmo tidak boleh merender atau memilih papan lain.** Jika papan terpilih dihapus, gizmo langsung hilang.
- **Rotasi 90° cepat:** tombol di inspector (`Putar X 90°`, `Putar Y 90°`, `Putar Z 90°`) menambah 90° pada sumbu terkait, lalu menormalisasi ke `[0, 360)`. Ini berguna untuk pengguna yang tidak nyaman dengan gizmo.
- **Gizmo disembunyikan saat screenshot/print** (kanvas 3D memang tidak ikut cetak; lihat Bagian 7).

### 4.3 Aksi Papan

| Aksi | Pemicu | Perilaku |
|---|---|---|
| **Tambah Papan** | Tombol `+ Tambah Papan` di toolbar atau daftar | Buat `AssemblyPart3D` baru di dekat tengah kanvas (mis. `position = [0, thickness/2, 0]`, `width = 400`, `height = 600`, `thickness = 18`, `rotation = [0,0,0]`, `materialId = material aktif`, `allowRotation = true`, label `Papan Baru N`). Papan baru langsung terpilih. |
| **Duplikat** | Tombol `Duplikat` (toolbar/inspector) atau tombol `D` saat fokus kanvas | Salin papan terpilih dengan ID baru (`crypto.randomUUID()` jika tersedia, fallback `asm-${timestamp}-${counter}`). Offset posisi `[max(snapStep, thickness + 10), 0, 0]` (mm) agar tidak menumpuk. Label asal + ` (Salinan)`. Hasil salinan langsung terpilih. |
| **Hapus** | Tombol `Hapus` (toolbar/inspector) atau tombol `Delete`/`Backspace` saat fokus kanvas | Hapus papan terpilih dari daftar. Seleksi menjadi kosong. |
| **Edit numerik** | Inspector | Ubah label, width, height, thickness, position X/Y/Z, rotation X/Y/Z, material, allowRotation. Nilai posisi/rotasi dibulatkan sesuai aturan snapping bila melewati input form? **Tidak:** input numerik manual menerima nilai apa adanya (boleh desimal) agar pengguna bisa presisi bebas. Snapping hanya berlaku pada drag gizmo. |
| **Reset Posisi** | (opsional) tombol di inspector | Tidak wajib untuk rilis awal. |

- **Undo/Redo:** di luar cakupan rilis awal. Dapat ditambahkan di fase berikutnya.
- **Shortcut keyboard:** minimal `Delete`/`Backspace` untuk hapus papan terpilih (hanya jika fokus tidak berada di input teks/angka), `G` untuk mode geser, `R` untuk mode putar, `D` untuk duplikat. Hindari shortcut saat modal konfirmasi terbuka.

### 4.4 Grid & OrbitControls

- `OrbitControls` dari drei: putar 360°, zoom (`minDistance`/`maxDistance` proporsional terhadap ukuran rakitan), pan aktif, damping halus. Target awal di tengah rakitan.
- `gridHelper` di lantai `y = 0`. Ukuran grid mengikuti `Math.max(2000, lebar area rakitan * 2)` dan jarak garis grid utama 100 mm (subdivisi 10 atau 20 bagian). Grid tidak harus mengikuti snap 1/5 mm; grid hanya panduan visual.
- Saat rakitan kosong: tampilkan placeholder di kanvas ("Kanvas kosong — tambah papan atau pilih template") dan grid tetap tampil.
- Tombol `Reset Kamera` mengganti `resetToken` untuk mengembalikan posisi kamera awal.
- Kamera dihitung otomatis dari *bounding box* rakitan (dengan padding): `baseSize = max(extentX, extentY, extentZ, 400)`, posisi awal di depan-kanan-atas. Kamera tidak di-reset otomatis setiap papan digeser; pengguna memakai `Reset Kamera` bila perlu.

### 4.5 Pewarnaan per Papan

- Warna tampilan berasal dari material kayu yang dipilih (`src/data/cabinetMaterials.ts`).
- Untuk membantu membedakan papan, tiap papan mendapat variasi kecerahan kecil deterministik dari hash `id` (mis. 0.92–1.0), atau warna aksen pilihan `color` opsional pada `AssemblyPart3D`.
- Tambahan field opsional pada `AssemblyPart3D`: `color?: string` (hex). Jika diisi, inspector menampilkan swatch warna dan kanvas memakai warna itu sebagai `color` material (di atas tekstur kayu). Jika kosong, gunakan material + variasi deterministik.
- Papan terpilih memakai tepi biru; papan tidak terpilih memakai tepi `#334155` jika `showEdges = true`.

---

## 5. Preset Template Awal (`src/lib/assembly/presets.ts`)

API:

```ts
export const ASSEMBLY_PRESETS: ReadonlyArray<{
  id: AssemblyPresetId;
  label: string;
  description: string;
}>;

export function createPresetAssembly(
  presetId: AssemblyPresetId,
  options?: { materialId?: string; name?: string }
): AssemblyState;
```

- Semua preset memakai `materialId` default `'plywood-meranti'` kecuali disebut lain.
- Semua ID papan deterministik (prefix per preset), sehingga test stabil.
- Jika pengguna memilih preset saat rakitan sudah berisi papan, UI meminta konfirmasi (`Ganti rakitan saat ini?`) sebelum mengganti.

### 5.1 `empty`

`{ name: 'Rakitan Baru', parts: [] }`.

### 5.2 `cabinet` (Kabinet Parametrik Default)

Generator memakai ulang logika yang sudah ada:

```ts
const boxes = cabinetToBoxes({ ...DEFAULT_CABINET_CONFIG, plinthMode: 'flush' }); // 13 box, mm
```

> **Catatan:** preset memakai `plinthMode: 'flush'` agar panjang visual plinth sisi sama dengan panjang potongnya (`D - 2T = 464 mm`). Nilai `plinthMode` tidak memengaruhi hasil potong.

Lalu setiap `CabinetBox` dipetakan ke `AssemblyPart3D` dengan tabel konversi berikut (agar `width`/`height` selalu bidang papan dan `thickness` selalu tebal bahan):

| `partKey` | `width` | `height` | `thickness` | `rotation` (derajat) |
|---|---|---|---|---|
| `side-left`, `side-right` | `size.z` (kedalaman) | `size.y` | `size.x` (T) | `[0, 90, 0]` |
| `top`, `bottom`, `shelf` | `size.x` | `size.z` | `size.y` (T) | `[-90, 0, 0]` |
| `back` | `size.x` | `size.y` | `size.z` (Tb) | `[0, 0, 0]` |
| `door-left`, `door-right` | `size.x` | `size.y` | `size.z` (T) | `[0, 0, 0]` |
| `plinth-front`, `plinth-back` | `size.x` | `size.y` | `size.z` (T) | `[0, 0, 0]` |
| `plinth-side-left`, `plinth-side-right` | `size.z` (= `D - 2T` = 464 karena plinth flush) | `size.y` | `size.x` (T) | `[0, 90, 0]` |

- `position = box.position` (sudah berupa titik pusat).
- `label` = `CABINET_PART_META[partKey].label`; untuk rak ke-`i`: `Rak Dalam ${i}`; pintu kiri/kanan sesuai label meta.
- `id` = `kab-${box.key}` (mis. `kab-side-left`, `kab-shelf-1`).
- `allowRotation` = `CABINET_PART_META[partKey].allowRotation`.
- `materialId` = `'plywood-meranti'`.
- `name` = `'Kabinet 800×2000×500'`.
- Hasil: **13 papan** dengan dimensi bidang yang identik dengan `cabinetToCutParts(DEFAULT_CABINET_CONFIG)` (12 jenis, 13 unit).

### 5.3 `desk` (Meja Kerja)

Dimensi default: `W = 1200`, `D = 600`, `H = 750`, `T = 18`. Origin di pojok kiri-belakang lantai.

| ID | Label | width | height | thickness | position `[x,y,z]` | rotation | allowRotation |
|---|---|---|---|---|---|---|---|
| `desk-top` | Top Meja | 1200 | 600 | 18 | `[600, 741, 300]` | `[-90, 0, 0]` | `true` |
| `desk-leg-left` | Kaki Panel Kiri | 600 | 732 | 18 | `[9, 366, 300]` | `[0, 90, 0]` | `true` |
| `desk-leg-right` | Kaki Panel Kanan | 600 | 732 | 18 | `[1191, 366, 300]` | `[0, 90, 0]` | `true` |
| `desk-apron-front` | Apron Depan | 1164 | 100 | 18 | `[600, 682, 591]` | `[0, 0, 0]` | `true` |
| `desk-apron-back` | Apron Belakang | 1164 | 100 | 18 | `[600, 682, 9]` | `[0, 0, 0]` | `true` |
| `desk-shelf` | Rak Bawah Meja | 1164 | 560 | 18 | `[600, 250, 309]` | `[-90, 0, 0]` | `true` |

Verifikasi tumpukan sumbu Y: kaki `[0, 732]`; top `[732, 750]`; apron `[632, 732]`; rak bawah `[241, 259]`. Tidak ada papan yang saling menembus. Total: 6 papan, semuanya `allowRotation: true` (bidang serat bebas).

`name` = `'Meja Kerja 1200×600×750'`.

### 5.4 `chair` (Kursi)

Dimensi default: `W = 400`, `D = 400`, tinggi duduk `450`, `T = 18`, ukuran kaki `40 × 40`.

| ID | Label | width | height | thickness | position `[x,y,z]` | rotation | allowRotation |
|---|---|---|---|---|---|---|---|
| `chair-seat` | Dudukan | 400 | 400 | 18 | `[200, 441, 200]` | `[-90, 0, 0]` | `true` |
| `chair-leg-fl` | Kaki Depan Kiri | 40 | 432 | 40 | `[20, 216, 20]` | `[0, 0, 0]` | `true` |
| `chair-leg-fr` | Kaki Depan Kanan | 40 | 432 | 40 | `[380, 216, 20]` | `[0, 0, 0]` | `true` |
| `chair-leg-bl` | Kaki Belakang Kiri | 40 | 432 | 40 | `[20, 216, 380]` | `[0, 0, 0]` | `true` |
| `chair-leg-br` | Kaki Belakang Kanan | 40 | 432 | 40 | `[380, 216, 380]` | `[0, 0, 0]` | `true` |
| `chair-back` | Sandaran Punggung | 400 | 300 | 18 | `[200, 600, 11]` | `[0, 0, 0]` | `false` |
| `chair-stretcher-left` | Penguat Samping Kiri | 320 | 60 | 18 | `[20, 180, 200]` | `[0, 90, 0]` | `true` |
| `chair-stretcher-right` | Penguat Samping Kanan | 320 | 60 | 18 | `[380, 180, 200]` | `[0, 90, 0]` | `true` |

Verifikasi sumbu Y: kaki `[0, 432]`; dudukan `[432, 450]`; sandaran `[450, 750]`; penguat samping `[150, 210]`. Penguat samping diputar `ry = 90` sehingga lebarnya 320 mm memanjang di sumbu Z dari `z = 40` sampai `z = 360` (tepat di antara kaki depan dan belakang, tanpa menembus). Total: 8 papan. Sandaran punggung memakai `allowRotation: false` karena serat vertikal.

`name` = `'Kursi 400×400×750'`.

### 5.5 `open-shelf` (Rak Terbuka)

Dimensi default: `W = 800`, `H = 1200`, `D = 300`, `T = 18`, `Tb = 6`, 3 rak dalam.

| ID | Label | width | height | thickness | position `[x,y,z]` | rotation | allowRotation |
|---|---|---|---|---|---|---|---|
| `shelf-side-left` | Sisi Kiri | 300 | 1200 | 18 | `[9, 600, 150]` | `[0, 90, 0]` | `false` |
| `shelf-side-right` | Sisi Kanan | 300 | 1200 | 18 | `[791, 600, 150]` | `[0, 90, 0]` | `false` |
| `shelf-top` | Papan Atas | 764 | 292 | 18 | `[400, 1191, 153]` | `[-90, 0, 0]` | `true` |
| `shelf-bottom` | Papan Bawah | 764 | 292 | 18 | `[400, 9, 153]` | `[-90, 0, 0]` | `true` |
| `shelf-1` | Rak 1 | 764 | 292 | 18 | `[400, 309, 153]` | `[-90, 0, 0]` | `true` |
| `shelf-2` | Rak 2 | 764 | 292 | 18 | `[400, 600, 153]` | `[-90, 0, 0]` | `true` |
| `shelf-3` | Rak 3 | 764 | 292 | 18 | `[400, 891, 153]` | `[-90, 0, 0]` | `true` |
| `shelf-back` | Papan Belakang | 764 | 1164 | 6 | `[400, 600, 3]` | `[0, 0, 0]` | `false` |

Verifikasi: sisi `[0, 1200]`; papan atas `[1182, 1200]`; papan bawah `[0, 18]`; rak 1–3 di `[300, 318]`, `[591, 609]`, `[882, 900]` (jarak dalam antar-rak `291 mm`). Papan atas, bawah, dan rak memakai kedalaman 292 mm (= 300 − 6 − 2 toleransi) dengan pusat `z = 153`, sehingga menempati `z ∈ [7, 299]` dan tidak menembus papan belakang (`z ∈ [0, 6]`). Total: 8 papan.

`name` = `'Rak Terbuka 800×1200×300'`.

> **Catatan implementasi:** semua tabel preset ditulis sebagai konstanta di `presets.ts` dengan komentar rumus. Unit test wajib memeriksa jumlah papan, dimensi, posisi, dan tidak adanya overlap volume antar-papan pada tiap preset.

---

## 6. Konversi Universal ke 2D (`assemblyToCutParts`)

File: `src/lib/assembly/cutParts.ts`.

```ts
export function assemblyToCutParts(
  parts: readonly AssemblyPart3D[]
): AssemblyCutResult;
```

### 6.1 Aturan Pengelompokan

1. **Filter:** lewati part yang gagal `validateAssemblyPart` (tidak finite atau dimensi `<= 0`). Tambahkan peringatan: `"Papan \"<label>\" dilewati: dimensi tidak valid."` Part dengan ID duplikat: yang kedua dilewati dengan peringatan.
2. **Kunci grup:** `${width}|${height}|${thickness}` memakai nilai persis (tanpa pembulatan). Dua papan masuk grup yang sama jika `width`, `height`, dan `thickness` sama (dalam toleransi `EPS = 1e-6`; nilai dinormalisasi ke representasi string dari `Number(value.toFixed(6))` untuk kunci).
   - **Orientasi tidak dinormalisasi:** papan `600 × 400` dan `400 × 600` dengan tebal sama **tidak** digabung jika `allowRotation: false` pada salah satunya (lihat butir 4). Jika keduanya `allowRotation: true`, keduanya tetap dihitung sebagai dua grup terpisah sesuai dimensi input? **Ketentuan:** pengelompokan hanya berdasarkan dimensi apa adanya (`width`, `height`, `thickness`). Tidak ada penggabungan silang orientasi. Ini menjaga determinisme dan kejelasan label. Pengguna tetap bisa mengirim keduanya; optimizer 2D yang memutuskan rotasi.
3. **Quantity:** jumlah unit dalam grup = banyaknya part dengan kunci sama.
4. **allowRotation grup:** `true` hanya jika **semua** part dalam grup memiliki `allowRotation: true`. Jika ada satu saja yang `false`, grup menjadi `false` (aman untuk arah serat).
5. **Label grup:** ambil label part pertama dalam grup (urutan input). Jika ada lebih dari satu `thickness` berbeda untuk `width × height` yang sama di seluruh rakitan, tambahkan sufiks tebal: `${label} · ${thickness} mm` agar item berbeda mudah dikenali di daftar 2D. (Jika hanya satu tebal untuk dimensi itu, sufiks tidak perlu.)
6. **Warna:** `color` = `part.color` dari part pertama yang punya `color`; jika tidak ada, `undefined` (optimizer 2D / UI akan memakai palet default). Warna tidak memengaruhi pengelompokan.
7. **`partId` (CutPart.id):** deterministik dan unik per grup: `asm-${w}x${h}x${t}` dengan `w/h/t` diformat `formatNumberCompact(value, 4)` dan titik desimal diganti `p` (mis. `asm-600x400x18`, `asm-400p5x300x18`). Jika tabrakan (seharusnya tidak mungkin karena kunci unik), tambahkan `-2`, `-3`, dst.
8. **Urutan keluaran deterministik:** urutkan grup berdasarkan `width` menurun, lalu `height` menurun, lalu `thickness` menurun, lalu `label` menaik (`localeCompare`), lalu `groupKey` menaik. Ini membuat urutan tabel dan hasil uji stabil.
9. `CutPart` yang dihasilkan:
   ```ts
   {
     id: 'asm-600x400x18',
     label: 'Kaki Panel Kiri',
     width: 600,
     height: 400,
     quantity: 2,
     allowRotation: false,
     color: part.color,
   }
   ```
10. **Tidak ada pembulatan** pada `width`, `height`, `quantity`.
11. Jika `parts` kosong → `{ parts: [], groups: [], warnings: [], boundingBox: nol }` (tanpa error).
12. **Bounding box total:** hitung AABB gabungan seluruh papan valid yang diterima memakai `getAssemblyBoundingBox`. Hasilnya `boundingBox = { length: maxX - minX, width: maxZ - minZ, height: maxY - minY, min, max }`. Nilai ini adalah dimensi total **Panjang × Lebar × Tinggi** rakitan. Jika tidak ada papan valid, semua nilai nol.

### 6.2 Contoh Terverifikasi

**Input (preset `desk`):**
- `Kaki Panel Kiri` dan `Kaki Panel Kanan`: 600 × 732 × 18, `allowRotation: true`.
- `Top Meja`: 1200 × 600 × 18.
- `Apron Depan` dan `Apron Belakang`: 1164 × 100 × 18, masing-masing 1.
- `Rak Bawah Meja`: 1164 × 560 × 18.

**Hasil `assemblyToCutParts`:**
- Grup `600|732|18`: qty 2, label `Kaki Panel Kiri`, `allowRotation: true`.
- Grup `1200|600|18`: qty 1.
- Grup `1164|100|18`: qty 2, label `Apron Depan` (apron depan dan belakang bergabung).
- Grup `1164|560|18`: qty 1.
- Total 4 grup, total unit 6. Tidak ada sufiks tebal karena tiap dimensi hanya punya satu tebal.

**Input campur tebal:** part `A` 600×400×18 dan part `B` 600×400×6 → dua grup terpisah (`asm-600x400x18` dan `asm-600x400x6`), label keduanya diberi sufiks `· 18 mm` dan `· 6 mm`.

**Input `allowRotation` campur:** dua part 600×400×18, satu `true`, satu `false` → satu grup qty 2 dengan `allowRotation: false`.

### 6.3 Edge Case & Unit Test Wajib (Fase F-1)

| Kasus | Ekspektasi |
|---|---|
| Array kosong | `parts: []`, `groups: []`, `warnings: []` |
| Satu papan valid | 1 grup, 1 CutPart, qty 1 |
| Dua papan identik | 1 grup, qty 2 |
| Papan sama dimensi, beda tebal | 2 grup, ID unik, label bersufiks tebal |
| Papan sama dimensi, `allowRotation` campur | 1 grup dengan `allowRotation: false` |
| Dimensi sama, rotasi berbeda di 3D | Tetap 1 grup (rotasi 3D tidak memengaruhi potongan) |
| Dimensi width/height tertukar | 2 grup terpisah (tidak dinormalisasi) |
| Dimensi negatif/nol/NaN | Dilewati, ada peringatan, part valid lain tetap diproses |
| ID duplikat | Part duplikat dilewati dengan peringatan |
| Label kosong | Tetap masuk dengan peringatan; label fallback `Papan ${width}×${height}` |
| Nilai desimal (mis. 600.5) | Diteruskan tanpa pembulatan; ID memakai `600p5` |
| Determinisme | Dua pemanggilan dengan input sama menghasilkan hasil identik |
| Urutan kelompok | Sesuai width desc → height desc → thickness desc → label asc |
| Preset `cabinet` | 13 papan → 7 grup, 13 unit (500×1900×18 qty 2, 764×500×18 qty 2, 764×1864×6 qty 1, 762×492×18 qty 2, 397×1896×18 qty 2, 800×100×18 qty 2, 464×100×18 qty 2) |
| Preset `desk` | 6 papan → 4 grup, 6 unit |
| Preset `chair` | 8 papan → 4 grup, 8 unit (400×400×18, 40×432×40 qty 4, 400×300×18, 320×60×18 qty 2) |
| Preset `open-shelf` | 8 papan → 3 grup, 8 unit (300×1200×18 qty 2, 764×292×18 qty 5, 764×1164×6 qty 1) |
| Semua preset | Tidak ada papan yang saling menembus (uji AABB 3D dengan toleransi `EPS`) |
| Hasil preset dikirim ke `runCutlistOptimization` (stok 1220×2440, kerf 3, trim 10) | Tidak ada unplaced untuk preset default; `verifySheetInvariants` lulus |

**Fungsi bantu uji:** `getPartWorldAabb(part)` di `src/lib/assembly/transform.ts` (murni) menghitung *axis-aligned bounding box* dunia dengan mengaplikasikan rotasi Euler XYZ ke 8 titik sudut balok. Dipakai unit test untuk memeriksa overlap dan juga oleh kanvas untuk menentukan pusat/skala kamera.

**Fungsi murni lain di `src/lib/assembly/transform.ts`:**

- `snapValue(value, step)` → `Math.round(value / step) * step`.
- `snapPosition(position, step)` → `Vec3` hasil `snapValue` per sumbu.
- `normalizeRotation(rotation)` → `Vec3` dalam `[0, 360)`.
- `snapRotation(rotation, stepDeg = 90)` → `Vec3` dinormalisasi & dibulatkan ke kelipatan 90 (nilai 360 menjadi 0).
- `rotateBy(rotation, axis, degrees = 90)` → `Vec3` baru (untuk tombol putar cepat).
- `createDuplicatePart(part, existingIds, snapStep)` → `AssemblyPart3D` baru (ID unik, offset, label ` (Salinan)`).
- `partToBoxGeometryArgs(part)` → `[width, height, thickness]`.
- `getPartWorldAabb(part)` → `{ min: Vec3; max: Vec3 }`.

---

## 7. Integrasi UI, Tab, dan Pengiriman ke 2D

### 7.1 Navigasi Tab

- `WorkspaceTabs.tsx` diubah labelnya menjadi:
  - **`1. Desain 3D (Bebas)`** — sebelumnya `1. Desain Kabinet 3D`.
  - **`2. Kalkulator Potong Triplek`** — tetap.
- `CutlistWorkspace.tsx` merender `AssemblyWorkspace` (dynamic import `ssr: false`) saat tab 3D aktif. Alur `setParts`, toast, dan perpindahan tab otomatis tetap sama seperti pada Fase 3D-2.
- Tab 2D default saat halaman dibuka tetap `2. Kalkulator Potong Triplek`.

### 7.2 Antarmuka `AssemblyWorkspace.tsx`

Tata letak desktop: 2 kolom.

- **Kolom kiri (sekitar 400–440 px, scroll mandiri):**
  - `AssemblyPresetPicker` — tombol/pilihan template: `Kosong`, `Kabinet`, `Meja`, `Kursi`, `Rak Terbuka` + tombol `Muat Template` (dengan konfirmasi bila rakitan berisi > 0 papan).
  - `AssemblyInspector` — properti papan terpilih (atau placeholder "Pilih papan di kanvas").
  - `AssemblyPartList` — daftar seluruh papan (label, `width × height × thickness`, jumlah total papan & unit); klik baris = pilih papan.
- **Kolom kanan (fleksibel):**
  - `AssemblyToolbar`: `+ Tambah Papan`, mode `Geser` / `Putar`, pilihan snap `1 mm` / `5 mm`, toggle `Grid`, toggle `Garis Tepi`, pemilih material (4 preset kayu yang sudah ada) untuk papan terpilih **atau** tombol `Terapkan ke Semua`, `Reset Kamera`.
  - Kartu kanvas 3D tinggi `480px` (desktop `calc(100vh - 20rem)`, minimal `360px`), latar `#F1F5F9`.
  - Bar bawah kanvas: ringkasan (`X papan · Y unit`) dan tombol utama **`Kirim ke Kalkulator Potong →`**.
  - `AssemblyPartList`/ringkasan sudah ada di kiri; di bawah kanvas cukup baris ringkasan hasil `assemblyToCutParts` (jumlah grup, total unit, peringatan bila ada).

### 7.3 Tombol `Kirim ke Kalkulator Potong →`

1. Hitung `result = assemblyToCutParts(parts)`.
2. Jika `result.parts.length === 0`: tombol nonaktif atau tampilkan pesan "Belum ada papan valid untuk dikirim".
3. Jika daftar 2D sudah berisi (`hasExistingParts`): tampilkan dialog konfirmasi **`Ganti Semua Potongan`** / **`Batal`**. Jika kosong: langsung kirim.
4. Saat dikonfirmasi: panggil `onSendParts(result.parts)` → `CutlistWorkspace` memanggil `setParts(parts)`, berpindah ke tab 2, dan menampilkan toast `"<N> jenis komponen (<M> unit) dikirim ke kalkulator potong"`.
5. Optimizer 2D berjalan seperti biasa tanpa perubahan.

### 7.4 Keamanan SSR & Cetak

- Semua komponen yang memakai Three.js diberi `'use client'` dan hanya dimuat lewat `next/dynamic` (`ssr: false`).
- Navigasi tab dan seluruh tab 3D diberi kelas `no-print`; cetak PDF tetap hanya mencetak tab 2D sesuai `SPEC.md` Bagian 4.4.
- Tidak ada akses `window`/`document` di `src/lib/assembly/` atau `src/types/assembly.ts`. Akses `crypto.randomUUID` hanya di event handler/aksi pada hook client (`useAssemblyState`).

---

## 8. State Management (`src/hooks/useAssemblyState.ts`)

```ts
export interface UseAssemblyStateReturn {
  state: AssemblyState;
  view: AssemblyViewOptions;
  selectedId: string | null;
  selectedPart: AssemblyPart3D | null;
  isValid: boolean;
  errors: string[];
  cutResult: AssemblyCutResult;
  selectPart: (id: string | null) => void;
  addPart: () => void;
  updatePart: (id: string, patch: Partial<AssemblyPart3D>) => void;
  commitTransform: (
    id: string,
    transform: { position: Vec3; rotation: Vec3 }
  ) => void;
  duplicateSelected: () => void;
  deleteSelected: () => void;
  applyPreset: (presetId: AssemblyPresetId) => void;
  setView: (patch: Partial<AssemblyViewOptions>) => void;
  resetAssembly: () => void;
}
```

- State awal: preset `empty` dengan nama `'Rakitan Baru'` (atau preset `desk`? **Tetapkan:** `empty` agar pengguna langsung melihat pilihan template; tombol `Muat Template` terlihat jelas). Saat tab 3D dibuka, `AssemblyWorkspace` tetap ter-mount/unmount sesuai tab (state hilang saat pindah tab? **Tetapkan:** state disimpan di `AssemblyWorkspace` yang di-mount selama tab aktif; untuk menjaga rakitan saat berpindah ke tab 2 dan kembali, `AssemblyState` dan `view` diangkat ke `CutlistWorkspace` atau disimpan di `localStorage` terpisah dengan key `cutlist_assembly_v1`. **Keputusan:** simpan `AssemblyState` di `localStorage` lewat `useAssemblyState` dengan guard validasi; kegagalan baca kembali ke `empty` tanpa crash).
- `commitTransform` membulatkan posisi dengan `snapPosition` dan rotasi dengan `snapRotation` sebelum disimpan.
- `applyPreset` mengganti `state.name` dan `state.parts` dengan hasil `createPresetAssembly(presetId, { materialId })` dan mengosongkan seleksi.
- `updatePart` menerima patch apa adanya (dari inspector). Tidak memblokir nilai sementara yang belum valid; validasi menandai error dan mesh part invalid tidak dirender.

---

## 9. Status Komponen Lama (`src/components/cabinet3d/`)

- `AssemblyWorkspace` menggantikan peran `CabinetWorkspace` di tab 3D.
- Setelah fitur baru stabil, `src/components/cabinet3d/*` (kecuali yang masih dipakai bersama) **dihapus** pada Fase F-2 agar tidak ada kode mati. File `src/lib/cabinet/*` dan test-nya **tetap dipertahankan** karena dipakai generator preset `cabinet`.
- `src/components/workspace/WorkspaceTabs.tsx` dan `CutlistWorkspace.tsx` diubah seminimal mungkin.

---

## 10. Rencana Pengerjaan Bertahap (2 Fase)

| Fase | Fokus | Dependensi baru | Status |
|---|---|---|---|
| **F-1** | Tipe `assembly.ts`, logika murni (`constants`, `presets`, `transform`, `validate`, `cutParts`), unit test | Tidak ada | `[ ] Menunggu` |
| **F-2** | Kanvas 3D bebas (TransformControls, pemilihan, inspector, toolbar, presets, integrasi tab & kirim ke 2D), hapus UI kabinet lama | Tidak ada (Three.js sudah terpasang) | `[ ] Menunggu` |

### 10.1 Fase F-1 — Model Data, Preset, Konversi & Unit Test

**Cakupan file:**

- `src/types/assembly.ts`
- `src/lib/assembly/constants.ts` — default part baru, batas, snap, daftar preset.
- `src/lib/assembly/transform.ts` — seluruh helper snapping, rotasi, duplikat, AABB.
- `src/lib/assembly/validate.ts` — `validateAssemblyPart`, `validateAssembly`.
- `src/lib/assembly/presets.ts` — 5 preset (tabel Bagian 5).
- `src/lib/assembly/cutParts.ts` — `assemblyToCutParts` (aturan Bagian 6).
- `src/lib/assembly/index.ts` — re-export.
- `src/lib/assembly/assembly.test.ts` — unit test `node:test` yang mencakup seluruh Bagian 6.3, test helper transform, test preset (jumlah papan, dimensi, tanpa overlap AABB, kabinet cocok dengan `cabinetToCutParts`), dan integrasi ringan ke `runCutlistOptimization` + `verifySheetInvariants`.

**Exit criteria:**

- `npx tsc --noEmit` lulus 0 error.
- Semua unit test lulus (test kabinet lama tetap lulus).
- Tidak ada perubahan pada `src/lib/optimizer/*`, `src/types/cutlist.ts`, `SheetCanvasSvg.tsx`.
- Tidak ada kode UI/Three.js di fase ini.
- Berhenti dan minta konfirmasi sebelum Fase F-2.

### 10.2 Fase F-2 — Kanvas 3D Bebas, Interaksi & Integrasi Tab

**Cakupan file:**

- `src/hooks/useAssemblyState.ts`
- `src/components/assembly3d/*` (8 komponen sesuai Bagian 2)
- Update `WorkspaceTabs.tsx` (label tab) dan `CutlistWorkspace.tsx` (render `AssemblyWorkspace`, alur kirim tetap).
- Hapus `src/components/cabinet3d/*` yang tidak dipakai lagi (uji ulang `npm run build` setelahnya).

**Perilaku wajib:**

- Klik papan → terpilih, gizmo muncul. Drag gizmo geser dengan snap 1/5 mm; mode putar snap 90°. OrbitControls nonaktif saat drag.
- Duplikat, hapus, tambah papan, edit numerik di inspector berfungsi.
- Preset Kabinet, Meja, Kursi, Rak Terbuka, dan Kosong dapat dimuat (dengan konfirmasi bila rakitan berisi).
- Pilihan material kayu berlaku pada papan terpilih atau semua papan.
- `Kirim ke Kalkulator Potong →` mengirim hasil `assemblyToCutParts` ke 2D dengan konfirmasi bila perlu, lalu pindah tab.

**Exit criteria:**

- `npx tsc --noEmit`, seluruh unit test, `npm run build` lulus tanpa error SSR/hydration.
- Tab 2D tetap berfungsi seperti sebelumnya dan tidak ada perubahan pada optimizer/SVG.
- Berhenti, laporkan, dan minta uji visual pengguna.

---

## 11. Hard Rules Tambahan

1. `src/lib/assembly/` murni TypeScript: tanpa React, Three.js, DOM, `Math.random()`, atau pembulatan dimensi/posisi pada hasil potong.
2. Jangan mengubah `src/lib/optimizer/*`, `src/types/cutlist.ts`, dan `SheetCanvasSvg.tsx`.
3. Jangan menambah paket baru; gunakan `three`, `@react-three/fiber`, `@react-three/drei` yang sudah terpasang.
4. Semua mesh 3D hanya di sisi klien (`'use client'` + `dynamic(..., { ssr: false })`).
5. Tidak memakai `any`, `@ts-ignore`, `@ts-expect-error`, atau paksa cast yang menyembunyikan bug.
6. Jangan memuat aset eksternal (CDN/gambar/font) untuk kanvas 3D; tekstur tetap prosedural.
7. Semua dimensi internal mm; tampilan unit (`mm`/`cm`) hanya di lapisan UI memakai `src/lib/formatters.ts`.
8. Aksi yang menghapus/menimpa (muat template, ganti daftar 2D) wajib memakai konfirmasi.
9. Ikuti format laporan checkpoint di `SPEC.md` Bagian 5.3.

---

## 12. Checklist Penerimaan Akhir

- [ ] Tab 3D menampilkan kanvas bebas dengan template Kosong, Kabinet, Meja, Kursi, dan Rak Terbuka.
- [ ] Klik papan memilihnya dan menampilkan `TransformControls`.
- [ ] Geser papan dengan snap 1 mm atau 5 mm; putar papan dengan snap 90°; OrbitControls tidak berputar saat gizmo di-drag.
- [ ] Tambah, duplikat, hapus, dan edit numerik papan berfungsi dan langsung memperbarui kanvas.
- [ ] Material kayu dapat diterapkan ke papan terpilih atau semua papan.
- [ ] `assemblyToCutParts` menggabungkan papan dengan dimensi dan tebal sama menjadi satu `CutPart` dengan quantity benar.
- [ ] Tombol `Kirim ke Kalkulator Potong →` mengirim hasil ke tab 2D (dengan konfirmasi bila daftar berisi), pindah tab otomatis, dan denah SVG native menampilkan potongan.
- [ ] `npx tsc --noEmit`, seluruh unit test, dan `npm run build` lulus.
- [ ] `src/lib/optimizer/*` dan `SheetCanvasSvg.tsx` tidak berubah.
