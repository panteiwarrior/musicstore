const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

// Tutor profile — created by admin, also creates a MusicTutorCred login entry
const staffUserSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true, lowercase: true },
    displayName: { type: String, required: true, trim: true },
    email: { type: String, trim: true, default: "" },
    phone: { type: String, trim: true, default: "" },
    specialization: [{ type: String, trim: true }],
    active: { type: Boolean, default: true },
  },
  { timestamps: true, collection: "staff_users" }
);

module.exports = mongoose.model("StaffUser", staffUserSchema);
