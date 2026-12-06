const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middlewares/authMiddleware");
const router = express.Router();

// ----- MIDDLEWARE (GURU) -----
const isGuru = (req, res, next) => {
  if (req.user && req.user.role === "guru") {
    next();
  } else {
    return res.status(403).json({
      status: "error",
      message: "Akses ditolak: Fitur ini hanya bisa digunakan oleh guru.",
    });
  }
};

router.use(verifyToken);
router.use(isGuru);

// query untuk menampilkan jadwal kelas di dashboard guru
router.get("/dashboard", async (req, res) => {
  const id_guru = req.user.id_user;

  try {
    // query untuk mengambil lama waktu mengajar
    const sqlStats = `
            SELECT 
                COALESCE(SUM(CASE WHEN pi.status = 'Selesai' THEN TIMESTAMPDIFF(MINUTE, pi.jam_mulai_les, pi.jam_selesai_les) ELSE 0 END) / 60, 0) AS total_jam_mengajar,
                COUNT(DISTINCT p.id_murid) AS jumlah_murid_aktif,
                COUNT(CASE WHEN pi.status = 'Mendatang' THEN 1 END) AS total_sesi_aktif
            FROM pendaftaran_item pi
            JOIN pendaftaran p ON pi.id_daftar = p.id_daftar
            JOIN jadwal j ON pi.id_jadwal = j.id_jadwal
            JOIN jadwal_kesediaan jk ON j.id_kesediaan = jk.id_kesediaan
            WHERE jk.id_guru = ?
        `;

    // query untuk mengambil jadwal yang ada di rentang seminggu
    const sqlJadwalTerdekat = `
            SELECT 
                pi.id_penditem,
                pi.tanggal_mulai AS tanggal_sesi,
                pi.jam_mulai_les,
                pi.jam_selesai_les,
                u.nama AS nama_murid,
                tp.tingkat,
                tp.jenjang,
                mp.nama AS nama_mapel,
                pi.status
            FROM pendaftaran_item pi
            JOIN pendaftaran p ON pi.id_daftar = p.id_daftar
            JOIN user u ON p.id_murid = u.id_user
            JOIN murid m ON u.id_user = m.id_murid
            LEFT JOIN tingkat_pendidikan tp ON m.id_pendidikan = tp.id_pendidikan
            JOIN mata_pelajaran mp ON pi.id_mapel = mp.id_mapel
            JOIN jadwal j ON pi.id_jadwal = j.id_jadwal
            JOIN jadwal_kesediaan jk ON j.id_kesediaan = jk.id_kesediaan
            WHERE jk.id_guru = ? 
              AND pi.tanggal_mulai >= CURDATE()
            ORDER BY pi.tanggal_mulai ASC, pi.jam_mulai_les ASC
            LIMIT 3
        `;

    // query untuk mengambil req kelas yang baru aja dibuat
    const sqlPermintaanKelas = `
            SELECT 
                pi.id_penditem,
                pi.tanggal_mulai AS tanggal_sesi,
                pi.jam_mulai_les,
                u.nama AS nama_murid,
                tp.tingkat,
                tp.jenjang,
                mp.nama AS nama_mapel
            FROM pendaftaran_item pi
            JOIN pendaftaran p ON pi.id_daftar = p.id_daftar
            JOIN user u ON p.id_murid = u.id_user
            JOIN murid m ON u.id_user = m.id_murid
            LEFT JOIN tingkat_pendidikan tp ON m.id_pendidikan = tp.id_pendidikan
            JOIN mata_pelajaran mp ON pi.id_mapel = mp.id_mapel
            JOIN jadwal j ON pi.id_jadwal = j.id_jadwal
            JOIN jadwal_kesediaan jk ON j.id_kesediaan = jk.id_kesediaan
            WHERE jk.id_guru = ? 
              AND pi.status = 'Mendatang'
              AND pi.tanggal_mulai >= CURDATE()
            ORDER BY pi.id_penditem DESC
            LIMIT 2
        `;

    const sqlVerifikasi = `
            SELECT status_verifikasi, catatan_verifikasi
            FROM guru
            WHERE id_guru = ?
        `;

    // query yang perlu dieksekusi terdapat 4 query sehingga menggunakan Promise.all untuk memudahkan menjalankan query nya
    const [
      [statsResult],
      [jadwalResult],
      [permintaanResult],
      [verifikasiResult],
    ] = await Promise.all([
      db.query(sqlStats, [id_guru]),
      db.query(sqlJadwalTerdekat, [id_guru]),
      db.query(sqlPermintaanKelas, [id_guru]),
      db.query(sqlVerifikasi, [id_guru]),
    ]);

    // menyusun response sesuai yang diminta dashboard page
    const dashboardData = {
      verifikasi: verifikasiResult[0] || {
        status_verifikasi: "Terverifikasi",
        catatan_verifikasi: null,
      },
      statistik: {
        total_jam_mengajar: parseFloat(
          statsResult[0].total_jam_mengajar,
        ).toFixed(1),
        jumlah_murid_aktif: statsResult[0].jumlah_murid_aktif,
        total_sesi_aktif: statsResult[0].total_sesi_aktif,
      },
      jadwal_minggu_ini: jadwalResult.map((item) => ({
        id_penditem: item.id_penditem,
        tanggal: item.tanggal_sesi,
        waktu: `${item.jam_mulai_les.substring(0, 5)} - ${item.jam_selesai_les.substring(0, 5)}`,
        mapel: item.nama_mapel,
        murid: item.nama_murid,
        deskripsi_kelas: `Kelas ${item.tingkat} ${item.jenjang}`,
        status: item.status,
      })),
      permintaan_kelas: permintaanResult.map((item) => ({
        id_penditem: item.id_penditem,
        tanggal: item.tanggal_sesi,
        waktu: `${item.jam_mulai_les.substring(0, 5)} WIB`,
        murid: item.nama_murid,
        deskripsi: `${item.nama_mapel} • ${item.jenjang} Kelas ${item.tingkat}`,
      })),
    };

    res.status(200).json({
      status: "success",
      data: dashboardData,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
});

// get method untuk keahlian guru/mata pelajar yang diajar oleh guru
router.get("/keahlian", async (req, res) => {
  const id_guru = req.user.id_user;

  try {
    // query untuk mendapatkan nama mata pelajaran yang bisa diajar oleh guru
    const query = `
      SELECT mp.nama
      FROM keahlian k 
      JOIN guru g on k.id_guru = g.id_guru
      JOIN mata_pelajaran mp on k.id_mapel = mp.id_mapel
      WHERE k.id_guru = ?
    `;

    const [rows] = await db.query(query, [id_guru]);

    const daftarKeahlian = rows.map((row) => row.nama);

    return res.status(200).json({
      status: "success",
      data: daftarKeahlian,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
});

// get method untuk mendapatkan riwayat sesi kelas dan daftar booking guru
router.get("/riwayat-sesi", async (req, res) => {
  const id_guru = req.user.id_user;

  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const search = req.query.search || "";
  const offset = (page - 1) * limit;

  try {
    // query untuk menghitung banyak sesi murid yang terdaftar
    let countMurid = `
            SELECT COUNT(*) AS total_items
            FROM pendaftaran_item pi
            JOIN pendaftaran p ON pi.id_daftar = p.id_daftar
            JOIN user u ON p.id_murid = u.id_user
            JOIN mata_pelajaran mp ON pi.id_mapel = mp.id_mapel
            JOIN jadwal j ON pi.id_jadwal = j.id_jadwal
            JOIN jadwal_kesediaan jk ON j.id_kesediaan = jk.id_kesediaan
            WHERE jk.id_guru = ?
        `;
    const countParams = [id_guru];

    // query untuk mengambil data pendaftaran yang terdaftar
    let dataQuery = `
            SELECT
                pi.id_penditem,
                pi.tanggal_mulai AS tanggal_sesi,
                j.hari_mengajar,
                pi.jam_mulai_les,
                pi.jam_selesai_les,
                u.nama AS nama_murid,
                mp.nama AS nama_mapel,
                pi.status
            FROM pendaftaran_item pi
            JOIN pendaftaran p ON pi.id_daftar = p.id_daftar
            JOIN user u ON p.id_murid = u.id_user
            JOIN mata_pelajaran mp ON pi.id_mapel = mp.id_mapel
            JOIN jadwal j ON pi.id_jadwal = j.id_jadwal
            JOIN jadwal_kesediaan jk ON j.id_kesediaan = jk.id_kesediaan
            WHERE jk.id_guru = ?
        `;
    const dataParams = [id_guru];

    // handle pencarian berdasarkan nama murid atau mata pelajaran
    if (search) {
      const searchPattern = `%${search}%`;
      const searchSql = ` AND (u.nama LIKE ? OR mp.nama LIKE ?)`;

      countMurid += searchSql;
      countParams.push(searchPattern, searchPattern);

      dataQuery += searchSql;
      dataParams.push(searchPattern, searchPattern);
    }

    // sorting dan pagination
    dataQuery += ` ORDER BY pi.tanggal_mulai DESC, pi.jam_mulai_les DESC LIMIT ? OFFSET ?`;
    dataParams.push(limit, offset);

    const [countResult] = await db.query(countMurid, countParams);
    const [dataResult] = await db.query(dataQuery, dataParams);

    const totalItems = countResult[0].total_items;

    res.status(200).json({
      status: "success",
      pagination: {
        total_items: totalItems,
        total_pages: Math.ceil(totalItems / limit),
        current_page: page,
        limit: limit,
      },
      data: dataResult,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
});

// patch method untuk update status suatu sesi kelas
router.patch("/sesi/:id/status", async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const id_guru = req.user.id_user;

  if (!["Mendatang", "Selesai", "Batal"].includes(status)) {
    return res.status(400).json({
      status: "error",
      message: "Status tidak valid!",
    });
  }

  try {
    const sqlBook = `
      SELECT pi.id_penditem
      FROM pendaftaran_item pi
      JOIN jadwal j ON pi.id_jadwal = j.id_jadwal
      JOIN jadwal_kesediaan jk ON j.id_kesediaan = jk.id_kesediaan
      WHERE pi.id_penditem = ? AND jk.id_guru = ?
    `;
    const [bookList] = await db.query(sqlBook, [id, id_guru]);

    if (bookList.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "Data sesi tidak ditemukan atau Anda tidak memiliki akses.",
      });
    }

    const updateQuery = `UPDATE pendaftaran_item SET status = ? WHERE id_penditem = ?`;
    await db.query(updateQuery, [status, id]);

    res.status(200).json({
      status: "success",
      message: `Status sesi berhasil diubah menjadi ${status}`,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
});

module.exports = router;
