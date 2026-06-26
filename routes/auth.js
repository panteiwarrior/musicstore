const express = require("express");
const router = express.Router();
const path = require("path");
const AdminCred = require("../models/AdminCred");
const MusicTutorCred = require("../models/MusicTutorCred");
const { requireLogin } = require("../middleware/auth");

// --- Find user across both credential collections ---
async function findUser(username) {
  const clean = username.trim().toLowerCase();
  const admin = await AdminCred.findOne({ username: clean });
  if (admin) return { user: admin, role: "admin" };
  const tutor = await MusicTutorCred.findOne({ username: clean });
  if (tutor) return { user: tutor, role: "music_teacher" };
  return null;
}

// GET /login
router.get("/login", (req, res) => {
  if (req.session && req.session.userId) {
    const dest = req.session.role === "admin" ? "/admin" : "/tutor";
    return res.redirect(dest);
  }
  res.sendFile(path.join(__dirname, "../views/login.html"));
});

// POST /login
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: "Username and password are required." });
    }

    const result = await findUser(username);

    if (!result || !result.user.active) {
      return res.status(401).json({ success: false, message: "Invalid username or password." });
    }

    const { user, role } = result;
    const match = await user.comparePassword(password);
    if (!match) {
      return res.status(401).json({ success: false, message: "Invalid username or password." });
    }

    req.session.userId = user._id;
    req.session.username = user.username;
    req.session.displayName = user.displayName;
    req.session.role = role;

    // Role-based redirect destination
    const redirect = role === "admin" ? "/admin" : "/tutor";

    return res.json({ success: true, role, displayName: user.displayName, redirect });
  } catch (err) {
    console.error("[Login Error]", err);
    return res.status(500).json({ success: false, message: "A server error occurred." });
  }
});

// GET /logout
router.get("/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) console.error("[Logout Error]", err);
    res.redirect("/login");
  });
});

// GET /session-info
router.get("/session-info", requireLogin, (req, res) => {
  res.json({
    displayName: req.session.displayName,
    username: req.session.username,
    role: req.session.role,
  });
});

module.exports = router;
