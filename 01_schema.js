db = db.getSiblingDB("db_fastboat");

// Bersihkan koleksi lama agar skrip bisa dijalankan berulang dari nol
db.transaksi.drop();
db.jadwal.drop();
db.penumpang.drop();
db.kapal.drop();

// 1. Koleksi kapal (Referencing + array fasilitas)
db.createCollection("kapal", {
  validationLevel: "strict",
  validationAction: "error",
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["_id", "nama_kapal", "kapasitas", "fasilitas"],
      properties: {
        _id: { bsonType: "string" },
        nama_kapal: { bsonType: "string" },
        kapasitas: { bsonType: "number", minimum: 1 },
        fasilitas: {
          bsonType: "array",
          items: { bsonType: "string" }
        }
      }
    }
  }
});

// 2. Koleksi jadwal (Referencing ke kapal)
db.createCollection("jadwal", {
  validationLevel: "strict",
  validationAction: "error",
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["_id", "tgl_berangkat", "waktu", "status_cuaca", "tk_risiko", "kapal_id"],
      properties: {
        _id: { bsonType: "string" },
        tgl_berangkat: { bsonType: "string" },
        waktu: { bsonType: "string" },
        status_cuaca: {
          enum: ["Cerah", "Berawan", "Hujan", "Gelombang Tinggi"]
        },
        tk_risiko: {
          enum: ["Rendah", "Sedang", "Tinggi"]
        },
        kapal_id: { bsonType: "string" }
      }
    }
  }
});

// 3. Koleksi penumpang (Embedding kategori_harga)
db.createCollection("penumpang", {
  validationLevel: "strict",
  validationAction: "error",
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["_id", "nama_pnp", "no_hp", "kategori_harga"],
      properties: {
        _id: { bsonType: "string" },
        nama_pnp: { bsonType: "string" },
        no_hp: { bsonType: "string" },
        kategori_harga: {
          bsonType: "object",
          required: ["kategori", "harga_satuan"],
          properties: {
            kategori: { enum: ["Lokal", "WNI", "WNA"] },
            harga_satuan: { bsonType: "number", minimum: 0 }
          }
        }
      }
    }
  }
});

// 4. Koleksi transaksi (Referencing ke penumpang & jadwal + array layanan_tambahan)
db.createCollection("transaksi", {
  validationLevel: "strict",
  validationAction: "error",
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["_id", "tgl_pesan", "jml_tiket", "total_bayar", "metode_bayar", "penumpang_id", "jadwal_id", "layanan_tambahan"],
      properties: {
        _id: { bsonType: "string" },
        tgl_pesan: { bsonType: "string" },
        jml_tiket: { bsonType: "number", minimum: 1 },
        total_bayar: { bsonType: "number", minimum: 0 },
        metode_bayar: {
          enum: ["QRIS", "Transfer Bank", "Tunai", "E-Wallet", "Kartu Kredit"]
        },
        penumpang_id: { bsonType: "string" },
        jadwal_id: { bsonType: "string" },
        layanan_tambahan: {
          bsonType: "array",
          items: { bsonType: "string" }
        }
      }
    }
  }
});

print("=== 1. KOLEKSI DENGAN VALIDATOR STRICT BERHASIL DIBUAT ===");
printjson(db.getCollectionNames());

// =========================================================================
// 4 PERCOBAAN DATA TIDAK VALID (WAJIB DITOLAK VALIDATOR)
// =========================================================================
print("\n=== 2. PENGUJIAN 4 PENOLAKAN VALIDATOR ===");

// Uji Tolak 1: Kapasitas kapal < 1
try {
  db.kapal.insertOne({ _id: "K_BAD", nama_kapal: "Kapal Rusak", kapasitas: 0, fasilitas: ["AC"] });
  print("Uji 1 GAGAL: Data tidak valid malah diterima!");
} catch (e) {
  print("Uji 1 BERHASIL DITOLAK (kapal kapasitas 0) -> " + e.codeName + ": " + e.message);
}

// Uji Tolak 2: Status cuaca di luar enum
try {
  db.jadwal.insertOne({
    _id: "J_BAD", tgl_berangkat: "2026-09-01", waktu: "07:00",
    status_cuaca: "Badai Salju", tk_risiko: "Tinggi", kapal_id: "K001"
  });
  print("Uji 2 GAGAL: Data tidak valid malah diterima!");
} catch (e) {
  print("Uji 2 BERHASIL DITOLAK (jadwal cuaca tidak valid) -> " + e.codeName + ": " + e.message);
}

// Uji Tolak 3: Kategori harga embedded di luar enum
try {
  db.penumpang.insertOne({
    _id: "P_BAD", nama_pnp: "Tester Error", no_hp: "081000000000",
    kategori_harga: { kategori: "VIP", harga_satuan: 500000 }
  });
  print("Uji 3 GAGAL: Data tidak valid malah diterima!");
} catch (e) {
  print("Uji 3 BERHASIL DITOLAK (penumpang kategori VIP) -> " + e.codeName + ": " + e.message);
}

// Uji Tolak 4: Metode bayar tidak valid & jml_tiket 0
try {
  db.transaksi.insertOne({
    _id: "TRX_BAD", tgl_pesan: "2026-09-01", jml_tiket: 0, total_bayar: 0,
    metode_bayar: "Crypto", penumpang_id: "P0001", jadwal_id: "J001", layanan_tambahan: []
  });
  print("Uji 4 GAGAL: Data tidak valid malah diterima!");
} catch (e) {
  print("Uji 4 BERHASIL DITOLAK (transaksi Crypto & tiket 0) -> " + e.codeName + ": " + e.message);
}