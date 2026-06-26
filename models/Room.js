const mongoose = require("mongoose");

const roomSchema = new mongoose.Schema(
  {
    room_name: { type: String, required: true, trim: true },
    capacity: { type: Number, min: 1, default: 1 },
    equipment: [{ type: String, trim: true }],
    status: { type: String, enum: ["available", "occupied", "maintenance"], default: "available" },
    notes: { type: String, trim: true, default: "" },
  },
  { timestamps: true, collection: "rooms" }
);

module.exports = mongoose.model("Room", roomSchema);
