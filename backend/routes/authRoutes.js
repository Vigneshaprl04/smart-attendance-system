const express = require("express");

const router = express.Router();

const {
  setupAdmin,
  registerUser,
  loginUser,
  getProfile,
} = require("../controllers/authController");

const protect = require("../middleware/authMiddleware");

// ==========================================
// FIRST ADMIN SETUP
// Public only until first admin is created
// ==========================================

router.post("/setup-admin", setupAdmin);

// ==========================================
// REGISTER STUDENT / FACULTY
// ==========================================

router.post("/register", registerUser);

// ==========================================
// LOGIN
// ==========================================

router.post("/login", loginUser);

// ==========================================
// GET LOGGED-IN USER PROFILE
// ==========================================

router.get("/profile", protect, getProfile);

module.exports = router;