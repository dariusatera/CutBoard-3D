# SPEC_3D.md — Amandemen SPEC.md: Parametric Cabinet 3D Builder

> **Status:** Amandemen resmi `SPEC.md` (disetujui).
> **Prinsip utama amandemen:** Mesin optimizer 2D (`src/lib/optimizer/`) dan renderer denah potong 2D (`src/components/visualizer/SheetCanvasSvg.tsx`) **wajib tetap 100% native SVG + TypeScript murni** sesuai `SPEC.md`. Three.js hanya dipakai di dalam **Tab Desain Kabinet 3D** yang terpisah.
> **Bahasa UI:** Indonesia. **Satuan internal:** milimeter (`mm`).

---

## 1. Ringkasan Fitur

Tab **Desain Kabinet 3D** adalah *builder* kabinet parametrik yang berjalan 100% di browser (client-side):

1. Pengguna mengisi dimensi luar kabinet dan opsi konstruksi pada form.
2. `cabinetToCutParts(config)` memecah kabinet menjadi daftar komponen papan (dengan rumus eksak) lalu mengonversinya menjadi `CutPart[]` milik `src/types/cutlist.ts`.
3. Hasil yang sama dipakai dua kali:
   - dirender sebagai model 3D WebGL interaktif (Three.js) di Tab Desain Kabinet 3D, dan
   - dikirim ke kalkulator potong 2D lewat tombol **`Kirim ke Kalkulator Potong →`**, lalu tab otomatis berpindah ke Tab Potong 2D.

```text
┌──────────────────────── Tabs di Header Workspace ────────────────────────┐
│  [ Tab 1: Optimasi Potong 2D ]   [ Tab 2: Desain Kabinet 3D ]           │
└──────────────────────────────────────────────────────────────────────────┘
        Tab 2 (baru)                                 Tab 1 (existing)
  CabinetConfig ──► cabinetToCutParts ──► CutPart[] ──► useCutlistState.setPartsFromCabinet()
        │                                    │             │
        ▼                                    │             ▼
  Kanvas Three.js (view only)                └──► 2D optimizer + SheetCanvasSvg (native SVG)
```

**Batasan keras amandemen:**

- `src/lib/optimizer/*` **tidak boleh diubah** oleh fitur ini.
- `SheetCanvasSvg.tsx` **tidak boleh diubah** menjadi WebGL/Canvas. Ia tetap native SVG.
- Three.js **tidak boleh di-import** di luar `src/components/cabinet3d/` (kecuali tipe murni di `src/types/cabinet.ts` dan `src/lib/cabinet/`).
- Semua logika rumus di `src/lib/cabinet/` adalah TypeScript murni: tanpa React, tanpa DOM, tanpa Three.js, deterministik, dan *unit-testable*.
- Tidak ada backend, API route, database, atau `fetch()` eksternal.

### 1.1 Dependensi 3D yang Disetujui

Dependensi ini **hanya dipasang pada Fase 3D-2** (lihat Bagian 6):

| Paket | Versi | Alasan kompatibilitas |
|---|---|---|
| `three` | versi terbaru yang kompatibel dengan fiber v9 | Renderer WebGL |
| `@types/three` | versi yang cocok dengan `three` | Tipe TypeScript (`strict: true`) |
| `@react-three/fiber` | `^9` | Mendukung React 19 (terpasang: 19.3.1) |
| `@react-three/drei` | `^10` | Cocok dengan fiber v9 (`OrbitControls`, `Html`, dll.) |

> Jangan memasang paket lain di luar daftar ini. `@react-three/drei` **tidak** dipakai untuk memuat file eksternal (*CDN texture/font*). Semua tekstur dibuat prosedural di dalam aplikasi.

### 1.2 Versi Proyek yang Menjadi Acuan

| Paket | Terpasang |
|---|---|
| React / React DOM | 19.3.1 |
| Next.js | 15.5.31 |
| TypeScript | 5.9.3 |
| Tailwind CSS | 4.11 |

---

## 2. Struktur Folder Tambahan

Struktur baru ditambahkan **tanpa menghapus atau mengubah** struktur lama di `SPEC.md` Bagian 1.3.

```text
src/
├── types/
│   ├── cutlist.ts                      # (existing — JANGAN diubah)
│   └── cabinet.ts                      # (BARU) Kontrak tipe kabinet 3D
│
├── lib/
│   ├── optimizer/                      # (existing — JANGAN diubah)
│   └── cabinet/                        # (BARU) Logika murni kabinet (tanpa React/Three/DOM)
│       ├── index.ts                    # Public entry point: cabinetToCutParts, validateCabinetConfig
│       ├── constants.ts                # Default, batas, ID komponen, palet warna, material
│       ├── validator.ts                # validateCabinetConfig(config) → { valid, errors }
│       ├── components.ts               # cabinetToComponents(config) → CabinetComponent[]
│       ├── toCutParts.ts               # componentsToCutParts(components) → CutPart[]
│       ├── layout3d.ts                 # cabinetToBoxes(config) → CabinetBox[] (posisi & ukuran 3D)
│       └── cabinet.test.ts             # Unit test (node:test) — Fase 3D-1
│
├── hooks/
│   ├── useCutlistState.ts              # (existing — tambah 1 aksi: setParts)
│   └── useCabinetState.ts              # (BARU) State config, view option, persistensi lokal
│
├── data/
│   └── cabinetMaterials.ts             # (BARU) Preset material/tekstur kayu untuk tampilan 3D
│
└── components/
    ├── workspace/
    │   ├── CutlistWorkspace.tsx        # (existing — jadi shell tab)
    │   └── WorkspaceTabs.tsx           # (BARU) Tab "Optimasi Potong 2D" | "Desain Kabinet 3D"
    ├── inputs/ … summary/ … visualizer/ … ui/   # (existing — JANGAN diubah kecuali disebut)
    └── cabinet3d/                      # (BARU)
        ├── CabinetWorkspace.tsx        # Orchestrator tab 3D (2 kolom: form kiri, kanvas kanan)
        ├── CabinetConfigForm.tsx       # Form parameter dimensi, konstruksi, rak, pintu, plinth
        ├── CabinetCanvas3D.tsx         # <Canvas> R3F + lighting + OrbitControls + kamera
        ├── CabinetBoxMesh.tsx          # Mesh satu papan (BoxGeometry + material kayu)
        ├── CabinetDoorGroup.tsx        # Grup pintu dengan animasi engsel buka/tutup
        ├── CabinetViewToolbar.tsx      # Toggle pintu, Exploded View, pilihan material, reset kamera
        ├── CabinetPartsPreview.tsx     # Tabel ringkas komponen sebelum dikirim ke 2D
        └── SendTo2DButton.tsx          # Tombol "Kirim ke Kalkulator Potong →" + konfirmasi
```

**Aturan struktur:**

- `src/lib/cabinet/*.ts` **tidak boleh** meng-import `react`, `three`, `@react-three/*`, atau modul DOM. Satu-satunya import eksternal yang diizinkan adalah tipe dari `@/src/types/cutlist` dan `@/src/types/cabinet`.
- `layout3d.ts` tetap murni angka (tidak mengenal Three.js). Tipe `CabinetBox` berisi koordinat `[x, y, z]` dan ukuran `[w, h, d]` dalam `mm`.
- Semua komponen Three.js memakai `'use client'`.
- `CabinetCanvas3D` dimuat secara dinamis (`next/dynamic` dengan `ssr: false`) agar WebGL tidak pernah dieksekusi saat SSR/build.

---

## 3. Kontrak Tipe Data (`src/types/cabinet.ts`)

### 3.1 Interface Utama

```ts
/**
 * Tipe konstruksi posisi papan atas & bawah terhadap papan samping.
 * - 'inset'   : atap & alas masuk DI ANTARA sisi kiri/kanan.
 * - 'overlay' : atap & alas menutup DI ATAS dan DI BAWAH sisi kiri/kanan.
 */
export type TopBottomType = 'inset' | 'overlay';

/** Jenis pintu depan kabinet. */
export type DoorType = 'none' | 'single' | 'double';

/** Posisi rel plinth (kaki) pada tampilan 3D. */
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
```

### 3.2 Nilai Default & Batas Validasi

| Parameter | Default | Validasi |
|---|---|---|
| `width` | `800` | finite, `> 0` |
| `height` | `2000` | finite, `> 0` |
| `depth` | `500` | finite, `> 0`, `> boardThickness` |
| `boardThickness` | `18` | finite, `> 0` |
| `backPanelThickness` | `6` | finite, `> 0` |
| `topBottomType` | `'inset'` | salah satu dari `'inset' \| 'overlay'` |
| `shelfCount` | `2` | integer, `0 <= shelfCount <= 5` |
| `doorType` | `'double'` | salah satu dari `'none' \| 'single' \| 'double'` |
| `doorGap` | `2` | finite, `>= 0` |
| `hasPlinth` | `true` | boolean |
| `plinthHeight` | `100` | finite, `>= 0`; jika `hasPlinth` maka `plinthHeight > 0` dan `plinthHeight < height` |
| `plinthMode` | `'recessed'` | `'flush' \| 'recessed'` |
| `plinthRecess` | `50` | finite, `>= 0`; harus `<= (depth - 2 * boardThickness) / 2`; hanya dicek jika `hasPlinth && plinthMode === 'recessed'` |

**Validasi turunan (wajib, di `validateCabinetConfig`):**

1. **Dimensi dalam bersih positif:**
   - `innerWidth = width - 2 * boardThickness` harus `> EPS`.
   - `carcassHeight = height - (hasPlinth ? plinthHeight : 0)` harus `> 2 * boardThickness + EPS` untuk kedua tipe konstruksi.
2. **Kedalaman cukup untuk papan belakang:**
   - `depth - backPanelThickness` harus `> EPS`.
3. **Pintu (jika `doorType !== 'none'`):**
   - `doorWidth` hasil rumus (Bagian 4.3) harus `> 0` (minimal praktis `>= 50 mm`, error jika `<= 0`).
   - `doorHeight` hasil rumus harus `> 0`.
4. **Bilah tepi tidak boleh nol/negatif** untuk komponen apa pun yang dihasilkan.

Jika validasi gagal, `cabinetToCutParts` **melempar `Error`** deskriptif. UI wajib memvalidasi form lebih dulu dan menampilkan pesan di bawah field terkait tanpa memanggil `cabinetToCutParts`.

### 3.3 Tipe Hasil Pemecahan Komponen

```ts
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
```

### 3.4 Tipe Tata Letak 3D (`layout3d.ts`)

```ts
/** Koordinat 3D dalam mm. Origin di pojok kiri-belakang-bawah kabinet. */
export type Vec3 = [number, number, number];

/**
 * Satu papan dalam ruang 3D (dipakai untuk render mesh).
 * x,y,z = titik pusat papan; w,h,d = ukuran penuh sepanjang X,Y,Z (mm).
 */
export interface CabinetBox {
  key: CabinetPartKey | `${CabinetPartKey}-${number}`;
  partKey: CabinetPartKey;
  /** Posisi pusat papan pada sumbu X (kiri→kanan), Y (bawah→atas), Z (belakang→depan). */
  position: Vec3;
  /** Ukuran papan: [lebar X, tinggi Y, tebal/kedalaman Z]. */
  size: Vec3;
  /** true jika komponen adalah bagian plinth. */
  isPlinth: boolean;
  /** true jika komponen adalah papan belakang. */
  isBack: boolean;
}
```

### 3.5 Tipe Opsi Tampilan 3D

```ts
/** Preset material/tekstur kayu prosedural. */
export interface CabinetMaterialPreset {
  id: string;
  label: string;
  /** Warna dasar hex untuk material MeshStandardMaterial. */
  baseColor: string;
  /** Warna urat kayu kedua untuk tekstur prosedural. */
  grainColor: string;
  /** Kekasaran permukaan 0–1. */
  roughness: number;
  /** Tingkat kilap logam 0–1 (0 untuk kayu, > 0 untuk kaca/metal opsional). */
  metalness: number;
}

export interface CabinetViewOptions {
  /** Pintu sedang terbuka (animasi engsel). */
  doorsOpen: boolean;
  /** Mode exploded view. 0 = rapat, 1 = terlepas penuh. */
  exploded: boolean;
  /** Material aktif. */
  materialId: string;
  /** Menampilkan papan belakang. */
  showBackPanel: boolean;
}
```

---

## 4. Rumus Matematika Pemecahan Komponen (`cabinetToCutParts`)

Semua rumus memakai notasi berikut:

| Simbol | Arti |
|---|---|
| `W` | `config.width` (lebar luar) |
| `H` | `config.height` (tinggi luar, termasuk plinth) |
| `D` | `config.depth` (kedalaman luar) |
| `T` | `config.boardThickness` (default 18) |
| `Tb` | `config.backPanelThickness` (default 6) |
| `G` | `config.doorGap` (default 2) |
| `P` | `config.hasPlinth ? config.plinthHeight : 0` |
| `Hc` | tinggi bodi kabinet (tanpa plinth) = `H - P` |
| `EPS` | `1e-6` (toleransi validasi) |
| `SHELF_TOL` | `2` (toleransi pemasangan rak dalam, mm) |

### 4.1 Kerangka Dasar (Carcass)

Tinggi bodi kabinet selalu `Hc = H - P`. Konstruksi atas/bawah menentukan pengurangan tebal:

| Komponen | `topBottomType = 'inset'` | `topBottomType = 'overlay'` |
|---|---|---|
| **Sisi Kiri / Sisi Kanan** | tinggi = `Hc`, lebar = `D` | tinggi = `Hc - 2T`, lebar = `D` |
| **Atas (Top)** | lebar = `W - 2T`, tinggi = `D` | lebar = `W`, tinggi = `D` |
| **Bawah (Bottom)** | lebar = `W - 2T`, tinggi = `D` | lebar = `W`, tinggi = `D` |

Logika fisik:

- **Inset:** papan samping berdiri penuh dari bawah bodi sampai atas bodi (`Hc`). Papan atas dan bawah masuk di antara kedua samping, sehingga lebarnya berkurang `2T`.
- **Overlay:** papan atas dan bawah menutup penuh bidang depan-samping selebar `W` dan masing-masing setebal `T`, sehingga tinggi papan samping berkurang `2T` (`Hc - 2T`).
- Kedalaman semua papan kerangka selalu `D` (kabinet tanpa pintu inset ke dalam).

**Ruang dalam bodi (dipakai komponen lain):**

```text
innerWidth        = W - 2T
innerCarcassHeight = Hc - 2T      (berlaku untuk inset maupun overlay)
```

### 4.2 Papan Belakang & Rak Dalam

Papan belakang dipasang menutup bukaan belakang (*overlay* pada sisi belakang), bukan masuk alur (*groove*). Kedalaman alur = 0 pada MVP ini.

| Komponen | Rumus Lebar | Rumus Tinggi | Qty | Bahan |
|---|---|---|---|---|
| **Papan Belakang (Back)** | `W - 2T` | `Hc - 2T` | 1 | `Tb` |
| **Rak Dalam (Shelf)** | `W - 2T - SHELF_TOL` | `D - Tb - SHELF_TOL` | `shelfCount` | `T` |

Catatan:

- `SHELF_TOL = 2 mm` adalah toleransi pemasangan: 1 mm kelonggaran di tiap sisi lebar (total 2 mm) dan 2 mm kelonggaran kedalaman terhadap papan belakang/tepi depan agar rak mudah dimasukkan ke bodi.
- Jika `shelfCount = 0`, komponen rak **tidak dibuat** sama sekali (bukan qty 0).
- Posisi vertikal rak di 3D: ruang dalam `Hc - 2T` dibagi rata menjadi `shelfCount + 1` ruang. Rak ke-`i` (`i = 1..shelfCount`) berpusat di:
  `yShelf_i = P + T + i * ((Hc - 2T) / (shelfCount + 1))` diukur dari tinggi dalam bodi bawah (lihat Bagian 5.3).

### 4.3 Pintu (Doors)

Pintu adalah pintu *overlay* (menutup penuh muka depan kabinet). Semua pintu diposisikan di atas plinth (jika ada). Celah `G` diberikan di tepi kiri/kanan, di bawah/atas, dan di antara dua daun pintu.

| `doorType` | Komponen | Rumus Lebar | Rumus Tinggi | Qty |
|---|---|---|---|---|
| `'none'` | — | — (tidak ada komponen pintu) | — | 0 |
| `'single'` | Pintu Kiri | `W - 2G` | `Hc - 2G` | 1 |
| `'double'` | Pintu Kiri | `(W - 3G) / 2` | `Hc - 2G` | 1 |
| `'double'` | Pintu Kanan | `(W - 3G) / 2` | `Hc - 2G` | 1 |

Logika celah untuk pintu ganda: celah kiri `G` + celah tengah `G` + celah kanan `G` = `3G`, sehingga lebar satu daun = `(W - 3G) / 2`.

Untuk `doorType = 'single'`, satu komponen bernama **"Pintu Kiri"** sudah cukup (engsel di kiri). Tidak perlu membuat komponen "Pintu Kanan" terpisah agar tidak ada duplikasi item di daftar potong.

Semua pintu memakai bahan `T` dan `allowRotation: false` (arah serat vertikal).

### 4.4 Plinth / Kaki (jika `hasPlinth = true`)

Plinth adalah kotak rangka di bawah bodi dengan tinggi `P`, tebal papan `T`.

| Komponen | Rumus Lebar | Rumus Tinggi | Qty | Bahan |
|---|---|---|---|---|
| **Plinth Depan** | `W` | `P` | 1 | `T` |
| **Plinth Belakang** | `W` | `P` | 1 | `T` |
| **Plinth Sisi Kiri** | `D - 2T` | `P` | 1 | `T` |
| **Plinth Sisi Kanan** | `D - 2T` | `P` | 1 | `T` |

Jika `hasPlinth = false`, `P = 0`, seluruh komponen plinth **tidak dibuat**, dan tinggi bodi `Hc = H`.

### 4.5 Ringkasan Tabel Komponen, ID, Label & Aturan Rotasi

| No | `key` | `partId` | `label` | Rumus (L × T) | Qty | `allowRotation` | Warna default |
|---|---|---|---|---|---|---|---|
| 1 | `side-left` | `cab-sisi-kiri` | Sisi Kiri Kabinet | `D × (inset ? Hc : Hc - 2T)` | 1 | `false` | `#2563EB` |
| 2 | `side-right` | `cab-sisi-kanan` | Sisi Kanan Kabinet | `D × (inset ? Hc : Hc - 2T)` | 1 | `false` | `#2563EB` |
| 3 | `top` | `cab-atas` | Papan Atas | `(inset ? W - 2T : W) × D` | 1 | `true` | `#0D9488` |
| 4 | `bottom` | `cab-bawah` | Papan Bawah | `(inset ? W - 2T : W) × D` | 1 | `true` | `#0D9488` |
| 5 | `back` | `cab-belakang` | Papan Belakang | `(W - 2T) × (Hc - 2T)` | 1 | `false` | `#64748B` |
| 6 | `shelf` | `cab-rak` | Rak Dalam | `(W - 2T - 2) × (D - Tb - 2)` | `shelfCount` | `true` | `#D97706` |
| 7 | `door-left` | `cab-pintu-kiri` | Pintu Kiri | `(single ? W - 2G : (W - 3G)/2) × (Hc - 2G)` | 1 (jika ada pintu) | `false` | `#E11D48` |
| 8 | `door-right` | `cab-pintu-kanan` | Pintu Kanan | `(W - 3G)/2 × (Hc - 2G)` | 1 (jika `double`) | `false` | `#E11D48` |
| 9 | `plinth-front` | `cab-plinth-depan` | Plinth Depan | `W × P` | 1 (jika plinth) | `false` | `#059669` |
| 10 | `plinth-back` | `cab-plinth-belakang` | Plinth Belakang | `W × P` | 1 (jika plinth) | `false` | `#059669` |
| 11 | `plinth-side-left` | `cab-plinth-kiri` | Plinth Sisi Kiri | `(D - 2T) × P` | 1 (jika plinth) | `true` | `#059669` |
| 12 | `plinth-side-right` | `cab-plinth-kanan` | Plinth Sisi Kanan | `(D - 2T) × P` | 1 (jika plinth) | `true` | `#059669` |

**Aturan rotasi (arah serat):**

- `allowRotation: false` untuk panel dengan arah serat **vertikal** (sisi kiri/kanan, papan belakang, pintu, plinth depan/belakang).
- `allowRotation: true` untuk panel dengan arah serat **horizontal** (atas, bawah, rak, plinth sisi kiri/kanan).
- Warna diambil dari `DEFAULT_PALETTE` (12 warna, lihat `SPEC.md` Bagian 3.1) atau dari palet tetap di `constants.ts`; **semua unit dengan `partId` sama memakai warna yang sama**.

### 4.6 Konversi ke `CutPart[]`

```ts
export function componentsToCutParts(
  components: readonly CabinetComponent[]
): CutPart[] {
  return components.map((c) => ({
    id: c.partId,
    label: c.label,
    width: c.width,
    height: c.height,
    quantity: c.quantity,
    allowRotation: c.allowRotation,
    color: c.color,
  }));
}

export function cabinetToCutParts(config: CabinetConfig): CutPart[] {
  const validation = validateCabinetConfig(config);
  if (!validation.valid) {
    throw new Error(`Konfigurasi kabinet tidak valid: ${validation.errors.join(' ')}`);
  }
  return componentsToCutParts(cabinetToComponents(config));
}
```

**Aturan penting konversi:**

- Nilai `width`, `height`, `quantity`, `allowRotation` diteruskan apa adanya tanpa pembulatan. Pembulatan hanya boleh dilakukan untuk **tampilan**.
- Tidak boleh ada `CutPart` dengan `width <= 0`, `height <= 0`, atau `quantity < 1`.
- `id` harus deterministik (`cab-…`) agar pengiriman ulang dari kabinet yang sama tidak membuat duplikat ID acak dan warna tetap konsisten.
- `cabinetToComponents` **tidak** bergantung pada `plinthMode`/`plinthRecess` (keduanya hanya untuk tampilan 3D).

### 4.7 Contoh Perhitungan Terverifikasi (Wajib Jadi Test Case)

**Input:** `W = 800`, `H = 2000`, `D = 500`, `T = 18`, `Tb = 6`, `topBottomType = 'inset'`, `shelfCount = 2`, `doorType = 'double'`, `G = 2`, `hasPlinth = true`, `plinthHeight = 100`.

`Hc = 2000 - 100 = 1900`.

| Komponen | Lebar | Tinggi | Qty |
|---|---|---|---|
| Sisi Kiri | 500 | 1900 | 1 |
| Sisi Kanan | 500 | 1900 | 1 |
| Papan Atas | 800 − 36 = **764** | 500 | 1 |
| Papan Bawah | **764** | 500 | 1 |
| Papan Belakang | **764** | 1900 − 36 = **1864** | 1 |
| Rak Dalam | 800 − 36 − 2 = **762** | 500 − 6 − 2 = **492** | 2 |
| Pintu Kiri | (800 − 6) / 2 = **397** | 1900 − 4 = **1896** | 1 |
| Pintu Kanan | **397** | **1896** | 1 |
| Plinth Depan | **800** | **100** | 1 |
| Plinth Belakang | **800** | **100** | 1 |
| Plinth Sisi Kiri | 500 − 36 = **464** | **100** | 1 |
| Plinth Sisi Kanan | **464** | **100** | 1 |

Total unit = **13 unit** dari 12 item komponen (2 sisi + 1 atap + 1 bawah + 1 belakang + 2 rak + 2 pintu + 4 plinth).

**Input overlay:** `topBottomType = 'overlay'` dengan nilai lain sama.

- Sisi Kiri/Kanan: `500 × (1900 − 36) = 500 × 1864`.
- Papan Atas/Bawah: `800 × 500`.
- Papan Belakang: tetap `764 × 1864` (karena `Hc - 2T` sama dengan tinggi dalam bodi).
- Komponen lain tidak berubah.

### 4.8 Matriks Edge Case & Unit Test Wajib (Fase 3D-1)

| Kasus Uji | Ekspektasi |
|---|---|
| Config default valid | `validateCabinetConfig` → `valid: true`, 0 error |
| `width <= 0`, `height <= 0`, `depth <= 0` | `valid: false` dengan pesan jelas; `cabinetToCutParts` melempar `Error` |
| `boardThickness <= 0` atau `backPanelThickness <= 0` | `valid: false` |
| `shelfCount = 0` | Tidak ada komponen `shelf` di hasil |
| `shelfCount = 5` | Komponen `shelf` qty 5 |
| `shelfCount = -1`, `6`, atau `2.5` | `valid: false` (integer 0–5) |
| `doorType = 'none'` | Tidak ada `door-left` maupun `door-right` |
| `doorType = 'single'` | Hanya `door-left`, lebar `W - 2G`, qty 1 |
| `doorType = 'double'` | `door-left` + `door-right`, masing-masing `(W - 3G)/2` |
| `doorGap` terlalu besar (`W - 2G <= 0` atau `W - 3G <= 0`) | `valid: false` |
| `hasPlinth = false` | Tidak ada komponen `plinth-*`; tinggi sisi = `H` (inset) atau `H - 2T` (overlay) |
| `hasPlinth = true`, `plinthHeight = 0` | `valid: false` |
| `plinthHeight >= height` | `valid: false` |
| `hasPlinth = true`, tinggi bodi `Hc <= 2T` (mis. `H = 120`, `P = 100`, `T = 18`) | `valid: false` |
| `depth <= boardThickness` (mis. `D = 18`, `T = 18`) | `valid: false` |
| `depth - boardThickness - 2 <= 0` untuk rak | `valid: false` (lebar/tinggi rak tidak valid) |
| `topBottomType = 'inset'` | sisi `D × Hc`, atas/bawah `(W - 2T) × D` |
| `topBottomType = 'overlay'` | sisi `D × (Hc - 2T)`, atas/bawah `W × D` |
| Semua pintu & sisi & papan belakang | `allowRotation === false`; atas, bawah, rak, plinth sisi `allowRotation === true` |
| Semua `CutPart` hasil konversi | `width > 0`, `height > 0`, `quantity` integer `>= 1`, `id` unik, `allowRotation` boolean |
| Input desimal (mis. `W = 800.5`, `kerf` tetap di optimizer) | Nilai diteruskan tanpa pembulatan (contoh: `800.5 - 36 = 764.5`) |
| Determinisme | Memanggil `cabinetToCutParts(config)` 2× menghasilkan array yang identik |
| Hasil `cabinetToCutParts` dikirim ke `runCutlistOptimization` (stok `1220×2440`, `kerf = 3`, `edgeTrim = 10`) | Tidak melempar error; seluruh komponen default masuk (tidak ada unplaced) dan `verifySheetInvariants` lulus untuk tiap lembar |
| `plinthMode`/`plinthRecess` berubah | `cabinetToCutParts` menghasilkan array identik (tidak memengaruhi rumus potong) |

Test dijalankan dengan **`node:test`** (sama seperti `src/lib/optimizer/optimizer.test.ts`), tanpa menambah dependensi.

---

## 5. Spesifikasi Visualisasi 3D & Interaksi (Fase 3D-2)

### 5.1 Tata Letak Tab

- **Header workspace** mendapat navigasi tab (`WorkspaceTabs.tsx`):
  - Tab 1: **`Optimasi Potong 2D`** (isi lama `CutlistWorkspace`, tidak berubah).
  - Tab 2: **`Desain Kabinet 3D`** (baru, `CabinetWorkspace`).
- Tab aktif disimpan di state `CutlistWorkspace` (`activeTab: 'cutlist' | 'cabinet3d'`), bukan di URL.
- Konten tab non-aktif **tidak dirender** (unmount) agar konteks WebGL tidak memakan GPU saat pengguna di tab 2D.
- Navigasi tab disembunyikan saat `@media print` (`.no-print`). Cetak hanya mencetak tab 2D sesuai `SPEC.md` Bagian 4.4.
- `CutlistWorkspace` tetap menjadi shell. Bila `activeTab === 'cutlist'`, tampilan 2D identik dengan sebelumnya.

**Tata letak `CabinetWorkspace`:**

- Desktop (`lg`): 2 kolom — kiri form parameter (`380–420px`, scroll mandiri), kanan kanvas 3D + toolbar + ringkasan komponen.
- Mobile (`< 1024px`): bertumpuk — form (bisa di-collapse) di atas, kanvas 3D tinggi minimal `360px`, lalu tabel komponen dan tombol kirim.
- Kanvas 3D dibungkus kartu putih dengan border `slate-200`, latar kanvas `#F8FAFC`, dan area kanvas `relative w-full h-[480px] lg:h-[calc(100vh-16rem)] min-h-[360px]`.

### 5.2 Form Parameter (`CabinetConfigForm.tsx`)

Field dipetakan langsung ke `CabinetConfig` dan `CabinetViewOptions`:

| Field UI | Properti | Default | Kontrol & Validasi |
|---|---|---|---|
| Dimensi Luar (grup) | `width`, `height`, `depth` | 800, 2000, 500 mm | Input angka sesuai `displayUnit` (konversi tampilan dari `formatters.ts`; state tetap mm). Tampilkan pesan error di bawah field. |
| Tebal Triplek Utama | `boardThickness` | 18 mm | Angka > 0 |
| Tebal Papan Belakang | `backPanelThickness` | 6 mm | Angka > 0 |
| Konstruksi Atas/Bawah | `topBottomType` | `inset` | Segmented: `Inset (masuk antar sisi)` / `Overlay (menutup sisi)` |
| Jumlah Rak Dalam | `shelfCount` | 2 | Stepper/angka 0–5 (integer) |
| Tipe Pintu | `doorType` | `double` | Segmented: `Tanpa Pintu` / `1 Pintu` / `2 Pintu` |
| Celah Pintu | `doorGap` | 2 mm | Angka >= 0; nonaktif jika `doorType = 'none'` |
| Plinth / Kaki | `hasPlinth` | `true` | Toggle |
| Tinggi Plinth | `plinthHeight` | 100 mm | Angka > 0; nonaktif jika `hasPlinth = false` |
| Tampilan Plinth | `plinthMode`, `plinthRecess` | `recessed`, 50 mm | Dropdown `Rata (flush)` / `Masuk (recessed)` + angka recess; nonaktif jika `hasPlinth = false` |

- Perubahan field langsung memperbarui model 3D (tanpa tombol "Terapkan"). Gunakan `useMemo` / debounce ringan `100–150 ms` untuk perhitungan agar mengetik angka panjang tetap mulus.
- Field yang error diberi border merah dan pesan teks. Saat config tidak valid, kanvas 3D **tidak** memanggil `cabinetToCutParts`; tampilkan placeholder aman ("Perbaiki dimensi kabinet untuk melihat model 3D") tanpa crash.
- Tampilkan ringkasan total: jumlah jenis komponen, total unit, dan estimasi luas papan (m²).

### 5.3 Konversi ke Koordinat 3D (`layout3d.ts`)

Ruang 3D memakai satuan **mm** dengan sumbu: `X` = kiri→kanan, `Y` = bawah→atas, `Z` = belakang→depan. Origin `(0,0,0)` di pojok kiri-belakang-bawah kabinet luar. Semua nilai adalah titik **pusat** papan (`position`) dan ukuran penuh (`size`).

1. **Sisi Kiri:** `size = [T, hSide, D]`, `position = [T/2, P + hSide/2, D/2]`.
2. **Sisi Kanan:** `size = [T, hSide, D]`, `position = [W - T/2, P + hSide/2, D/2]`.
   - `hSide = topBottomType === 'inset' ? Hc : Hc - 2T`.
3. **Papan Atas:**
   - Inset: `size = [W - 2T, T, D]`, `position = [W/2, P + Hc - T/2, D/2]`.
   - Overlay: `size = [W, T, D]`, `position = [W/2, P + Hc - T/2, D/2]`. (Karena `H = P + Hc`, posisi ini sama dengan `H - T/2` tanpa plinth.)
4. **Papan Bawah:**
   - Inset: `size = [W - 2T, T, D]`, `position = [W/2, P + T/2, D/2]`.
   - Overlay: `size = [W, T, D]`, `position = [W/2, P + T/2, D/2]`.
5. **Papan Belakang:** `size = [W - 2T, Hc - 2T, Tb]`, `position = [W/2, P + Hc/2, Tb/2]` (menempel di sisi belakang, `z = 0..Tb`).
6. **Rak Dalam ke-`i` (`i = 1..shelfCount`):**
   - `size = [innerWidth - SHELF_TOL, T, D - Tb - SHELF_TOL]` (sumbu lebar X, tebal Y, dalam Z).
   - `x = W/2`, `z = Tb + (D - Tb)/2` (rak berada di depan papan belakang, rata tengah kedalaman dalam; boleh sedikit mundur dari muka depan).
   - `y = P + T + i * ((Hc - 2T) / (shelfCount + 1))` (tinggi tengah tiap ruang), lalu kurangi/pusatkan pada tebal papan: `y = yRuang - T/2` dengan `yRuang = P + T + i * ((Hc - 2T) / (shelfCount + 1))`. Pastikan `y - T/2 >= P + T` dan `y + T/2 <= P + Hc - T`.
7. **Pintu (overlay di muka depan, `z = D`):**
   - `size = [doorW, Hc - 2G, T]`, `z = D + T/2`, `y = P + Hc/2`.
   - **Single:** `x = W/2`, `size.x = W - 2G`.
   - **Double:**
     - Kiri: `size.x = (W - 3G)/2`, `x = G + size.x/2`.
     - Kanan: `size.x = (W - 3G)/2`, `x = W - G - size.x/2`.
   - **Pivot engsel** (untuk animasi, Bagian 5.5):
     - Pintu kiri: engsel di `x = 0` (tepi kiri kabinet), `y = P + Hc/2`, `z = D` (muka depan).
     - Pintu kanan: engsel di `x = W` (tepi kanan kabinet), `y = P + Hc/2`, `z = D`.
     - Pintu single: engsel kiri.
8. **Plinth (jika `hasPlinth`):**
   - `recess = plinthMode === 'recessed' ? plinthRecess : 0`.
   - Plinth Depan: `size = [W, P, T]`, `position = [W/2, P/2, D - recess - T/2]`.
   - Plinth Belakang: `size = [W, P, T]`, `position = [W/2, P/2, recess + T/2]`.
   - Plinth Sisi Kiri: `size = [T, P, D - 2*recess - 2T]`, `position = [T/2, P/2, D/2]` (dibatasi di antara rel depan & belakang).
   - Plinth Sisi Kanan: `size = [T, P, D - 2*recess - 2T]`, `position = [W - T/2, P/2, D/2]`.
   - Jika `recess === 0`, semua seperti di atas tanpa pengurangan.
   - Karena `plinthRecess <= (D - 2T)/2` (Bagian 3.2), ukuran `D - 2*recess - 2T` selalu `>= 0`.

> Catatan implementasi: `layout3d.ts` mengembalikan `CabinetBox[]` **berisi 1 box per unit** (rak diulang `shelfCount` kali, pintu kiri & kanan terpisah, plinth 4 box). Fungsi ini murni dan tidak meng-import Three.js.

### 5.4 Kanvas WebGL (`CabinetCanvas3D.tsx`)

- Memakai `<Canvas>` dari `@react-three/fiber` dengan `dpr={[1, 2]}`, `shadows` (opsional ringan), `camera={{ position: [W * 1.3, H * 0.9, D * 3.2], fov: 35, near: 1, far: 100000 }}`.
- **Skala tampilan:** karena ukuran asli dalam mm (ratusan–ribuan), gunakan skala kamera/lighting yang proporsional terhadap `Math.max(W, H, D)`; tidak perlu mengonversi model ke meter, tetapi pastikan `near/far`, ukuran grid, dan `shadow camera` dihitung dari `baseSize = Math.max(W, H, D)`.
- **Pencahayaan:** `ambientLight` intensitas ~0.6 + `directionalLight` utama dari kiri-atas-depan + `directionalLight` pengisi lembut dari kanan-belakang. Kondisi bengkel terang, model terbaca jelas.
- **Latar:** warna solid `#F1F5F9` (atau `background` Canvas), plus grid lantai opsional (`<gridHelper>`) tipis di `y = 0` dengan ukuran `2.5 * baseSize`.
- **`OrbitControls` dari `@react-three/drei`:**
  - `enableRotate = true` (putar 360° horizontal dan vertikal, `minPolarAngle = 0.05`, `maxPolarAngle = Math.PI - 0.05`), `enableZoom = true` (`minDistance = baseSize * 0.6`, `maxDistance = baseSize * 6`), `enablePan = true` ringan, `enableDamping = true`, `dampingFactor = 0.08`.
  - Target awal di pusat kabinet `[W/2, H/2, D/2]`.
  - Tombol **`Reset Kamera`** di toolbar untuk mengembalikan posisi & target awal.
- **Material/tekstur kayu prosedural:**
  - Preset di `src/data/cabinetMaterials.ts`: minimal `Plywood Meranti` (coklat muda), `MDF Putih` (putih gading), `Oak Natural` (kuning keemasan), `Walnut Gelap` (coklat tua), plus `Kaca / Akrilik` opsional (opsional, boleh dilewati di rilis awal).
  - Tekstur dibuat dengan `THREE.CanvasTexture` (kanvas 2D digambar programatik: garis urat kayu + noise deterministik) atau cukup `MeshStandardMaterial` dengan `color` + `roughness` + `metalness` jika tekstur gambar tidak diperlukan. Tekstur **wajib di-memoize** per `materialId` dan di-dispose saat unmount.
  - Material papan belakang memakai warna lebih gelap/netral agar mudah dibedakan.
  - Tidak boleh ada pemuatan gambar eksternal (CDN).
- **Performa:** mesh per komponen memakai `BoxGeometry` bersama/reuse bila memungkinkan; jumlah mesh maksimal 1 + 2 + 2 + 1 + 5 + 2 + 4 = 17 objek (kecil). Tidak ada `useFrame` berat; animasi hanya pada grup pintu dan exploded offset.

### 5.5 Klik/Toggle Pintu & Animasi Engsel (`CabinetDoorGroup.tsx`)

- State `doorsOpen: boolean` di `CabinetWorkspace` (default `false`).
- **Interaksi:**
  - Klik pada mesh pintu (di kanvas) memanggil `onToggleDoors()`. Gunakan `onClick` R3F dengan `e.stopPropagation()`, dan `onPointerOver` mengubah kursor menjadi `pointer` + highlight ringan (mis. emissive/outline subtle).
  - Tombol toolbar **`Buka Pintu` / `Tutup Pintu`** melakukan hal yang sama. Jika `doorType === 'none'`, tombol ini tersembunyi/nonaktif.
- **Animasi engsel halus:**
  - Gunakan `useFrame` dengan interpolasi eksponensial: `current += (target - current) * (1 - Math.exp(-delta * speed))` dengan `speed ≈ 8` (selesai halus dalam ~0.4–0.6 detik). Tidak memakai `Math.random`.
  - Sudut buka target: `0` rad (tertutup) → `-Math.PI * 0.55` (≈ 99°, terbuka) untuk pintu berengsel kiri; `+Math.PI * 0.55` untuk pintu berengsel kanan. (Arah rotasi sumbu Y mengikuti konvensi R3F; pastikan pintu membuka ke arah depan/keluar, bukan menembus bodi.)
  - Pivot: buat `<group position={hingePoint}>` lalu mesh pintu diposisikan relatif terhadap pivot (`mesh x = doorWidth/2` untuk engsel kiri, `-doorWidth/2` untuk engsel kanan, `y = 0`, `z = T/2`). Rotasi diterapkan pada `<group>` di sumbu Y.
  - Pintu single juga terhubung ke toggle yang sama.

### 5.6 Mode Exploded View

- State `exploded: boolean` di `CabinetWorkspace` (default `false`).
- Setiap `CabinetBox` mendapat vektor offset keluar (`explodeVector`) yang dihitung deterministik dari jenis komponennya:
  - Sisi kiri: `(-1, 0, 0)`, Sisi kanan: `(+1, 0, 0)`.
  - Atas: `(0, +1, 0)`, Bawah: `(0, -1, 0)`.
  - Papan belakang: `(0, 0, -1)`.
  - Rak ke-`i`: `(0, 0, +1)` dengan faktor sedikit lebih kecil.
  - Pintu kiri: `(-0.35, 0, +1.4)`; Pintu kanan: `(+0.35, 0, +1.4)` (maju ke depan dan sedikit ke luar).
  - Plinth depan: `(0, 0, +1)`; plinth belakang `(0, 0, -1)`; plinth sisi `(±1, 0, 0)`.
- Besar perpindahan: `explodeDistance = baseSize * 0.18` (dikalikan faktor per komponen di atas), lalu dianimasikan halus dengan interpolasi eksponensial yang sama seperti pintu (`progress 0..1`).
- Saat exploded view aktif, label kecil nama komponen (`<Html>` dari drei) di dekat tiap mesh bersifat **opsional**. Jika dipakai, pastikan `pointer-events: none` dan tidak mengganggu performa.
- Efek visual tambahan: garis tepi tipis (`<Edges>` dari drei dengan warna `#334155`, threshold 30) pada tiap papan agar sambungan dan batas papan terbaca jelas seperti gambar teknik.

### 5.7 Toolbar Tampilan (`CabinetViewToolbar.tsx`)

Berisi kontrol ringan di atas kanvas:

- **`Buka Pintu` / `Tutup Pintu`** (toggle; nonaktif jika tanpa pintu).
- **`Exploded View`** (toggle).
- **Material kayu** (dropdown atau pil swatch dari `CABINET_MATERIALS`).
- **`Reset Kamera`**.
- **`Tampilkan Papan Belakang`** (toggle, default aktif) — hanya visual, tidak mengubah `CutPart[]`.
- Info ringkas: total komponen & unit.

### 5.8 Tabel Ringkas Komponen (`CabinetPartsPreview.tsx`)

- Menampilkan tabel `CabinetComponent[]` (semua baris, atau dikelompokkan per komponen): `Komponen`, `Ukuran (unit tampilan)`, `Qty`, `Bahan` (`18 mm` / `6 mm`), `Rotasi` (`Bebas` / `Terkunci`).
- Nilai mengikuti `displayUnit` proyek (`mm`/`cm`) memakai `formatDimension` dari `src/lib/formatters.ts`.
- Menampilkan total: `X jenis komponen · Y unit`.
- Tabel ini hanya pratinjau; sumber data tetap `cabinetToCutParts`.

### 5.9 Tombol `Kirim ke Kalkulator Potong →`

Alur saat tombol diklik:

1. Validasi `CabinetConfig` ulang. Jika tidak valid, tombol nonaktif dan tooltip menjelaskan alasannya.
2. Hitung `parts = cabinetToCutParts(config)`.
3. **Jika daftar potongan 2D saat ini kosong (`state.parts.length === 0`)**: langsung panggil aksi pengiriman.
4. **Jika sudah ada potongan di 2D**: tampilkan dialog konfirmasi singkat dengan 2 pilihan:
   - **`Ganti Semua Potongan`** (default utama): mengganti seluruh `state.parts` dengan hasil kabinet.
   - **`Batal`**.
   - (Opsional bila disetujui kemudian: `Tambahkan ke Daftar` untuk menambahkan hasil kabinet di belakang potongan yang ada dengan ID unik.)
5. Aksi pengiriman di `useCutlistState`: tambahkan **`setParts(parts: CutPart[])`** yang menyimpan `parts` ke state proyek (lewat `commitState`, sehingga ikut tersimpan di `localStorage`). `projectName` **tidak** diubah otomatis; nilainya tetap seperti yang ada.
6. Setelah state terbarui, `CutlistWorkspace` mengganti `activeTab` ke `'cutlist'` (`Optimasi Potong 2D`).
7. Tab 2D otomatis menghitung ulang `runCutlistOptimization` lewat `useMemo` yang sudah ada (tanpa perubahan pada hook optimizer). Semua komponen yang tidak muat (mis. karena stok kecil) ditangani validator/optimizer seperti biasa.
8. Tampilkan toast/notifikasi singkat non-blocking di tab 2D: `"13 komponen kabinet dikirim ke kalkulator potong"`.
9. **Jangan** menyimpan state tab 3D `doorsOpen`/`exploded` ke `CutlistProjectState` (cukup di state komponen). Config kabinet boleh disimpan di key `localStorage` terpisah (mis. `cutlist_cabinet_config_v1`) lewat `useCabinetState` dengan guard yang sama seperti `storage.ts`; jika belum disetujui, simpan di memori saja.

**Kontrak integrasi** (perubahan minimal pada file existing):

| File existing | Perubahan yang diizinkan |
|---|---|
| `src/hooks/useCutlistState.ts` | Tambah `setParts: (parts: CutPart[]) => void` pada interface & implementasi. Tidak mengubah logika lain. |
| `src/components/workspace/CutlistWorkspace.tsx` | Tambah state `activeTab`, render `WorkspaceTabs`, dan render `CabinetWorkspace` saat tab 3D aktif. Isi tab 2D tidak berubah. |
| `src/types/cutlist.ts` | **TIDAK diubah.** |
| `src/lib/optimizer/*` | **TIDAK diubah.** |
| `src/components/visualizer/SheetCanvasSvg.tsx` | **TIDAK diubah.** |

### 5.10 Aksesibilitas & Responsif

- Semua tombol memiliki `aria-label`/`aria-pressed` untuk toggle.
- Kanvas 3D memiliki fallback teks jika WebGL tidak tersedia (error boundary / `onError`): tampilkan pesan "Browser tidak mendukung WebGL" dan tabel komponen tetap tampil.
- Tidak ada horizontal overflow pada lebar `375px`.
- Warna teks dan kontrol memenuhi kontras di atas latar terang (konsisten dengan `SPEC.md` Bagian 4.1.2).

---

## 6. Rencana Pengerjaan Bertahap (2 Fase)

Sama seperti `SPEC.md` Bagian 5, setiap fase diakhiri **gerbang konfirmasi wajib**. Agent hanya mengerjakan satu fase dalam satu waktu.

| Fase | Fokus | Dependensi baru | Status |
|---|---|---|---|
| **3D-1** | Kontrak tipe, validasi, rumus `cabinetToCutParts`, `layout3d`, unit test | Tidak ada | `[ ] Menunggu` |
| **3D-2** | Instalasi Three.js, tab UI, kanvas 3D, interaksi, integrasi kirim ke 2D | `three`, `@types/three`, `@react-three/fiber@^9`, `@react-three/drei@^10` | `[ ] Menunggu` |

### 6.1 Fase 3D-1 — Logika Rumus `cabinetToCutParts` & Unit Test

**Tujuan:** Seluruh logika pemecahan kabinet selesai, murni, deterministik, dan terverifikasi tanpa menyentuh UI maupun dependensi 3D.

**Cakupan file:**

- `src/types/cabinet.ts` — semua interface & tipe di Bagian 3.
- `src/lib/cabinet/constants.ts` — `DEFAULT_CABINET_CONFIG`, `DEFAULT_CABINET_VIEW_OPTIONS`, `CABINET_LIMITS`, `SHELF_TOLERANCE_MM = 2`, daftar ID/label/warna komponen.
- `src/lib/cabinet/validator.ts` — `CabinetValidationResult { valid: boolean; errors: string[] }` dan `validateCabinetConfig(config)`.
- `src/lib/cabinet/components.ts` — `cabinetToComponents(config): CabinetComponent[]`.
- `src/lib/cabinet/toCutParts.ts` — `componentsToCutParts`, `cabinetToCutParts`.
- `src/lib/cabinet/layout3d.ts` — `cabinetToBoxes(config): CabinetBox[]` (murni angka).
- `src/lib/cabinet/index.ts` — re-export publik.
- `src/lib/cabinet/cabinet.test.ts` — unit test `node:test` yang mencakup seluruh Bagian 4.7 dan 4.8, termasuk uji integrasi ringan ke `runCutlistOptimization` + `verifySheetInvariants` (hanya meng-import, tidak mengubah optimizer).

**Di luar cakupan fase ini (jangan dikerjakan):** instalasi paket 3D, komponen React, kanvas WebGL, styling, perubahan `CutlistWorkspace`.

**Exit criteria:**

- `npx tsc --noEmit` lulus 0 error.
- Seluruh unit test `cabinet.test.ts` dan test optimizer lama lulus.
- Tidak ada perubahan pada `src/lib/optimizer/`, `SheetCanvasSvg.tsx`, dan `src/types/cutlist.ts`.
- **Checkpoint wajib:** berhenti, laporkan hasil, minta konfirmasi sebelum Fase 3D-2.

**Perintah verifikasi yang disarankan:**

```bash
npx tsc --noEmit
node --experimental-strip-types --test src/lib/cabinet/cabinet.test.ts
```

> Catatan: test runner mengikuti cara proyek saat ini menjalankan `src/lib/optimizer/optimizer.test.ts`. Bila perlu flag/loader tambahan, jangan tambah dependensi baru tanpa persetujuan; gunakan konfigurasi Node yang sudah tersedia atau `npx tsx` hanya jika sudah ada di proyek.

### 6.2 Fase 3D-2 — Instalasi Three.js, UI Tab & Kanvas 3D

**Tujuan:** Fitur 3D interaktif dan integrasi ke kalkulator 2D selesai dan dapat dipakai.

**Langkah:**

1. Pasang dependensi: `three @types/three @react-three/fiber@^9 @react-three/drei@^10`. Catat versi terpasang.
2. Buat `src/data/cabinetMaterials.ts` (minimal 4 preset material kayu).
3. Buat `src/hooks/useCabinetState.ts` (state `CabinetConfig`, `CabinetViewOptions`, validasi, memo komponen/CutPart/Box).
4. Buat komponen `src/components/cabinet3d/`:
   - `CabinetConfigForm.tsx`
   - `CabinetPartsPreview.tsx`
   - `CabinetBoxMesh.tsx`, `CabinetDoorGroup.tsx`
   - `CabinetCanvas3D.tsx` (di-`dynamic` import dengan `ssr: false` dari `CabinetWorkspace.tsx`)
   - `CabinetViewToolbar.tsx`
   - `SendTo2DButton.tsx`
   - `CabinetWorkspace.tsx`
5. Update minimal `useCutlistState.ts` (`setParts`) dan `CutlistWorkspace.tsx` (tab + integrasi `CabinetWorkspace`). Tambah `WorkspaceTabs.tsx`.
6. Pastikan `@media print` tidak berubah dan tab 3D tidak ikut tercetak.

**Di luar cakupan:** mengubah optimizer 2D, mengubah `SheetCanvasSvg.tsx`, fitur save/load file 3D, library UI baru selain yang sudah ada.

**Exit criteria:**

- `npm install` sukses; `npx tsc --noEmit` dan `npm run build` lulus tanpa error.
- Tab 2D tetap berfungsi identik (regresi dicek dengan membuka tab 2D, memuat preset, dan melihat kanvas SVG).
- Orbit 360° dan zoom bekerja; pintu dapat dibuka/tutup dari klik mesh dan toolbar dengan animasi halus; Exploded View melepas komponen; material kayu dapat diganti.
- Tombol `Kirim ke Kalkulator Potong →` mengirim `CutPart[]` ke state 2D, berpindah tab otomatis, dan denah SVG menampilkan hasilnya.
- Tidak ada error hydration di console Next.js; tidak ada horizontal overflow di 375px.
- **Checkpoint wajib:** berhenti, laporkan hasil verifikasi (termasuk hal yang belum bisa dicek visual), dan minta konfirmasi.

---

## 7. Hard Rules Tambahan untuk Fitur 3D

1. **Jangan mengubah** `src/lib/optimizer/*`, `src/types/cutlist.ts`, dan `src/components/visualizer/SheetCanvasSvg.tsx`.
2. **Jangan menambahkan** library WebGL/3D selain `three`, `@types/three`, `@react-three/fiber`, dan `@react-three/drei` yang disetujui.
3. **Jangan meng-import** Three.js di `src/lib/cabinet/` atau di luar `src/components/cabinet3d/`.
4. **Jangan memuat** aset eksternal (CDN, gambar, font) untuk 3D. Tekstur kayu dibuat prosedural.
5. **Jangan memakai** `any`, `@ts-ignore`, `@ts-expect-error`, atau `as unknown as …`.
6. **Jangan memakai** `Math.random()` untuk geometri/animasi. Semua posisi dan arah deterministik.
7. Semua dimensi state internal tetap `mm`. Konversi `cm` hanya untuk tampilan.
8. Pemanggilan Three.js hanya di sisi klien (`'use client'`, `dynamic(..., { ssr: false })`).
9. Ikuti format laporan checkpoint di `SPEC.md` Bagian 5.3.

---

## 8. Checklist Penerimaan Akhir (Setelah Fase 3D-2)

- [ ] Tab `Desain Kabinet 3D` terpisah dari tab `Optimasi Potong 2D`.
- [ ] Perubahan parameter `width`, `height`, `depth`, `boardThickness`, `backPanelThickness`, `topBottomType`, `shelfCount`, `doorType`, `doorGap`, `hasPlinth`, `plinthHeight` langsung memperbarui model 3D dan tabel komponen.
- [ ] Seluruh rumus Bagian 4 lulus unit test, termasuk contoh terverifikasi Bagian 4.7 dan seluruh edge case Bagian 4.8.
- [ ] Pintu dapat dibuka/ditutup dengan animasi engsel halus; mode exploded melepas komponen.
- [ ] Material kayu dapat dipilih dan diterapkan pada model.
- [ ] Tombol `Kirim ke Kalkulator Potong →` mengganti daftar potongan 2D (dengan konfirmasi bila sudah ada isinya), berpindah tab otomatis, dan optimizer 2D menampilkan denah SVG native.
- [ ] `SheetCanvasSvg.tsx` dan `src/lib/optimizer/` tidak berubah.
- [ ] `npx tsc --noEmit` dan `npm run build` lulus; tidak ada error runtime di browser.
