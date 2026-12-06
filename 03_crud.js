db = db.getSiblingDB("db_fastboat");

// Bersihkan sisa data uji jika skrip dijalankan ulang
db.penumpang.deleteMany({ _id: { $in: ["P9001", "P9002", "P9003"] } });
db.kapal.deleteOne({ _id: "K901" });

print("==================================================");
print("A. OPERASI CREATE (3 Operasi)");
print("==================================================");

// 1. Create - insertOne
print("\n[1] insertOne: Tambah 1 penumpang uji (P9001)");
printjson(
  db.penumpang.insertOne({
    _id: "P9001",
    nama_pnp: "Ni Luh Putu Sari",
    no_hp: "081999000001",
    kategori_harga: { kategori: "WNI", harga_satuan: 100000 }
  })
);

// 2. Create - insertMany
print("\n[2] insertMany: Tambah 2 penumpang uji (P9002, P9003)");
printjson(
  db.penumpang.insertMany([
    {
      _id: "P9002",
      nama_pnp: "I Gede Pratama",
      no_hp: "081999000002",
      kategori_harga: { kategori: "WNI", harga_satuan: 100000 }
    },
    {
      _id: "P9003",
      nama_pnp: "Alex Johnson",
      no_hp: "081999000003",
      kategori_harga: { kategori: "WNA", harga_satuan: 200000 }
    }
  ])
);

// 3. Create - upsert (updateOne dengan upsert: true)
print("\n[3] upsert: Tambah kapal uji (K901) jika belum ada");
printjson(
  db.kapal.updateOne(
    { _id: "K901" },
    {
      $set: {
        nama_kapal: "Uji Express 901",
        kapasitas: 90,
        fasilitas: ["AC", "Life Jacket"]
      }
    },
    { upsert: true }
  )
);

print("\n==================================================");
print("B. OPERASI READ (6 Operasi)");
print("==================================================");

// 4. Read - Operator Perbandingan ($gte)
print("\n[4] Read Perbandingan: Transaksi dengan jml_tiket >= 4 dan total_bayar >= 800000 (limit 3)");
printjson(
  db.transaksi
    .find({ jml_tiket: { $gte: 4 }, total_bayar: { $gte: 800000 } })
    .limit(3)
    .toArray()
);

// 5. Read - Operator Logika ($and dan $or)
print("\n[5] Read Logika: Jadwal September dengan cuaca Gelombang Tinggi ATAU Hujan (limit 3)");
printjson(
  db.jadwal
    .find({
      $and: [
        { tgl_berangkat: { $gte: "2026-09-01", $lte: "2026-09-30" } },
        { $or: [{ status_cuaca: "Gelombang Tinggi" }, { status_cuaca: "Hujan" }] }
      ]
    })
    .limit(3)
    .toArray()
);

// 6. Read - Query Array ($all)
print("\n[6] Read Array: Kapal yang memiliki fasilitas AC dan WiFi sekaligus (limit 3)");
printjson(
  db.kapal
    .find({ fasilitas: { $all: ["AC", "WiFi"] } })
    .limit(3)
    .toArray()
);

// 7. Read - Pencarian Pola ($regex)
print("\n[7] Read $regex: Penumpang dengan nama mengandung 'Surya' (case-insensitive, limit 3)");
printjson(
  db.penumpang
    .find({ nama_pnp: { $regex: /surya/i } })
    .limit(3)
    .toArray()
);

// 8. Read - Notasi Titik (Dot Notation pada embedded document)
print("\n[8] Read Notasi Titik: Penumpang kategori WNA dengan harga_satuan 200000 (limit 3)");
printjson(
  db.penumpang
    .find({
      "kategori_harga.kategori": "WNA",
      "kategori_harga.harga_satuan": 200000
    })
    .limit(3)
    .toArray()
);

// 9. Read - Proyeksi + Sort + Limit
print("\n[9] Read Proyeksi, Sort & Limit: 5 transaksi dengan total_bayar tertinggi");
printjson(
  db.transaksi
    .find(
      {},
      { _id: 1, tgl_pesan: 1, jml_tiket: 1, total_bayar: 1, metode_bayar: 1 }
    )
    .sort({ total_bayar: -1 })
    .limit(5)
    .toArray()
);

print("\n==================================================");
print("C. OPERASI UPDATE (4 Operasi)");
print("==================================================");

// 10. Update - $set (termasuk field embedded)
print("\n[10] Update $set: Ubah no_hp dan kategori harga penumpang P9001 menjadi Lokal");
printjson(
  db.penumpang.updateOne(
    { _id: "P9001" },
    {
      $set: {
        no_hp: "081888777666",
        "kategori_harga.kategori": "Lokal",
        "kategori_harga.harga_satuan": 50000
      }
    }
  )
);

// 11. Update - $inc
print("\n[11] Update $inc: Tambah kapasitas kapal K901 sebanyak +10 kursi");
printjson(
  db.kapal.updateOne(
    { _id: "K901" },
    { $inc: { kapasitas: 10 } }
  )
);

// 12. Update - Operator Array ($addToSet)
print("\n[12] Update Array ($addToSet): Tambah fasilitas WiFi dan Dek Atas ke kapal K901");
printjson(
  db.kapal.updateOne(
    { _id: "K901" },
    { $addToSet: { fasilitas: { $each: ["WiFi", "Dek Atas"] } } }
  )
);
print("-> Kondisi K901 setelah $inc dan $addToSet:");
printjson(db.kapal.findOne({ _id: "K901" }));

// 13. Update - updateMany
print("\n[13] Update updateMany: Ubah kategori P9002 & P9003 menjadi Lokal (50000)");
printjson(
  db.penumpang.updateMany(
    { _id: { $in: ["P9002", "P9003"] } },
    {
      $set: {
        "kategori_harga.kategori": "Lokal",
        "kategori_harga.harga_satuan": 50000
      }
    }
  )
);

print("\n==================================================");
print("D. OPERASI DELETE (2 Operasi)");
print("==================================================");

// 14. Delete - deleteOne
print("\n[14] Delete deleteOne: Hapus kapal uji K901");
printjson(db.kapal.deleteOne({ _id: "K901" }));

// 15. Delete - deleteMany
print("\n[15] Delete deleteMany: Hapus semua penumpang uji (P9001, P9002, P9003)");
printjson(
  db.penumpang.deleteMany({ _id: { $in: ["P9001", "P9002", "P9003"] } })
);

print("\n=== VERIFIKASI JUMLAH DATA TETAP UTUH ===");
print("Kapal: " + db.kapal.countDocuments() + " | Penumpang: " + db.penumpang.countDocuments());