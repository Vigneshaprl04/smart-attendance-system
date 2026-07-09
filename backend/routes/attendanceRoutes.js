const express = require("express");

const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  openSession,
  markAttendance,
  getSessionAttendance,
  getFacultySessions,
  getMyClasses,
} = require("../controllers/attendanceController");

// Faculty open new attendance session
router.post("/sessions", protect, openSession);

// Student mark attendance
router.post("/mark", protect, markAttendance);

// Faculty get assigned classes + subjects
router.get("/faculty/classes", protect, getMyClasses);

// Faculty get all previous/current sessions
router.get("/faculty/sessions", protect, getFacultySessions);

// Faculty view one session attendance records
router.get(
  "/sessions/:sessionId/records",
  protect,
  getSessionAttendance
);

module.exports = router;