const express = require("express");
const router = express.Router();
const path = require("path");
const { requireLogin, requireRole } = require("../middleware/auth");
const LessonPackage = require("../models/LessonPackage");
const Room = require("../models/Room");

const tutorOnly = [requireLogin, requireRole("music_teacher")];

// --- Serve tutor dashboard HTML ---
router.get("/tutor", tutorOnly, (req, res) => {
  res.sendFile(path.join(__dirname, "../views/tutor-dashboard.html"));
});

// --- Tutor can read lesson packages (view only) ---
router.get("/api/tutor/packages", tutorOnly, async (req, res) => {
  try {
    const packages = await LessonPackage.find({ active: true }).sort({ instrument: 1 });
    res.json({ success: true, data: packages });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// --- Tutor can see available rooms ---
router.get("/api/tutor/rooms", tutorOnly, async (req, res) => {
  try {
    const rooms = await Room.find().sort({ room_name: 1 });
    res.json({ success: true, data: rooms });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
