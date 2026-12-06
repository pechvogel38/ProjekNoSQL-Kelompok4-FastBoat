db = db.getSiblingDB("db_fastboat");

// 1. Bersihkan data lama dengan deleteMany({}) agar validator TIDAK hilang
db.transaksi.deleteMany({});
db.jadwal.deleteMany({});
db.penumpang.deleteMany({});
db.kapal.deleteMany({});

// Generator angka acak berbenih tetap (Mulberry32) agar hasil selalu identik
function buatPRNG(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = buatPRNG(20261129);
const pilih = (arr) => arr[Math.floor(rand() * arr.length)];
const pad = (num, len) => String(num).padStart(len, "0");

// =========================================================================
// 2. SEED KOLEKSI KAPAL (30 dokumen)
// =========================================================================
const awalanKapal = ["Tribuana", "Kusamba", "Nusa Penida", "Gangga", "Sanur", "Bali", "Samudra", "Lembongan", "Surya", "Cakra"];
const akhiranKapal = ["Express", "Fast Boat", "Star", "Jaya", "Cruise", "Bahari"];
const daftarFasilitas = ["AC", "Life Jacket", "Toilet", "WiFi", "Musik", "Dek Atas", "Air Mineral"];

const dataKapal = [];
for (let i = 1; i <= 30; i++) {
  const nama = awalanKapal[(i - 1) % awalanKapal.length] + " " + akhiranKapal[Math.floor((i - 1) / 5) % akhiranKapal.length] + " " + i;
  const kapasitas = [60, 80, 100, 120, 150][Math.floor(rand() * 5)];
  const jmlFas = 2 + Math.floor(rand() * 4);
  const fasSet = new Set(["Life Jacket"]);
  while (fasSet.size < jmlFas) fasSet.add(pilih(daftarFasilitas));

  dataKapal.push({
    _id: "K" + pad(i, 3),
    nama_kapal: nama,
    kapasitas: kapasitas,
    fasilitas: Array.from(fasSet)
  });
}
db.kapal.insertMany(dataKapal);

// =========================================================================
// 3. SEED KOLEKSI JADWAL (120 dokumen: September & Oktober 2026)
// =========================================================================
const jamBerangkat = ["07:00", "09:30", "13:00", "15:00"];
const daftarCuaca = [
  { cuaca: "Cerah", risiko: "Rendah" },
  { cuaca: "Cerah", risiko: "Rendah" },
  { cuaca: "Berawan", risiko: "Sedang" },
  { cuaca: "Hujan", risiko: "Sedang" },
  { cuaca: "Gelombang Tinggi", risiko: "Tinggi" }
];

const dataJadwal = [];
for (let i = 1; i <= 120; i++) {
  const bulan = i <= 70 ? "09" : "10";
  const hari = pad(1 + Math.floor(rand() * 28), 2);
  const kondisi = pilih(daftarCuaca);
  // Kapal K001-K005 dibuat sedikit lebih sering berlayar agar tren analitik terlihat jelas
  const kapalIdx = rand() < 0.4 ? (1 + Math.floor(rand() * 5)) : (1 + Math.floor(rand() * 30));

  dataJadwal.push({
    _id: "J" + pad(i, 4),
    tgl_berangkat: `2026-${bulan}-${hari}`,
    waktu: pilih(jamBerangkat),
    status_cuaca: kondisi.cuaca,
    tk_risiko: kondisi.risiko,
    kapal_id: "K" + pad(kapalIdx, 3)
  });
}
db.jadwal.insertMany(dataJadwal);

// =========================================================================
// 4. SEED KOLEKSI PENUMPANG (200 dokumen, no_hp unik)
// =========================================================================
const namaLokal = ["I Made Surya", "Ni Putu Ayu", "I Wayan Gede", "Ni Luh Sari", "I Komang Adi", "Ni Kadek Dewi", "I Ketut Budi", "Ida Bagus Putra"];
const namaWNI = ["Budi Santoso", "Siti Rahmawati", "Andi Pratama", "Dewi Lestari", "Rizky Hidayat", "Nadia Kusuma", "Fajar Nugroho", "Rina Kartika"];
const namaWNA = ["Liam O'Connor", "Emma Watson", "Kenji Takahashi", "Sophia Miller", "Lucas Silva", "Hannah Weber", "Noah Smith", "Chloe Martin"];

const dataPenumpang = [];
for (let i = 1; i <= 200; i++) {
  const r = rand();
  let kat, harga, nama;
  if (r < 0.4) {
    kat = "Lokal"; harga = 50000; nama = pilih(namaLokal) + " " + i;
  } else if (r < 0.75) {
    kat = "WNI"; harga = 100000; nama = pilih(namaWNI) + " " + i;
  } else {
    kat = "WNA"; harga = 200000; nama = pilih(namaWNA) + " " + i;
  }

  dataPenumpang.push({
    _id: "P" + pad(i, 4),
    nama_pnp: nama,
    no_hp: "0812" + pad(10000000 + i, 8),
    kategori_harga: {
      kategori: kat,
      harga_satuan: harga
    }
  });
}
db.penumpang.insertMany(dataPenumpang);

// =========================================================================
// 5. SEED KOLEKSI TRANSAKSI (5.000 dokumen, insert per batch 1.000)
// =========================================================================
const metodeUmum = ["QRIS", "Transfer Bank", "Tunai", "E-Wallet", "Kartu Kredit"];
const metodeWNA = ["Kartu Kredit", "Kartu Kredit", "Kartu Kredit", "E-Wallet", "Transfer Bank"];
const daftarLayanan = ["Asuransi", "Antar Jemput", "Bagasi Ekstra", "Snack", "Prioritas Boarding"];

let batch = [];
for (let i = 1; i <= 5000; i++) {
  const pnp = pilih(dataPenumpang);
  const jdw = pilih(dataJadwal);

  // Saat cuaca Cerah cenderung pesan lebih banyak tiket daripada Gelombang Tinggi
  const jmlTiket = jdw.status_cuaca === "Gelombang Tinggi"
    ? (1 + Math.floor(rand() * 2))
    : (1 + Math.floor(rand() * 5));

  const metode = pnp.kategori_harga.kategori === "WNA" ? pilih(metodeWNA) : pilih(metodeUmum);
  const jmlLayanan = Math.floor(rand() * 3); // 0 sampai 2 layanan tambahan
  const laySet = new Set();
  while (laySet.size < jmlLayanan) laySet.add(pilih(daftarLayanan));

  batch.push({
    _id: "TRX" + pad(i, 5),
    tgl_pesan: jdw.tgl_berangkat,
    jml_tiket: jmlTiket,
    total_bayar: jmlTiket * pnp.kategori_harga.harga_satuan,
    metode_bayar: metode,
    penumpang_id: pnp._id,
    jadwal_id: jdw._id,
    layanan_tambahan: Array.from(laySet)
  });

  if (batch.length === 1000) {
    db.transaksi.insertMany(batch);
    batch = [];
  }
}

print("=== SEEDING DATA SINTETIS BERBENIH TETAP SELESAI ===");
print("Jumlah Kapal     : " + db.kapal.countDocuments());
print("Jumlah Jadwal    : " + db.jadwal.countDocuments());
print("Jumlah Penumpang : " + db.penumpang.countDocuments());
print("Jumlah Transaksi : " + db.transaksi.countDocuments());