const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../config/db");
const router = express.Router();

// secret key untuk JWT
const JWT_SECRET = process.env.JWT_SECRET;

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

module.exports = router;
