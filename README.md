# Projek NoSQL MongoDB — Sistem Reservasi Tiket Fast Boat (Kusamba – Nusa Penida)

**Kelompok 4** — Mata Kuliah Basis Data Lanjut

## 1. Deskripsi Singkat
Repositori ini berisi implementasi migrasi basis data relasional (MySQL 3NF) ke basis data NoSQL berorientasi dokumen menggunakan **MongoDB Atlas (Tier M0)** pada studi kasus Sistem Reservasi Tiket Fast Boat rute Kusamba – Nusa Penida (`db_fastboat`).

Basis data terdiri atas 4 koleksi utama:
- `kapal` (30 dokumen)
- `jadwal` (120 dokumen)
- `penumpang` (200 dokumen, menerapkan *embedding* `kategori_harga`)
- `transaksi` (5.000 dokumen, menerapkan *referencing* ke `penumpang` dan `jadwal`)

## 2. Prasyarat
- **MongoDB Shell (`mongosh`)** versi terbaru
- **MongoDB Database Tools** (`mongodump` & `mongorestore`)
- Akses ke klaster **MongoDB Atlas** (`ProjekNoSQL`) dengan kredensial *Database User* yang terdaftar dan IP yang diizinkan pada *Network Access*.

## 3. Struktur Direktori
```text
ProjekNoSQL_Kelompok4_Paket/
├── README.md
├── skrip/
│   ├── 01_schema.js
│   ├── 02_seed.js
│   ├── 03_crud.js
│   ├── 04_aggregation.js
│   ├── 05_indeks_explain.js
│   └── 06_pengujian.js
├── dump/
│   └── db_fastboat/
└── bukti/