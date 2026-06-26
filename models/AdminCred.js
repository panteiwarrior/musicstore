// -------------------------------------------------------
// MODEL: AdminCred
// Maps to the "admin_cred" collection in jcs_music_DB.
// -------------------------------------------------------

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

// --- Schema Definition ---
const adminSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, "Username is required"],
      unique: true,
      trim: true,
      lowercase: true,
    },

    password: {
      type: String,
      required: [true, "Password is required"],
    },

    displayName: {
      type: String,
      required: [true, "Display name is required"],
      trim: true,
    },

    role: {
      type: String,
      default: "admin",
    },

    active: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: "admin_cred", // explicitly map to your existing collection name
  }
);

// --- Instance Method: Compare Password ---
// Supports bcrypt-hashed passwords (production) and plain-text passwords
// (temporary dev/break-glass accounts only). Once a password is rehashed
// with bcrypt, it will automatically be compared via bcrypt going forward.
adminSchema.methods.comparePassword = async function (plainPassword) {
  const stored = this.password;
  if (!stored) return false;

  // Bcrypt hashes always start with $2a$, $2b$, or $2y$
  const isBcryptHash = /^\$2[aby]\$/.test(stored);

  if (isBcryptHash) {
    return bcrypt.compare(plainPassword, stored);
  }

  // --- DEV-ONLY fallback: plain-text comparison ---
  // WARNING: insecure. Use only for break-glass/dev accounts.
  // Rehash this account's password as soon as possible.
  console.warn(
    `[AdminCred] WARNING: username "${this.username}" is using a plain-text password. Rehash it as soon as possible.`
  );
  return plainPassword === stored;
};

module.exports = mongoose.model("AdminCred", adminSchema);
