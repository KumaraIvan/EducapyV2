const express = require("express");
const db = require("../config/db");
const { verifyToken, isAdmin } = require("../middlewares/authMiddleware");
const router = express.Router();

// semua endpoint di admin wajib menggunakan token dan role = admin
router.use(verifyToken);
router.use(isAdmin);

// get method untuk mendapat guru terdaftar
router.get("/guru-terdaftar", async (req, res) => {
  try {
    // query mendapatkan data guru berupa id, nama , email, pendidikan, mata pelajaran yang diajar
    const query = `
      SELECT 
        u.id_user AS id,
        u.nama,
        u.email,
        g.pendidikan,
        GROUP_CONCAT(mp.nama SEPARATOR ', ') AS keahlian_mapel
      FROM user u
      JOIN guru g ON u.id_user = g.id_guru
      LEFT JOIN keahlian k ON g.id_guru = k.id_guru
      LEFT JOIN mata_pelajaran mp ON k.id_mapel = mp.id_mapel
      WHERE u.role = 'guru'
      GROUP BY u.id_user, u.nama, u.email, g.pendidikan
    `;

    const [results] = await db.query(query);

    res.status(200).json(results);
  } catch (error) {
    console.error("Gagal mengambil data guru:", error);
    res.status(500).json({ error: "Gagal mengambil data guru dari server" });
  }
});

module.exports = router;
