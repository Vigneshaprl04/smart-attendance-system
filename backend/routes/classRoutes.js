const express = require("express");

const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  createClass,
  joinClass,
} = require("../controllers/classController");

router.post("/", protect, createClass);

router.post("/join", protect, joinClass);

module.exports = router;