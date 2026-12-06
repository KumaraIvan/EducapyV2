const express = require("express");
const bcrypt = require("bcrypt");
const db = require("../config/db");
const { verifyToken, isAdmin } = require("../middlewares/authMiddleware");
const router = express.Router();

// semua endpoint di admin wajib menggunakan token dan role = admin
router.use(verifyToken);
router.use(isAdmin);

// ----- CREATE GURU (ADMIN) -----
router.post("/guru", async (req, res) => {
  const { nama, email, password, alamat, pendidikan, keahlian } = req.body;

  if (!nama || !email || !password || !alamat || !pendidikan) {
    return res.status(400).json({ message: "Lengkapi data yang diperlukan!" });
  }

  // bikin connection khusus untuk transaction
  const connection = await db.getConnection();

  try {
    // cek datanya udah ada apa belum
    const [existingUser] = await connection.query(
      "SELECT id_user FROM user WHERE email = ?",
      [email],
    );
    if (existingUser.length > 0) {
      await connection.rollback();
      connection.release();
      return res
        .status(409)
        .json({ message: "Email sudah terdaftar di sistem!" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await connection.beginTransaction();

    // insert ke table user (role hardcoded, guru)
    const insertUser =
      "INSERT INTO user (nama, role, email, password, alamat) VALUES (?, ?, ?, ?, ?)";
    const [userResult] = await connection.query(insertUser, [
      nama,
      "guru",
      email,
      hashedPassword,
      alamat,
    ]);
    const newUserId = userResult.insertId;

    // insert ke table guru (langsung terverifikasi karena dibuat admin)
    const insertGuru =
      "INSERT INTO guru (id_guru, pendidikan, status_verifikasi) VALUES (?, ?, ?)";
    await connection.query(insertGuru, [newUserId, pendidikan, "Terverifikasi"]);

    // insert ke table keahlian
    if (keahlian && Array.isArray(keahlian) && keahlian.length > 0) {
      const keahlianData = keahlian.map((id_mapel) => [newUserId, id_mapel]);
      const insertKeahlian =
        "INSERT INTO keahlian (id_guru, id_mapel) VALUES ?";
      await connection.query(insertKeahlian, [keahlianData]);
    }

    // commit jika transaction berhasil
    await connection.commit();

    // ambil data user yang baru aja register
    const [userData] = await connection.query(
      `SELECT u.id_user, u.nama, u.email, u.alamat, g.pendidikan, g.status_verifikasi
       FROM user u
       JOIN guru g ON u.id_user = g.id_guru
       WHERE u.id_user = ?`,
      [newUserId],
    );

    res.status(201).json({
      message: "Registrasi guru berhasil",
      data: userData[0],
    });
  } catch (err) {
    // kalo ada error cancel semua perubahan
    await connection.rollback();
    console.error("Transaction error: ", err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  } finally {
    // kembalikan connection ke pool
    connection.release();
  }
});

router.get("/murid-terdaftar", async (req, res) => {
  try {
    // query untuk mendapatkan data semua akun murid yang terdaftar
    const query = `
        SELECT 
          u.id_user AS id,
          u.nama,
          u.email,
          u.alamat,
          m.id_pendidikan,
          tp.tingkat,
          tp.jenjang,
          COUNT(pi.id_pendItem) AS jumlah_kelas
        FROM user u
        JOIN murid m ON u.id_user = m.id_murid
        LEFT JOIN tingkat_pendidikan tp ON m.id_pendidikan = tp.id_pendidikan
        LEFT JOIN pendaftaran p ON m.id_murid = p.id_murid
        LEFT JOIN pendaftaran_item pi ON p.id_daftar = pi.id_daftar
        WHERE u.role = 'murid'
        GROUP BY u.id_user, u.nama, u.email, u.alamat, m.id_pendidikan, tp.tingkat, tp.jenjang
      `;
    const [results] = await db.query(query);

    res.status(200).json(results);
  } catch (error) {
    console.error("Gagal mengambil data murid:", error);
    res.status(500).json({ error: "Gagal mengambil data murid dari server" });
  }
});

// put method untuk memperbarui profil murid oleh admin
router.put("/murid/:id", async (req, res) => {
  const { id } = req.params;
  const { nama, email, alamat, id_pendidikan } = req.body;

  if (!nama || !email || !alamat || !id_pendidikan) {
    return res.status(400).json({ message: "Lengkapi data yang diperlukan!" });
  }

  const connection = await db.getConnection();

  try {
    const [muridRows] = await connection.query(
      "SELECT id_user FROM user WHERE id_user = ? AND role = 'murid'",
      [id],
    );

    if (muridRows.length === 0) {
      return res.status(404).json({ message: "Data murid tidak ditemukan!" });
    }

    const [existingEmail] = await connection.query(
      "SELECT id_user FROM user WHERE email = ? AND id_user != ?",
      [email, id],
    );

    if (existingEmail.length > 0) {
      return res
        .status(409)
        .json({ message: "Email sudah digunakan oleh akun lain!" });
    }

    await connection.beginTransaction();

    await connection.query(
      "UPDATE user SET nama = ?, email = ?, alamat = ? WHERE id_user = ?",
      [nama, email, alamat, id],
    );

    await connection.query(
      "UPDATE murid SET id_pendidikan = ? WHERE id_murid = ?",
      [id_pendidikan, id],
    );

    await connection.commit();

    const [updatedMurid] = await connection.query(
      `SELECT u.id_user AS id, u.nama, u.email, u.alamat, m.id_pendidikan, tp.jenjang, tp.tingkat
       FROM user u
       JOIN murid m ON u.id_user = m.id_murid
       LEFT JOIN tingkat_pendidikan tp ON m.id_pendidikan = tp.id_pendidikan
       WHERE u.id_user = ?`,
      [id],
    );

    res.status(200).json({
      message: "Data murid berhasil diperbarui",
      data: updatedMurid[0],
    });
  } catch (err) {
    await connection.rollback();
    console.error("Gagal memperbarui murid:", err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  } finally {
    connection.release();
  }
});

// delete method untuk menghapus akun murid oleh admin
router.delete("/murid/:id", async (req, res) => {
  const { id } = req.params;
  const connection = await db.getConnection();

  try {
    const [muridRows] = await connection.query(
      "SELECT id_user FROM user WHERE id_user = ? AND role = 'murid'",
      [id],
    );

    if (muridRows.length === 0) {
      return res.status(404).json({ message: "Data murid tidak ditemukan!" });
    }

    await connection.beginTransaction();
    await connection.query("DELETE FROM user WHERE id_user = ?", [id]);
    await connection.commit();

    res.status(200).json({ message: "Data murid berhasil dihapus" });
  } catch (err) {
    await connection.rollback();
    console.error("Gagal menghapus murid:", err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  } finally {
    connection.release();
  }
});

// get method untuk mendapat guru terdaftar
router.get("/guru-terdaftar", async (req, res) => {
  try {
    // query mendapatkan data guru berupa id, nama , email, pendidikan, status verifikasi, mata pelajaran yang diajar
    const query = `
      SELECT 
        u.id_user AS id,
        u.nama,
        u.email,
        u.alamat,
        g.pendidikan,
        g.status_verifikasi,
        g.catatan_verifikasi,
        GROUP_CONCAT(DISTINCT mp.nama SEPARATOR ', ') AS keahlian_mapel,
        GROUP_CONCAT(DISTINCT k.id_mapel) AS keahlian_ids
      FROM user u
      JOIN guru g ON u.id_user = g.id_guru
      LEFT JOIN keahlian k ON g.id_guru = k.id_guru
      LEFT JOIN mata_pelajaran mp ON k.id_mapel = mp.id_mapel
      WHERE u.role = 'guru'
      GROUP BY u.id_user, u.nama, u.email, u.alamat, g.pendidikan, g.status_verifikasi, g.catatan_verifikasi
    `;

    const [results] = await db.query(query);

    res.status(200).json(results);
  } catch (error) {
    console.error("Gagal mengambil data guru:", error);
    res.status(500).json({ error: "Gagal mengambil data guru dari server" });
  }
});

// patch method untuk verifikasi akun guru oleh admin
router.patch("/guru/:id/verifikasi", async (req, res) => {
  const { id } = req.params;
  const { status_verifikasi, catatan_verifikasi } = req.body;

  if (!["Terverifikasi", "Ditolak"].includes(status_verifikasi)) {
    return res.status(400).json({ message: "Status verifikasi tidak valid!" });
  }

  try {
    const [guruRows] = await db.query(
      `SELECT g.id_guru, u.nama
       FROM guru g
       JOIN user u ON g.id_guru = u.id_user
       WHERE g.id_guru = ? AND u.role = 'guru'`,
      [id],
    );

    if (guruRows.length === 0) {
      return res.status(404).json({ message: "Data guru tidak ditemukan!" });
    }

    const defaultCatatan =
      status_verifikasi === "Terverifikasi"
        ? "Akun guru Anda telah diverifikasi oleh admin."
        : "Pendaftaran akun guru Anda ditolak oleh admin.";
    const catatanFinal =
      catatan_verifikasi && catatan_verifikasi.trim()
        ? catatan_verifikasi.trim()
        : defaultCatatan;

    await db.query(
      "UPDATE guru SET status_verifikasi = ?, catatan_verifikasi = ? WHERE id_guru = ?",
      [status_verifikasi, catatanFinal, id],
    );

    res.status(200).json({
      status: "success",
      message: `Status verifikasi ${guruRows[0].nama} diperbarui menjadi ${status_verifikasi}`,
      data: {
        id_guru: Number(id),
        status_verifikasi,
        catatan_verifikasi: catatanFinal,
      },
    });
  } catch (err) {
    console.error("Gagal memverifikasi guru:", err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
});

// put method untuk memperbarui profil guru oleh admin
router.put("/guru/:id", async (req, res) => {
  const { id } = req.params;
  const { nama, email, alamat, pendidikan, keahlian } = req.body;

  if (!nama || !email || !alamat || !pendidikan) {
    return res.status(400).json({ message: "Lengkapi data yang diperlukan!" });
  }

  const connection = await db.getConnection();

  try {
    const [guruRows] = await connection.query(
      "SELECT id_user FROM user WHERE id_user = ? AND role = 'guru'",
      [id],
    );

    if (guruRows.length === 0) {
      connection.release();
      return res.status(404).json({ message: "Data guru tidak ditemukan!" });
    }

    const [existingEmail] = await connection.query(
      "SELECT id_user FROM user WHERE email = ? AND id_user != ?",
      [email, id],
    );

    if (existingEmail.length > 0) {
      connection.release();
      return res
        .status(409)
        .json({ message: "Email sudah digunakan oleh akun lain!" });
    }

    await connection.beginTransaction();

    await connection.query(
      "UPDATE user SET nama = ?, email = ?, alamat = ? WHERE id_user = ?",
      [nama, email, alamat, id],
    );

    await connection.query(
      "UPDATE guru SET pendidikan = ? WHERE id_guru = ?",
      [pendidikan, id],
    );

    if (Array.isArray(keahlian)) {
      await connection.query("DELETE FROM keahlian WHERE id_guru = ?", [id]);
      if (keahlian.length > 0) {
        const keahlianData = keahlian.map((id_mapel) => [id, id_mapel]);
        await connection.query(
          "INSERT INTO keahlian (id_guru, id_mapel) VALUES ?",
          [keahlianData],
        );
      }
    }

    await connection.commit();

    const [updatedGuru] = await connection.query(
      `SELECT u.id_user AS id, u.nama, u.email, u.alamat, g.pendidikan, g.status_verifikasi
       FROM user u
       JOIN guru g ON u.id_user = g.id_guru
       WHERE u.id_user = ?`,
      [id],
    );

    res.status(200).json({
      message: "Data guru berhasil diperbarui",
      data: updatedGuru[0],
    });
  } catch (err) {
    await connection.rollback();
    console.error("Gagal memperbarui guru:", err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  } finally {
    connection.release();
  }
});

// delete method untuk menghapus akun guru oleh admin
router.delete("/guru/:id", async (req, res) => {
  const { id } = req.params;
  const connection = await db.getConnection();

  try {
    const [guruRows] = await connection.query(
      "SELECT id_user FROM user WHERE id_user = ? AND role = 'guru'",
      [id],
    );

    if (guruRows.length === 0) {
      connection.release();
      return res.status(404).json({ message: "Data guru tidak ditemukan!" });
    }

    await connection.beginTransaction();

    // hapus jadwal kesediaan guru terlebih dulu karena fk tidak cascade
    await connection.query("DELETE FROM jadwal_kesediaan WHERE id_guru = ?", [
      id,
    ]);
    await connection.query("DELETE FROM user WHERE id_user = ?", [id]);

    await connection.commit();

    res.status(200).json({ message: "Data guru berhasil dihapus" });
  } catch (err) {
    await connection.rollback();
    console.error("Gagal menghapus guru:", err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  } finally {
    connection.release();
  }
});

// put method untuk menugaskan mata pelajaran ke guru
router.put("/guru/:id/keahlian", async (req, res) => {
  const { id } = req.params;
  const { keahlian } = req.body;

  if (!Array.isArray(keahlian)) {
    return res.status(400).json({ message: "Daftar keahlian harus berupa array!" });
  }

  const connection = await db.getConnection();

  try {
    const [guruRows] = await connection.query(
      "SELECT id_guru FROM guru WHERE id_guru = ?",
      [id],
    );

    if (guruRows.length === 0) {
      connection.release();
      return res.status(404).json({ message: "Data guru tidak ditemukan!" });
    }

    await connection.beginTransaction();

    await connection.query("DELETE FROM keahlian WHERE id_guru = ?", [id]);
    if (keahlian.length > 0) {
      const keahlianData = keahlian.map((id_mapel) => [id, id_mapel]);
      await connection.query(
        "INSERT INTO keahlian (id_guru, id_mapel) VALUES ?",
        [keahlianData],
      );
    }

    await connection.commit();

    res.status(200).json({
      status: "success",
      message: "Penugasan mata pelajaran guru berhasil diperbarui",
      data: { id_guru: Number(id), keahlian },
    });
  } catch (err) {
    await connection.rollback();
    console.error("Gagal memperbarui keahlian guru:", err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  } finally {
    connection.release();
  }
});

// get method untuk mata pelajaran yang diajar
router.get("/mata-pelajaran", async (req, res) => {
  try {
    // query untuk mendapatkan mapel yang diajar oleh seluruh guru
    const query = `
      SELECT 
        MIN(mp.id_mapel) AS id, 
        mp.nama,
        tp.jenjang,
        GROUP_CONCAT(DISTINCT u.nama SEPARATOR ', ') AS pengajar
      FROM mata_pelajaran mp
      JOIN tingkat_pendidikan tp ON mp.id_pendidikan = tp.id_pendidikan
      LEFT JOIN keahlian k ON k.id_mapel = mp.id_mapel
      LEFT JOIN guru g ON g.id_guru = k.id_guru
      LEFT JOIN user u ON u.id_user = g.id_guru
      GROUP BY mp.nama, tp.jenjang
    `;

    const [rows] = await db.query(query);

    return res.status(200).json({
      status: "success",
      data: rows,
    });
  } catch (error) {
    console.error("Gagal mengambil data mata pelajaran: ", error);
    res
      .status(500)
      .json({ error: "Gagal mengambil data mata pelajaran dari server" });
  }
});
// post method untuk menyimpan mata pelajaran baru yang ditambahkan admin
router.post("/mata-pelajaran", async (req, res) => {
  const { nama, jenjang, tingkat } = req.body;

  if (!nama || !jenjang || !tingkat) {
    return res.status(400).json({ message: "Lengkapi data yang diperlukan!" });
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Cari atau pastikan tingkat_pendidikan ada
    let [tpRows] = await connection.query(
      "SELECT id_pendidikan FROM tingkat_pendidikan WHERE jenjang = ? AND tingkat = ?",
      [jenjang, tingkat],
    );

    let idPendidiakan;
    if (tpRows.length === 0) {
      // Jika belum ada, buat baru
      const [insertTp] = await connection.query(
        "INSERT INTO tingkat_pendidikan (jenjang, tingkat) VALUES (?, ?)",
        [jenjang, tingkat],
      );
      idPendidiakan = insertTp.insertId;
    } else {
      idPendidiakan = tpRows[0].id_pendidikan;
    }

    // 2. Cek apakah mata pelajaran dengan nama dan id_pendidikan yang sama sudah ada
    const [existingMapel] = await connection.query(
      "SELECT * FROM mata_pelajaran WHERE nama = ? AND id_pendidikan = ?",
      [nama, idPendidiakan],
    );

    if (existingMapel.length > 0) {
      await connection.rollback();
      return res
        .status(409)
        .json({ message: "Mata Pelajaran untuk tingkat ini sudah ada!" });
    }

    // 3. Insert mata pelajaran
    const insertMapel =
      "INSERT INTO mata_pelajaran (id_pendidikan, nama) VALUES (?, ?)";
    const [mapelResult] = await connection.query(insertMapel, [
      idPendidiakan,
      nama,
    ]);
    const newMapelId = mapelResult.insertId;

    await connection.commit();

    res.status(201).json({
      message: "Mata Pelajaran berhasil didaftarkan",
      data: {
        id: newMapelId,
        nama,
        jenjang,
        tingkat,
      },
    });
  } catch (err) {
    await connection.rollback();
    console.error("Error creating mata pelajaran:", err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  } finally {
    connection.release();
  }
});

// get method untuk mendapatkan statistik dashboard admin
router.get("/dashboard", async (req, res) => {
  try {
    // query untuk mendapatkan total sesi mendatang
    const sqlSesiMendatang = `
    SELECT 
    COUNT(id_penditem) AS sesi_mendatang 
    FROM pendaftaran_item 
    WHERE status = 'Mendatang' AND tanggal_mulai >= CURDATE();
    `;

    // query untuk mendapatkan total mata pelajaran
    const sqlPelajaran = `
    SELECT 
    COUNT(id_mapel) AS total_pelajaran 
    FROM mata_pelajaran;
    `;

    // query untuk mendapatkan mata pelajaran yang banyak diikuti
    const sqlTopMapel = `
      SELECT 
          mp.nama AS mapel_terfavorit, 
          COUNT(pi.id_penditem) AS total_diambil
      FROM pendaftaran_item pi
      JOIN mata_pelajaran mp ON pi.id_mapel = mp.id_mapel
      GROUP BY pi.id_mapel
      ORDER BY total_diambil DESC
      LIMIT 1;
    `;
    // query untuk menghitung total jam mengajar guru di rentang tertentu
    const sqlSumJamGuru = `
      SELECT 
          COALESCE(SUM(TIMESTAMPDIFF(MINUTE, j.jam_mulai, j.jam_selesai)) / 60, 0) AS kapasitas_jam_per_minggu
      FROM jadwal j
      JOIN jadwal_kesediaan jk ON j.id_kesediaan = jk.id_kesediaan
      WHERE CURDATE() BETWEEN jk.tanggal_awal_bersedia AND jk.tanggal_akhir_bersedia;
    `;
    // query untuk mendapatkan seluruh pendaftaran terbaru
    const sqlRecentPendaftaran = `
      SELECT 
        pi.id_penditem, 
        u_murid.nama AS nama_murid, 
        u_guru.nama AS nama_guru, 
        mp.nama AS nama_mapel,
        pi.created_at
      FROM pendaftaran_item pi
      JOIN pendaftaran p ON pi.id_daftar = p.id_daftar
      JOIN user u_murid ON p.id_murid = u_murid.id_user
      JOIN jadwal j ON pi.id_jadwal = j.id_jadwal
      JOIN jadwal_kesediaan jk ON j.id_kesediaan = jk.id_kesediaan
      JOIN user u_guru ON jk.id_guru = u_guru.id_user
      JOIN mata_pelajaran mp ON pi.id_mapel = mp.id_mapel
      ORDER BY pi.id_penditem DESC 
      LIMIT 5
    `;
    // query untuk mendapatkan seluruh akun guru
    const sqlGuruDaftar = `
      SELECT 
        id_user, 
        nama, 
        email,
        created_at
      FROM user 
      WHERE role = 'guru' 
      ORDER BY id_user DESC 
      LIMIT 5
    `;
    // query untuk mendapatkan akun murid
    const sqlMuridDaftar = `
      SELECT 
        id_user, 
        nama, 
        email,
        created_at
      FROM user 
      WHERE role = 'murid' 
      ORDER BY id_user DESC 
      LIMIT 5
    `;

    const [
      [sesiMendatangResult],
      [pelajaranResult],
      [topMapelResult],
      [banyakJamResult],
      [pendaftaraanTerbaru],
      [guruBaruResult],
      [muridBaruResult],
    ] = await Promise.all([
      db.query(sqlSesiMendatang),
      db.query(sqlPelajaran),
      db.query(sqlTopMapel),
      db.query(sqlSumJamGuru),
      db.query(sqlRecentPendaftaran),
      db.query(sqlGuruDaftar),
      db.query(sqlMuridDaftar),
    ]);

    const dashboardData = {
      statistik: {
        sesi_mendatang: sesiMendatangResult[0].sesi_mendatang,
        total_pelajaran: pelajaranResult[0].total_pelajaran,
        mapel_terfavorit:
          topMapelResult.length > 0 ? topMapelResult[0].mapel_terfavorit : "-",
        jam_tersedia: parseFloat(banyakJamResult[0].kapasitas_jam_per_minggu),
      },
      log_aktivitas: {
        pendaftaran: pendaftaraanTerbaru,
        guru_baru: guruBaruResult,
        murid_baru: muridBaruResult,
      },
    };

    res.status(200).json({
      status: "success",
      data: dashboardData,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
});

module.exports = router;
