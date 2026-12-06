const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../config/db");
const router = express.Router();

// secret key untuk JWT
const JWT_SECRET = process.env.JWT_SECRET;

// ----- REGISTER USER (KHUSUS MURID) -----
router.post("/register", async (req, res) => {
  const { nama, email, password, alamat, id_pendidikan } = req.body;

  if (!nama || !email || !password || !id_pendidikan) {
    return res.status(400).json({ message: "Lengkapi data yang diperlukan!" });
  }

  // bikin connection khusus untuk transaction
  const connection = await db.getConnection();

  try {
    const [existingUser] = await connection.query(
      "SELECT * FROM user where email = ?",
      [email],
    );

    if (existingUser.length > 0) {
      return res.status(409).json({ message: "Email sudah digunakan!" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await connection.beginTransaction();

    // insert ke table user (role hardcoded, murid)
    const insertUser =
      "INSERT INTO user (nama, role, email, password, alamat) VALUES (?, ?, ?, ?, ?)";
    const [userResult] = await connection.query(insertUser, [
      nama,
      "murid",
      email,
      hashedPassword,
      alamat,
    ]);
    const newUserId = userResult.insertId;

    // insert ke table murid
    const insertMurid =
      "INSERT INTO murid (id_murid, id_pendidikan) VALUES (?, ?)";
    await connection.query(insertMurid, [newUserId, id_pendidikan]);

    // ambil data user yang baru aja register
    const [userData] = await connection.query(
      `SELECT u.id_user, u.nama, u.email, u.alamat, p.jenjang, p.tingkat
   FROM user u
   JOIN murid m ON u.id_user = m.id_murid
   JOIN tingkat_pendidikan p ON m.id_pendidikan = p.id_pendidikan
   WHERE u.id_user = ?`,
      [newUserId],
    );
    // generate token
    const token = jwt.sign(
      { id_user: newUserId, role: "murid", nama: nama },
      JWT_SECRET,
      { expiresIn: "24h" },
    );
    // commit jika transaction berhasil
    await connection.commit();

    res.status(201).json({
      message: "Registrasi murid berhasil",
      token: token,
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

// ----- REGISTER GURU (MANDIRI) -----
router.post("/register-guru", async (req, res) => {
  const { nama, email, password, alamat, pendidikan } = req.body;

  if (!nama || !email || !password || !alamat || !pendidikan) {
    return res.status(400).json({ message: "Lengkapi data yang diperlukan!" });
  }

  // bikin connection khusus untuk transaction
  const connection = await db.getConnection();

  try {
    const [existingUser] = await connection.query(
      "SELECT id_user FROM user WHERE email = ?",
      [email],
    );

    if (existingUser.length > 0) {
      connection.release();
      return res.status(409).json({ message: "Email sudah digunakan!" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await connection.beginTransaction();

    // insert ke table user (role guru)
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

    // status awal menunggu verifikasi admin
    const insertGuru =
      "INSERT INTO guru (id_guru, pendidikan, status_verifikasi, catatan_verifikasi) VALUES (?, ?, ?, ?)";
    await connection.query(insertGuru, [
      newUserId,
      pendidikan,
      "Menunggu",
      "Akun sedang menunggu verifikasi dari admin.",
    ]);

    const [userData] = await connection.query(
      `SELECT u.id_user, u.nama, u.email, u.alamat, g.pendidikan, g.status_verifikasi, g.catatan_verifikasi
       FROM user u
       JOIN guru g ON u.id_user = g.id_guru
       WHERE u.id_user = ?`,
      [newUserId],
    );

    const token = jwt.sign(
      {
        id_user: newUserId,
        role: "guru",
        nama: nama,
        status_verifikasi: "Menunggu",
      },
      JWT_SECRET,
      { expiresIn: "24h" },
    );

    await connection.commit();

    res.status(201).json({
      message: "Registrasi guru berhasil, akun menunggu verifikasi admin",
      token: token,
      data: userData[0],
    });
  } catch (err) {
    await connection.rollback();
    console.error("Transaction error: ", err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  } finally {
    connection.release();
  }
});

// ----- LOGIN USER -----
router.post("/login", async (req, res) => {
  const { email, password, role } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email dan Password harus diisi!" });
  }

  try {
    const [users] = await db.query("SELECT * FROM user WHERE email = ?", [
      email,
    ]);

    if (users.length === 0) {
      return res.status(401).json({ message: "Email atau password salah!" });
    }

    const user = users[0];

    if (user.role !== role) {
      return res.status(401).json({
        message: `Anda tidak memiliki hak untuk masuk sebagai ${role}!`,
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: "Email atau password salah!" });
    }

    let statusVerifikasi = null;
    let catatanVerifikasi = null;
    if (user.role === "guru") {
      const [guruRows] = await db.query(
        "SELECT status_verifikasi, catatan_verifikasi FROM guru WHERE id_guru = ?",
        [user.id_user],
      );
      if (guruRows.length > 0) {
        statusVerifikasi = guruRows[0].status_verifikasi;
        catatanVerifikasi = guruRows[0].catatan_verifikasi;
      }
    }

    let muridInfo = null;
    if (user.role === "murid") {
      const [muridRows] = await db.query(
        `SELECT m.id_pendidikan, tp.jenjang, tp.tingkat
         FROM murid m
         LEFT JOIN tingkat_pendidikan tp ON m.id_pendidikan = tp.id_pendidikan
         WHERE m.id_murid = ?`,
        [user.id_user],
      );
      if (muridRows.length > 0) {
        muridInfo = muridRows[0];
      }
    }

    const tokenPayload = {
      id_user: user.id_user,
      role: user.role,
      nama: user.nama,
    };
    if (statusVerifikasi) {
      tokenPayload.status_verifikasi = statusVerifikasi;
    }

    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: "24h" });

    res.status(200).json({
      message: "Login berhasil",
      token: token,
      data: {
        id_user: user.id_user,
        nama: user.nama,
        role: user.role,
        ...(statusVerifikasi && {
          status_verifikasi: statusVerifikasi,
          catatan_verifikasi: catatanVerifikasi,
        }),
        ...(muridInfo && muridInfo),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
});

module.exports = router;
