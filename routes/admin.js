const express = require("express");
const router = express.Router();
const path = require("path");
const bcrypt = require("bcryptjs");
const { requireLogin, requireRole } = require("../middleware/auth");
const InventoryItem = require("../models/InventoryItem");
const Room = require("../models/Room");
const LessonPackage = require("../models/LessonPackage");
const StaffUser = require("../models/StaffUser");
const MusicTutorCred = require("../models/MusicTutorCred");

// All admin routes require login + admin role
const adminOnly = [requireLogin, requireRole("admin")];

// --- Serve admin dashboard HTML ---
router.get("/admin", adminOnly, (req, res) => {
  res.sendFile(path.join(__dirname, "../views/admin-dashboard.html"));
});

// -------------------------------------------------------
// INVENTORY API
// -------------------------------------------------------

router.get("/api/admin/inventory", adminOnly, async (req, res) => {
  try {
    const items = await InventoryItem.find().sort({ createdAt: -1 });
    res.json({ success: true, data: items });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/admin/inventory", adminOnly, async (req, res) => {
  try {
    const item = await InventoryItem.create(req.body);
    res.json({ success: true, data: item });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.put("/api/admin/inventory/:id", adminOnly, async (req, res) => {
  try {
    const item = await InventoryItem.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!item) return res.status(404).json({ success: false, message: "Item not found." });
    res.json({ success: true, data: item });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.delete("/api/admin/inventory/:id", adminOnly, async (req, res) => {
  try {
    const item = await InventoryItem.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: "Item not found." });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// -------------------------------------------------------
// ROOMS API
// -------------------------------------------------------

router.get("/api/admin/rooms", adminOnly, async (req, res) => {
  try {
    const rooms = await Room.find().sort({ room_name: 1 });
    res.json({ success: true, data: rooms });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/admin/rooms", adminOnly, async (req, res) => {
  try {
    // Parse equipment from comma-separated string if sent as string
    if (typeof req.body.equipment === "string") {
      req.body.equipment = req.body.equipment.split(",").map(e => e.trim()).filter(Boolean);
    }
    const room = await Room.create(req.body);
    res.json({ success: true, data: room });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.put("/api/admin/rooms/:id", adminOnly, async (req, res) => {
  try {
    if (typeof req.body.equipment === "string") {
      req.body.equipment = req.body.equipment.split(",").map(e => e.trim()).filter(Boolean);
    }
    const room = await Room.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!room) return res.status(404).json({ success: false, message: "Room not found." });
    res.json({ success: true, data: room });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.delete("/api/admin/rooms/:id", adminOnly, async (req, res) => {
  try {
    const room = await Room.findByIdAndDelete(req.params.id);
    if (!room) return res.status(404).json({ success: false, message: "Room not found." });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// -------------------------------------------------------
// LESSON PACKAGES API
// -------------------------------------------------------

router.get("/api/admin/packages", adminOnly, async (req, res) => {
  try {
    const packages = await LessonPackage.find().sort({ createdAt: -1 });
    res.json({ success: true, data: packages });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/admin/packages", adminOnly, async (req, res) => {
  try {
    const pkg = await LessonPackage.create(req.body);
    res.json({ success: true, data: pkg });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.put("/api/admin/packages/:id", adminOnly, async (req, res) => {
  try {
    const pkg = await LessonPackage.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!pkg) return res.status(404).json({ success: false, message: "Package not found." });
    res.json({ success: true, data: pkg });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.delete("/api/admin/packages/:id", adminOnly, async (req, res) => {
  try {
    const pkg = await LessonPackage.findByIdAndDelete(req.params.id);
    if (!pkg) return res.status(404).json({ success: false, message: "Package not found." });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// -------------------------------------------------------
// USER MANAGEMENT API (tutors)
// -------------------------------------------------------

router.get("/api/admin/users", adminOnly, async (req, res) => {
  try {
    const users = await StaffUser.find().sort({ createdAt: -1 });
    res.json({ success: true, data: users });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Create tutor — writes to both StaffUser and MusicTutorCred
router.post("/api/admin/users", adminOnly, async (req, res) => {
  try {
    const { username, displayName, email, phone, specialization, password } = req.body;
    if (!username || !displayName || !password) {
      return res.status(400).json({ success: false, message: "Username, display name, and password are required." });
    }

    // Check for existing username in both collections
    const existingCred = await MusicTutorCred.findOne({ username: username.toLowerCase() });
    if (existingCred) return res.status(400).json({ success: false, message: "Username already exists." });

    const existingStaff = await StaffUser.findOne({ username: username.toLowerCase() });
    if (existingStaff) return res.status(400).json({ success: false, message: "Username already exists." });

    // Hash password and create login credential
    const passwordHash = await bcrypt.hash(password, 12);
    await MusicTutorCred.create({ username: username.toLowerCase(), passwordHash, displayName });

    // Create staff profile
    const specs = typeof specialization === "string"
      ? specialization.split(",").map(s => s.trim()).filter(Boolean)
      : (specialization || []);

    const user = await StaffUser.create({ username: username.toLowerCase(), displayName, email, phone, specialization: specs });
    res.json({ success: true, data: user });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Toggle tutor active status (deactivate / reactivate)
router.patch("/api/admin/users/:id/toggle", adminOnly, async (req, res) => {
  try {
    const user = await StaffUser.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: "User not found." });

    user.active = !user.active;
    await user.save();

    // Mirror status to MusicTutorCred login so deactivated tutors can't log in
    await MusicTutorCred.findOneAndUpdate({ username: user.username }, { active: user.active });

    res.json({ success: true, data: user });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.delete("/api/admin/users/:id", adminOnly, async (req, res) => {
  try {
    const user = await StaffUser.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: "User not found." });
    // Remove login credential too
    await MusicTutorCred.findOneAndDelete({ username: user.username });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
