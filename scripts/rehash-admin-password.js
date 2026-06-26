// -------------------------------------------------------
// SCRIPT: rehash-admin-password.js
// One-off CLI tool to hash a plain-text admin password and
// save it to the admin_cred collection.
//
// Usage:
//   node scripts/rehash-admin-password.js <username> <newPlainPassword>
//
// Example:
//   node scripts/rehash-admin-password.js admin2 admin123
// -------------------------------------------------------

require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const AdminCred = require("../models/AdminCred");

async function main() {
  const [, , username, newPassword] = process.argv;

  if (!username || !newPassword) {
    console.error("Usage: node scripts/rehash-admin-password.js <username> <newPlainPassword>");
    process.exit(1);
  }

  if (!process.env.MONGO_URI) {
    console.error("MONGO_URI is not set in your .env file.");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log("[DB] Connected.");

  const admin = await AdminCred.findOne({ username: username.toLowerCase().trim() });

  if (!admin) {
    console.error(`No admin found with username "${username}".`);
    await mongoose.disconnect();
    process.exit(1);
  }

  const hashed = await bcrypt.hash(newPassword, 12);
  admin.password = hashed;
  await admin.save();

  console.log(`Password for "${admin.username}" has been hashed and updated.`);

  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
