db = db.getSiblingDB("db_fastboat");

// Bersihkan sisa data uji jika skrip dijalankan ulang
db.penumpang.deleteMany({ _id: { $in: ["P9991", "P9992"] } });
db.kapal.deleteMany({ _id: { $in: ["K9991", "K9992"] } });
db.jadwal.deleteOne({ _id: "J9992" });
db.transaksi.deleteOne({ _id: "TRX9992" });

let lulus = 0;
let gagal = 0;

function jalankanUji(kode, jenis, deskripsi, fn) {
  try {
    const ok = fn();
    if (ok) {
      lulus++;
      print(`[LULUS] ${kode} (${jenis}) - ${deskripsi}`);
    } else {
      gagal++;
      print(`[GAGAL] ${kode} (${jenis}) - ${deskripsi}`);
    }
  } catch (e) {
    gagal++;
    print(`[GAGAL] ${kode} (${jenis}) - ${deskripsi} | Error: ${e.message}`);
  }
}

function getScanStage(plan) {
  if (!plan) return "UNKNOWN";
  if (plan.inputStage) return getScanStage(plan.inputStage);
  if (plan.inputStages && plan.inputStages.length > 0) return getScanStage(plan.inputStages[0]);
  return plan.stage;
}

print("=================================================================");
print("  PENGUJIAN OTOMATIS BASIS DATA db_fastboat (15 KASUS UJI)       ");
print("=================================================================");

// --- 11 KASUS UJI POSITIF ---

// TC-01: Verifikasi keberadaan 4 koleksi utama
jalankanUji("TC-01", "Positif", "Verifikasi keberadaan 4 koleksi utama", () => {
  const cols = db.getCollectionNames();
  return ["kapal", "jadwal", "penumpang", "transaksi"].every((c) => cols.includes(c));
});

// TC-02: Verifikasi jumlah dokumen hasil seeding
jalankanUji("TC-02", "Positif", "Verifikasi jumlah dokumen hasil seeding (30, 120, 200, 5.000)", () => {
  return (
    db.kapal.countDocuments() === 30 &&
    db.jadwal.countDocuments() === 120 &&
    db.penumpang.countDocuments() === 200 &&
    db.transaksi.countDocuments() === 5000
  );
});

// TC-03: Verifikasi struktur embedded kategori_harga
jalankanUji("TC-03", "Positif", "Verifikasi struktur embedded kategori_harga", () => {
  const p = db.penumpang.findOne({});
  return (
    p !== null &&
    p.kategori_harga !== undefined &&
    ["Lokal", "WNI", "WNA"].includes(p.kategori_harga.kategori) &&
    typeof p.kategori_harga.harga_satuan === "number"
  );
});

// TC-04: Uji insertOne dan findOne dokumen baru
jalankanUji("TC-04", "Positif", "Uji insertOne dan findOne dokumen baru (P9991)", () => {
  db.penumpang.insertOne({
    _id: "P9991",
    nama_pnp: "Pengujian Otomatis",
    no_hp: "089999999991",
    kategori_harga: { kategori: "WNI", harga_satuan: 100000 }
  });
  const cek = db.penumpang.findOne({ _id: "P9991" });
  return cek !== null && cek.nama_pnp === "Pengujian Otomatis";
});

// TC-05: Uji updateOne ($set pada embedded)
jalankanUji("TC-05", "Positif", "Uji updateOne ($set pada embedded kategori_harga)", () => {
  db.penumpang.updateOne(
    { _id: "P9991" },
    { $set: { "kategori_harga.kategori": "Lokal", "kategori_harga.harga_satuan": 50000 } }
  );
  const cek = db.penumpang.findOne({ _id: "P9991" });
  return cek.kategori_harga.kategori === "Lokal" && cek.kategori_harga.harga_satuan === 50000;
});

// TC-06: Uji updateOne ($addToSet pada array)
jalankanUji("TC-06", "Positif", "Uji updateOne ($addToSet pada array fasilitas)", () => {
  db.kapal.insertOne({
    _id: "K9991",
    nama_kapal: "Kapal Uji Otomatis",
    kapasitas: 80,
    fasilitas: ["AC"]
  });
  db.kapal.updateOne({ _id: "K9991" }, { $addToSet: { fasilitas: "WiFi" } });
  db.kapal.updateOne({ _id: "K9991" }, { $addToSet: { fasilitas: "WiFi" } }); // tes anti-duplikat
  const cek = db.kapal.findOne({ _id: "K9991" });
  db.kapal.deleteOne({ _id: "K9991" });
  return cek.fasilitas.length === 2 && cek.fasilitas.includes("WiFi");
});

// TC-07: Uji deleteOne dokumen uji
jalankanUji("TC-07", "Positif", "Uji deleteOne dokumen uji (P9991)", () => {
  const res = db.penumpang.deleteOne({ _id: "P9991" });
  return res.deletedCount === 1;
});

// TC-08: Uji pipeline agregasi pendapatan kapal
jalankanUji("TC-08", "Positif", "Uji pipeline agregasi pendapatan kapal", () => {
  const res = db.transaksi
    .aggregate([
      { $match: { tgl_pesan: { $gte: "2026-09-01", $lte: "2026-10-31" } } },
      { $lookup: { from: "jadwal", localField: "jadwal_id", foreignField: "_id", as: "j" } },
      { $unwind: "$j" },
      { $group: { _id: "$j.kapal_id", total: { $sum: "$total_bayar" } } },
      { $sort: { total: -1 } },
      { $limit: 5 }
    ])
    .toArray();
  return res.length === 5 && res[0].total >= res[1].total;
});

// TC-09: Uji pipeline perbandingan cuaca
jalankanUji("TC-09", "Positif", "Uji pipeline perbandingan cuaca (Cerah vs Gelombang Tinggi)", () => {
  const res = db.jadwal
    .aggregate([
      { $match: { status_cuaca: { $in: ["Cerah", "Gelombang Tinggi"] } } },
      { $lookup: { from: "transaksi", localField: "_id", foreignField: "jadwal_id", as: "trx" } },
      { $unwind: "$trx" },
      { $group: { _id: "$status_cuaca", rata_rata: { $avg: "$trx.jml_tiket" } } }
    ])
    .toArray();
  return res.length === 2;
});

// TC-10: Uji explain Q1 memakai IXSCAN
jalankanUji("TC-10", "Positif", "Uji explain Q1 memakai IXSCAN (ESR)", () => {
  const exp = db.transaksi
    .find({ metode_bayar: "QRIS", total_bayar: { $gte: 200000 } })
    .sort({ tgl_pesan: -1 })
    .explain("executionStats");
  return getScanStage(exp.queryPlanner.winningPlan) === "IXSCAN";
});

// TC-11: Uji pencarian indeks teks pada kapal
jalankanUji("TC-11", "Positif", "Uji pencarian indeks teks pada kapal ('Express')", () => {
  const res = db.kapal.find({ $text: { $search: "Express" } }).toArray();
  return res.length > 0 && res.every((k) => k.nama_kapal.includes("Express"));
});

// --- 4 KASUS UJI NEGATIF ---

// TC-12: Sisip kapal dengan kapasitas 0
jalankanUji("TC-12", "Negatif", "Sisip kapal dengan kapasitas 0 ditolak validator", () => {
  try {
    db.kapal.insertOne({
      _id: "K9992",
      nama_kapal: "Kapal Invalid",
      kapasitas: 0,
      fasilitas: ["AC"]
    });
    return false;
  } catch (e) {
    return e.code === 121 || e.message.includes("Document failed validation");
  }
});

// TC-13: Sisip jadwal dengan cuaca di luar enum
jalankanUji("TC-13", "Negatif", "Sisip jadwal dengan cuaca di luar enum ditolak validator", () => {
  try {
    db.jadwal.insertOne({
      _id: "J9992",
      tgl_berangkat: "2026-09-15",
      waktu: "07:00",
      status_cuaca: "Badai Salju",
      tk_risiko: "Tinggi",
      kapal_id: "K001"
    });
    return false;
  } catch (e) {
    return e.code === 121 || e.message.includes("Document failed validation");
  }
});

// TC-14: Sisip transaksi dengan jml_tiket: -2
jalankanUji("TC-14", "Negatif", "Sisip transaksi dengan jml_tiket: -2 ditolak validator", () => {
  try {
    db.transaksi.insertOne({
      _id: "TRX9992",
      tgl_pesan: "2026-09-15",
      jml_tiket: -2,
      total_bayar: 100000,
      metode_bayar: "QRIS",
      penumpang_id: "P0001",
      jadwal_id: "J001",
      layanan_tambahan: ["Asuransi"]
    });
    return false;
  } catch (e) {
    return e.code === 121 || e.message.includes("Document failed validation");
  }
});

// TC-15: Sisip penumpang dengan no_hp duplikat
jalankanUji("TC-15", "Negatif", "Sisip penumpang dengan no_hp duplikat ditolak Unique Index", () => {
  const existing = db.penumpang.findOne({});
  try {
    db.penumpang.insertOne({
      _id: "P9992",
      nama_pnp: "Penumpang Duplikat",
      no_hp: existing.no_hp,
      kategori_harga: { kategori: "WNI", harga_satuan: 100000 }
    });
    return false;
  } catch (e) {
    return e.code === 11000 || e.message.includes("E11000");
  }
});

print("=================================================================");
print(`  RINGKASAN HASIL: ${lulus}/15 LULUS | ${gagal} GAGAL`);
print("=================================================================");