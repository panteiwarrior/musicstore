// -------------------------------------------------------
// MODEL: MusicTutorCred
// Maps to the "musictutor_cred" collection in jcs_music_DB.
// -------------------------------------------------------

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

// --- Schema Definition ---
const musicTutorSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, "Username is required"],
      unique: true,
      trim: true,
      lowercase: true,
    },

    passwordHash: {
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
      default: "music_teacher",
    },

    active: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: "musictutor_cred", // explicitly map to your existing collection name
  }
);

// --- Instance Method: Compare Password ---
musicTutorSchema.methods.comparePassword = async function (plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

module.exports = mongoose.model("MusicTutorCred", musicTutorSchema);
