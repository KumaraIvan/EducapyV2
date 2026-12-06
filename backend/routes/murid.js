// deklarasi requirements
const express = require("express");
// inisialisasi express router
const router = express.Router();
//deklarasi path database
const db = require("../config/db");
// token middlewares untuk autentikasi akun
const { verifyToken, isMurid } = require("../middlewares/authMiddleware");

// get method untuk mendapatkan id tingkat pendidikan
router.get("/tingkat-pendidikan", async (req, res) => {
  try {
    const query = "SELECT * FROM tingkat_pendidikan";
    const [rows] = await db.query(query);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
});

// get method untuk statistik dashboard murid
router.get("/dashboard", verifyToken, isMurid, async (req, res) => {
  const idMurid = req.user.id_user;

  try {
    const query = `
      SELECT
        COALESCE(SUM(CASE WHEN pi.status != 'Batal' THEN TIMESTAMPDIFF(MINUTE, pi.jam_mulai_les, pi.jam_selesai_les) ELSE 0 END) / 60, 0) AS total_jam_belajar,
        COUNT(CASE WHEN pi.status = 'Mendatang' THEN 1 END) AS sesi_mendatang,
        COUNT(DISTINCT CASE WHEN pi.status != 'Batal' THEN pi.id_mapel END) AS total_mapel
      FROM pendaftaran_item pi
      JOIN pendaftaran p ON pi.id_daftar = p.id_daftar
      WHERE p.id_murid = ?
    `;

    const [rows] = await db.query(query, [idMurid]);
    const stats = rows[0] || {
      total_jam_belajar: 0,
      sesi_mendatang: 0,
      total_mapel: 0,
    };

    res.status(200).json({
      status: "success",
      data: {
        total_jam_belajar: parseFloat(stats.total_jam_belajar).toFixed(1),
        sesi_mendatang: stats.sesi_mendatang,
        total_mapel: stats.total_mapel,
      },
    });
  } catch (err) {
    console.error("Gagal mengambil statistik dashboard murid:", err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
});

// get method untuk mengambil jadwal murid
router.get("/jadwalku", verifyToken, isMurid, async (req, res) => {
  const idMurid = req.user.id_user;
  // query untuk mengambil nama guru, nama mapel, hari mengajar, tanggal kontrak les, jam mulai dan selesai les, status, jenjang dari pendaftaran item
  const query = `SELECT u.nama as nama_guru, 
                    mp.nama as nama_mapel, 
                    j.hari_mengajar, 
                    pi.tanggal_mulai,
                    pi.tanggal_selesai,
                    pi.jam_mulai_les, 
                    pi.jam_selesai_les, 
                    pi.status,
                    tp.jenjang,
                    tp.tingkat
                FROM pendaftaran_item pi
                JOIN jadwal j ON j.id_jadwal=pi.id_jadwal 
                JOIN mata_pelajaran mp ON mp.id_mapel=pi.id_mapel
                JOIN tingkat_pendidikan tp ON tp.id_pendidikan = mp.id_pendidikan
                JOIN pendaftaran p ON p.id_daftar=pi.id_daftar
                JOIN jadwal_kesediaan jd ON jd.id_kesediaan=j.id_kesediaan
                JOIN guru g ON g.id_guru = jd.id_guru
                JOIN user u ON u.id_user = g.id_guru
                WHERE p.id_murid= ?`;
  // query untuk update status kelas jadi selesai jika tanggal selesai sudah lewat atau jam selesai hari ini sudah lewat
  const updateQuery = `UPDATE pendaftaran_item pi
                       JOIN jadwal j ON j.id_jadwal=pi.id_jadwal
                       SET pi.status='Selesai'
                       WHERE pi.status='Mendatang'
                        AND pi.id_daftar IN (SELECT id_daftar FROM pendaftaran WHERE id_murid= ?)
                        AND (
                            CURDATE() > pi.tanggal_selesai
                            OR (DAYNAME(CURDATE()) = j.hari_mengajar AND CURTIME() > pi.jam_selesai_les AND CURDATE() >= pi.tanggal_mulai AND CURDATE() <= pi.tanggal_selesai)
                        )`;
  try {
    await db.query(updateQuery, [idMurid]);
    const [results] = await db.query(query, [idMurid]);
    res.status(200).json(results);
  } catch (err) {
    console.error("gagal mengambil jadwal murid", err);
    return res.status(500).json({ error: "gagal mengambil data jadwal murid" });
  }
});

// get method untuk mendapatkan jam dan mata pelajaran tiap jadwal kesediaan guru (kelas)
router.get("/cari-guru", async (req, res) => {
  // variabel untuk tanggal awal bersedia, akhir bersedia mengajar guru, dan filter mapel
  const { start, end, mapel } = req.query;
  // query mendapatkan id user guru, nama guru, list mata pelajaran yang diajar, rentang tanggal kesediaan guru
  let query = `
    SELECT
      u.Id_user AS id,
      u.nama,
      GROUP_CONCAT(DISTINCT mp.nama SEPARATOR ', ') AS matapelajaran,
      MIN(jk.tanggal_awal_bersedia) AS tanggal_mulai_bersedia,
      MAX(jk.tanggal_akhir_bersedia) AS tanggal_selesai_bersedia
    FROM user u
    JOIN guru g ON u.Id_user = g.Id_guru
    LEFT JOIN keahlian k ON g.Id_guru = k.Id_guru
    LEFT JOIN mata_pelajaran mp ON k.Id_mapel = mp.Id_mapel
    LEFT JOIN jadwal_kesediaan jk ON jk.id_guru = g.Id_guru
    WHERE u.role = 'guru' AND g.status_verifikasi = 'Terverifikasi'
  `;
  // array untuk menyimpan parameter
  const params = [];
  // jika tanggal awal dan akhir kontrak guru ada
  if (start && end) {
    // tambahkan query where untuk mengambil jadwal kesediaan sesuai rentang kontrak guru
    query += ` AND jk.tanggal_awal_bersedia <= ? AND jk.tanggal_akhir_bersedia >= ?`;
    // push ke array params
    params.push(end, start);
  }
  // jika filter mata pelajaran ada
  if (mapel) {
    query += ` AND EXISTS (
      SELECT 1 FROM keahlian k2
      JOIN mata_pelajaran mp2 ON k2.Id_mapel = mp2.Id_mapel
      WHERE k2.Id_guru = g.Id_guru AND mp2.nama LIKE ?
    )`;
    params.push(`%${mapel}%`);
  }
  // group berdasarkan id user dan nama
  query += ` GROUP BY u.Id_user, u.nama`;
  // try catch untuk eksekusi query
  try {
    const [results] = await db.query(query, params);
    res.status(200).json(results);
  } catch (err) {
    console.error("Gagal mengambil data guru:", err.message);
    return res.status(500).json({ error: "Gagal mengambil data dari server" });
  }
});

module.exports = router;
