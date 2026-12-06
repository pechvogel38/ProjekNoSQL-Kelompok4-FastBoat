db = db.getSiblingDB("db_fastboat");

// 1. Top 10 pendapatan kotor armada kapal per bulan (Sep-Okt 2026)
print("=== 1. TOP 10 PENDAPATAN KOTOR PER KAPAL PER BULAN ===");
printjson(
  db.transaksi.aggregate([
    { $match: { tgl_pesan: { $gte: "2026-09-01", $lte: "2026-10-31" } } },
    {
      $lookup: {
        from: "jadwal",
        localField: "jadwal_id",
        foreignField: "_id",
        as: "info_jadwal"
      }
    },
    { $unwind: "$info_jadwal" },
    {
      $lookup: {
        from: "kapal",
        localField: "info_jadwal.kapal_id",
        foreignField: "_id",
        as: "info_kapal"
      }
    },
    { $unwind: "$info_kapal" },
    {
      $group: {
        _id: {
          bulan: { $substrBytes: ["$info_jadwal.tgl_berangkat", 0, 7] },
          nama_kapal: "$info_kapal.nama_kapal"
        },
        total_pendapatan: { $sum: "$total_bayar" },
        total_tiket_terjual: { $sum: "$jml_tiket" }
      }
    },
    {
      $project: {
        _id: 0,
        bulan: "$_id.bulan",
        nama_kapal: "$_id.nama_kapal",
        total_pendapatan: 1,
        total_tiket_terjual: 1
      }
    },
    { $sort: { total_pendapatan: -1 } },
    { $limit: 10 }
  ]).toArray()
);

// 2. Top 5 penumpang dengan frekuensi transaksi tertinggi (pelanggan setia)
print("\n=== 2. TOP 5 PENUMPANG DENGAN FREKUENSI TRANSAKSI TERTINGGI ===");
printjson(
  db.transaksi.aggregate([
    { $match: { jml_tiket: { $gte: 1 } } },
    {
      $group: {
        _id: "$penumpang_id",
        frekuensi_transaksi: { $sum: 1 },
        total_belanja: { $sum: "$total_bayar" }
      }
    },
    { $sort: { frekuensi_transaksi: -1, total_belanja: -1 } },
    { $limit: 5 },
    {
      $lookup: {
        from: "penumpang",
        localField: "_id",
        foreignField: "_id",
        as: "info_pnp"
      }
    },
    { $unwind: "$info_pnp" },
    {
      $project: {
        _id: 0,
        penumpang_id: "$_id",
        nama_pnp: "$info_pnp.nama_pnp",
        kategori: "$info_pnp.kategori_harga.kategori",
        frekuensi_transaksi: 1,
        total_belanja: 1
      }
    }
  ]).toArray()
);

// 3. Perbandingan rata-rata jumlah tiket terjual: Cuaca "Cerah" vs "Gelombang Tinggi"
print("\n=== 3. PERBANDINGAN RATA-RATA TIKET: CERAH VS GELOMBANG TINGGI ===");
printjson(
  db.jadwal.aggregate([
    { $match: { status_cuaca: { $in: ["Cerah", "Gelombang Tinggi"] } } },
    {
      $lookup: {
        from: "transaksi",
        localField: "_id",
        foreignField: "jadwal_id",
        as: "trx"
      }
    },
    { $unwind: "$trx" },
    {
      $group: {
        _id: "$status_cuaca",
        rata_rata_tiket: { $avg: "$trx.jml_tiket" },
        total_tiket: { $sum: "$trx.jml_tiket" },
        jumlah_transaksi: { $sum: 1 }
      }
    },
    {
      $project: {
        _id: 0,
        status_cuaca: "$_id",
        rata_rata_tiket: { $round: ["$rata_rata_tiket", 2] },
        total_tiket: 1,
        jumlah_transaksi: 1
      }
    },
    { $sort: { rata_rata_tiket: -1 } }
  ]).toArray()
);

// 4. Jam keberangkatan dengan rasio keterisian (permintaan vs kapasitas) tertinggi
print("\n=== 4. RASIO OKUPANSI KURSI BERDASARKAN JAM KEBERANGKATAN ===");
printjson(
  db.transaksi.aggregate([
    { $match: { tgl_pesan: { $gte: "2026-09-01", $lte: "2026-10-31" } } },
    {
      $group: {
        _id: "$jadwal_id",
        tiket_terjual: { $sum: "$jml_tiket" }
      }
    },
    {
      $lookup: {
        from: "jadwal",
        localField: "_id",
        foreignField: "_id",
        as: "info_jadwal"
      }
    },
    { $unwind: "$info_jadwal" },
    {
      $lookup: {
        from: "kapal",
        localField: "info_jadwal.kapal_id",
        foreignField: "_id",
        as: "info_kapal"
      }
    },
    { $unwind: "$info_kapal" },
    {
      $project: {
        waktu: "$info_jadwal.waktu",
        rasio_okupansi_persen: {
          $multiply: [{ $divide: ["$tiket_terjual", "$info_kapal.kapasitas"] }, 100]
        }
      }
    },
    {
      $group: {
        _id: "$waktu",
        rata_rata_okupansi_persen: { $avg: "$rasio_okupansi_persen" },
        total_jadwal: { $sum: 1 }
      }
    },
    {
      $project: {
        _id: 0,
        jam_keberangkatan: "$_id",
        rata_rata_okupansi_persen: { $round: ["$rata_rata_okupansi_persen", 2] },
        total_jadwal: 1
      }
    },
    { $sort: { rata_rata_okupansi_persen: -1 } }
  ]).toArray()
);

// 5. Metode pembayaran terbanyak oleh penumpang kategori "WNA"
print("\n=== 5. METODE PEMBAYARAN TERBANYAK OLEH PENUMPANG WNA ===");
printjson(
  db.penumpang.aggregate([
    { $match: { "kategori_harga.kategori": "WNA" } },
    {
      $lookup: {
        from: "transaksi",
        localField: "_id",
        foreignField: "penumpang_id",
        as: "trx"
      }
    },
    { $unwind: "$trx" },
    {
      $group: {
        _id: "$trx.metode_bayar",
        jumlah_penggunaan: { $sum: 1 },
        total_nominal: { $sum: "$trx.total_bayar" }
      }
    },
    {
      $project: {
        _id: 0,
        metode_bayar: "$_id",
        jumlah_penggunaan: 1,
        total_nominal: 1
      }
    },
    { $sort: { jumlah_penggunaan: -1 } }
  ]).toArray()
);

// 6. Top 5 armada kapal dengan frekuensi pelayaran (trip) tertinggi pada September 2026
print("\n=== 6. TOP 5 ARMADA KAPAL DENGAN TRIP TERTINGGI (SEPTEMBER 2026) ===");
printjson(
  db.jadwal.aggregate([
    { $match: { tgl_berangkat: { $gte: "2026-09-01", $lte: "2026-09-30" } } },
    {
      $group: {
        _id: "$kapal_id",
        jumlah_trip: { $sum: 1 }
      }
    },
    { $sort: { jumlah_trip: -1 } },
    { $limit: 5 },
    {
      $lookup: {
        from: "kapal",
        localField: "_id",
        foreignField: "_id",
        as: "info_kapal"
      }
    },
    { $unwind: "$info_kapal" },
    {
      $project: {
        _id: 0,
        kapal_id: "$_id",
        nama_kapal: "$info_kapal.nama_kapal",
        jumlah_trip: 1
      }
    }
  ]).toArray()
);