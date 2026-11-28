const express = require("express");
const router = express.Router();

const adminRoutes = require("./admin");
const muridRoutes = require("./murid");

router.use("/admin", adminRoutes);
router.use("/murid", muridRoutes);

module.exports = router;
