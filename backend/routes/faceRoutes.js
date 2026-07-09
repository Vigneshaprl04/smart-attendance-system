const express = require("express");

const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  registerFace,
  getMyFace,
} = require("../controllers/faceController");

// Register / update logged-in student's face
router.post("/register", protect, registerFace);

// Get logged-in student's registered face descriptor
router.get("/me", protect, getMyFace);

module.exports = router;