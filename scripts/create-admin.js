// -------------------------------------------------------
// SCRIPT: create-admin.js
// "Break-glass" tool — creates or resets an admin account
// with a bcrypt-hashed password. Use this if you ever get
// locked out instead of relying on plain-text passwords.
//
// Usage:
//   node scripts/create-admin.js <username> <displayName> <password>
//
// Example:
//   node scripts/create-admin.js superadmin "Emergency Admin" myStrongPass123
// -------------------------------------------------------

require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const AdminCred = require("../models/AdminCred");

async function main() {
  const [, , username, displayName, password] = process.argv;

  if (!username || !displayName || !password) {
    console.error(
      "Usage: node scripts/create-admin.js <username> <displayName> <password>"
    );
    process.exit(1);
  }

  if (!process.env.MONGO_URI) {
    console.error("MONGO_URI is not set in your .env file.");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log("[DB] Connected.");

  const hashed = await bcrypt.hash(password, 12);
  const clean = username.toLowerCase().trim();

  const result = await AdminCred.findOneAndUpdate(
    { username: clean },
    {
      username: clean,
      displayName,
      password: hashed,
      role: "admin",
      active: true,
    },
    { upsert: true, new: true }
  );

  console.log(`Admin account ready: "${result.username}" (${result.displayName})`);

  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
