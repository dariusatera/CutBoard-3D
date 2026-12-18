# CutBoard 3D

**CutBoard 3D** adalah aplikasi web 100% client-side untuk menghitung pola potong material lembaran (triplek, MDF, blockboard, dll.) dengan algoritma **2D Guillotine Bin-Packing**, presisi milimeter, kerf gergaji, dan edge trim. Selain kalkulator potong, aplikasi ini punya **desain 3D bebas** untuk menyusun papan/komponen furnitur lalu mengirimkannya langsung ke kalkulator potong.

Semua perhitungan berjalan di browser. Tidak ada backend, tidak ada API key, dan data proyek tersimpan otomatis di `localStorage`.

## Dokumentasi Screenshot

### 1. Desain 3D (Bebas)

![Desain 3D Bebas](docs/screenshots/03-desain-3d.png)

Kanvas 3D interaktif untuk menyusun papan furnitur dari nol atau dari template siap pakai (Kabinet, Meja, Kursi, Rak Terbuka).

Fungsi utama:
- **Template Awal**: muat preset rakitan dan lihat ringkasan dimensinya.
- **Tambah Papan**: menambah papan baru ke kanvas.
- **Geser / Putar**: mengubah mode gizmo 3D (translasi sumbu atau rotasi 90°).
- **Snap**: langkah geser 1 mm atau 5 mm agar rapi.
- **Grid & Garis Tepi**: tampilkan/sembunyikan grid lantai dan garis tepi papan.
- **Reset Kamera**: mengembalikan sudut pandang kamera.
- **Material**: pilih tampilan material (Plywood Meranti, MDF Putih, Oak Natural, Walnut Gelap) dan terapkan ke semua papan.
- **Inspector Papan**: edit nama, ukuran, posisi, rotasi, dan material papan yang dipilih.
- **Daftar Komponen**: lihat semua papan, pilih, duplikasi, atau hapus.
- **Dimensi Total**: indikator Panjang × Lebar × Tinggi rakitan yang dihitung real-time.
- **Kirim ke Kalkulator Potong**: mengirim komponen 3D sebagai daftar potongan ke tab kalkulator. Jika daftar potong 2D sudah berisi data, muncul konfirmasi sebelum mengganti.

Shortcut keyboard: `G` (geser), `R` (putar), `D` (duplikasi), `Delete`/`Backspace` (hapus papan terpilih).

### 2. Kalkulator Potong Triplek

![Kalkulator Potong Triplek](docs/screenshots/01-kalkulator-potong.png)

Halaman utama untuk menghitung pola potong optimal dan menampilkannya sebagai diagram SVG.

Fungsi utama:
- **Proyek & Satuan**: ganti nama proyek, tampilan mm/cm, muat data contoh, atau reset proyek.
- **Bahan Baku Lembaran**: atur nama material, lebar (X), panjang (Y), tebal kerf, trim tepi 4 sisi, dan harga per lembar (opsional).
- **Pengaturan Heuristik**:
  - Strategi pemilihan ruang kosong: `BEST_SHORT_SIDE_FIT` atau `BEST_AREA_FIT`.
  - Aturan belah guillotine: `MAXIMIZE_SINGLE_REMNANT` (default, mengejar satu sisa terbesar utuh dan menumpuk potongan di kolom kiri), `SHORTER_LEFTOVER_AXIS`, atau `LONGER_LEFTOVER_AXIS`.
  - Batas minimal sisa layak simpan.
- **Daftar Potongan (Cutlist)**: tambah, edit, duplikasi, hapus, atur jumlah, dan kunci/izinkan rotasi 90° per komponen.
- **Ringkasan Hasil**: jumlah lembar terpakai, estimasi biaya, efisiensi bahan, total sisa, dan jumlah potongan terpasang.
- **Diagram Pola Potong SVG**:
  - Garis ukur atas dan kiri (lebar × panjang papan).
  - Kotak potongan berwarna, label nama dan dimensi, penanda rotasi.
  - Arsiran sisa kecil/scrap (abu-abu), sisa layak simpan (kuning/amber), margin edge trim, dan jalur kerf.
  - Paginasi per lembar, tombol "Lihat Semua Lembar", hover untuk menyorot potongan di diagram dan tabel, serta tooltip detail.
- **Tabel Rekap**: daftar potongan per lembar (koordinat X/Y, ukuran, orientasi) dan daftar sisa layak simpan.
- **Cetak Laporan**: mode cetak menyertakan setiap lembar beserta tabel potongannya per halaman.

## Cara Pakai Singkat

1. Buka tab **2. Kalkulator Potong Triplek**.
2. Isi ukuran papan, kerf, dan trim (atau pilih data contoh).
3. Tambahkan komponen di **Daftar Potongan** (nama, lebar, panjang, qty, izinkan rotasi).
4. Hasil optimasi dan diagram SVG langsung diperbarui.
5. Gunakan tombol **Cetak Laporan** untuk membawa pola potong ke workshop.

Atau mulai dari tab **1. Desain 3D (Bebas)**: pilih template/tambah papan, atur posisi, lalu klik **Kirim ke Kalkulator Potong →**.

## Teknologi

- Next.js 15 (App Router) + React 19 + TypeScript
- Tailwind CSS v4
- Three.js + React Three Fiber + Drei untuk kanvas 3D
- SVG native untuk diagram potong 2D
- `localStorage` untuk penyimpanan proyek dan rakitan 3D
- Node.js built-in test runner untuk unit test logika murni

## Struktur Folder

```
src/
  app/                  Halaman dan layout Next.js
  components/
    assembly3d/         UI desain 3D bebas (kanvas, toolbar, inspector, daftar, preset)
    inputs/             Form bahan baku, daftar potongan, preset proyek
    summary/            Metrik efisiensi, tabel rekap, peringatan
    ui/                 Komponen UI dasar (Button, Card, Input, Badge)
    visualizer/         SVG pola potong, paginasi, tooltip
    workspace/          Tab utama dan tata letak workspace
  data/                 Preset proyek dan material
  hooks/                State React (cutlist 2D dan rakitan 3D)
  lib/
    optimizer/          Algoritma guillotine, geometri, validasi, test
    assembly/           Logika murni rakitan 3D, konversi ke CutPart, test
    cabinet/            Logika kabinet (kalkulasi komponen & layout 3D), test
    formatters.ts       Format angka/dimensi
    storage.ts          Akses localStorage
  types/                Tipe TypeScript bersama
docs/screenshots/       Dokumentasi gambar README
```

## Setup Lokal

Prasyarat: **Node.js 20+** (disarankan 22 atau lebih baru) dan npm.

1. Install dependensi:

   ```bash
   npm install
   ```

2. Jalankan mode pengembangan:

   ```bash
   npm run dev
   ```

3. Buka [http://localhost:3000](http://localhost:3000) di browser.

Tidak ada variabel lingkungan (`.env`) yang diperlukan. Aplikasi tidak memakai layanan eksternal.

## Build Produksi

```bash
npm run build
npm start
```

`npm run build` menghasilkan output standalone Next.js. Aplikasi bisa di-host di layanan statis/Node mana pun yang mendukung Next.js.

## Pemeriksaan & Unit Test

Typecheck:

```bash
npx tsc --noEmit
```

Unit test logika murni (Node 22.15+ dengan dukungan TypeScript strip):

```bash
node --experimental-strip-types --test src/lib/cabinet/cabinet.test.ts src/lib/assembly/assembly.test.ts
```

## Catatan Data

- Proyek 2D disimpan di `localStorage` dengan kunci `material-cutlist-optimizer:project:v1`.
- Rakitan 3D disimpan di `localStorage` dengan kunci `cutlist_assembly_v1`.
- Data lama yang masih memakai aturan belah sebelumnya otomatis dimigrasikan ke `MAXIMIZE_SINGLE_REMNANT`.
- Semua satuan internal dalam milimeter (mm).
