const express = require("express");
const router = express.Router();

const authRoutes = require("./auth");
const adminRoutes = require("./admin");
const muridRoutes = require("./murid");

router.use("/auth", authRoutes);
router.use("/admin", adminRoutes);
router.use("/murid", muridRoutes);

module.exports = router;
