db = db.getSiblingDB("db_fastboat");

// Helper: mengambil tahap scan terdalam (COLLSCAN / IXSCAN)
function getScanStage(plan) {
  if (!plan) return "UNKNOWN";
  if (plan.inputStage) return getScanStage(plan.inputStage);
  if (plan.inputStages && plan.inputStages.length > 0) return getScanStage(plan.inputStages[0]);
  return plan.stage;
}

// Helper: mengecek apakah terjadi blocking SORT di memori
function adaSortMemori(plan) {
  if (!plan) return false;
  if (plan.stage === "SORT") return true;
  if (plan.inputStage) return adaSortMemori(plan.inputStage);
  return false;
}

// Helper: jalankan explain 3 kali dan ambil waktu nilai tengah (median)
function ukurExplainMedian(buatCursor) {
  const daftarWaktu = [];
  let hasilTerakhir = null;

  for (let i = 0; i < 3; i++) {
    hasilTerakhir = buatCursor().explain("executionStats");
    daftarWaktu.push(hasilTerakhir.executionStats.executionTimeMillis);
  }

  const terurut = [...daftarWaktu].sort((a, b) => a - b);
  const stats = hasilTerakhir.executionStats;
  const plan = hasilTerakhir.queryPlanner.winningPlan;

  return {
    scanStage: getScanStage(plan),
    blockingSort: adaSortMemori(plan),
    nReturned: stats.nReturned,
    totalKeysExamined: stats.totalKeysExamined,
    totalDocsExamined: stats.totalDocsExamined,
    waktu3KaliMs: daftarWaktu,
    medianWaktuMs: terurut[1]
  };
}

// Bersihkan seluruh indeks lama (selain _id) agar pengujian ulang dari nol selalu konsisten
db.transaksi.dropIndexes();
db.penumpang.dropIndexes();
db.kapal.dropIndexes();
db.jadwal.dropIndexes();

// =========================================================================
// QUERY 1: Indeks Majemuk Aturan ESR pada koleksi transaksi
// E (Equality): metode_bayar = "QRIS"
// S (Sort)    : tgl_pesan DESC (-1)
// R (Range)   : total_bayar >= 200000
// =========================================================================
const q1 = () =>
  db.transaksi
    .find({ metode_bayar: "QRIS", total_bayar: { $gte: 200000 } })
    .sort({ tgl_pesan: -1 });

print("=== QUERY 1 (ESR - transaksi): SEBELUM INDEKS ===");
printjson(ukurExplainMedian(q1));

print("-> Membuat Compound Index ESR { metode_bayar: 1, tgl_pesan: -1, total_bayar: 1 }");
db.transaksi.createIndex({ metode_bayar: 1, tgl_pesan: -1, total_bayar: 1 }, { name: "idx_esr_metode_tgl_total" });

print("=== QUERY 1 (ESR - transaksi): SESUDAH INDEKS ===");
printjson(ukurExplainMedian(q1));

// =========================================================================
// QUERY 2: Indeks Unik pada koleksi penumpang (no_hp)
// =========================================================================
const q2 = () => db.penumpang.find({ no_hp: "081210000150" });

print("\n=== QUERY 2 (UNIQUE - penumpang): SEBELUM INDEKS ===");
printjson(ukurExplainMedian(q2));

print("-> Membuat Unique Index { no_hp: 1 }");
db.penumpang.createIndex({ no_hp: 1 }, { unique: true, name: "idx_unique_no_hp" });

print("=== QUERY 2 (UNIQUE - penumpang): SESUDAH INDEKS ===");
printjson(ukurExplainMedian(q2));

// =========================================================================
// QUERY 3: Indeks Multikey pada koleksi transaksi (array layanan_tambahan)
// =========================================================================
const q3 = () => db.transaksi.find({ layanan_tambahan: "Prioritas Boarding" });

print("\n=== QUERY 3 (MULTIKEY - transaksi): SEBELUM INDEKS ===");
printjson(ukurExplainMedian(q3));

print("-> Membuat Multikey Index { layanan_tambahan: 1 }");
db.transaksi.createIndex({ layanan_tambahan: 1 }, { name: "idx_multikey_layanan" });

print("=== QUERY 3 (MULTIKEY - transaksi): SESUDAH INDEKS ===");
printjson(ukurExplainMedian(q3));

// =========================================================================
// INDEKS KE-4: Indeks Teks pada koleksi kapal (nama_kapal)
// =========================================================================
print("\n-> Membuat Text Index { nama_kapal: 'text' } pada koleksi kapal");
db.kapal.createIndex({ nama_kapal: "text" }, { name: "idx_text_nama_kapal" });

print("-> Uji pencarian teks ($text: 'Express', limit 3):");
printjson(
  db.kapal
    .find({ $text: { $search: "Express" } }, { nama_kapal: 1, kapasitas: 1 })
    .limit(3)
    .toArray()
);

// =========================================================================
// DAFTAR SELURUH INDEKS AKTIF
// =========================================================================
print("\n=== DAFTAR INDEKS AKTIF ===");
print("Indeks transaksi:");
printjson(db.transaksi.getIndexes());
print("Indeks penumpang:");
printjson(db.penumpang.getIndexes());
print("Indeks kapal:");
printjson(db.kapal.getIndexes());