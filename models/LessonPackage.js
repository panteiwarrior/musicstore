const mongoose = require("mongoose");

const lessonPackageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    instrument: { type: String, required: true, trim: true },
    sessions_count: { type: Number, required: true, min: 1 },
    duration_minutes: { type: Number, required: true, min: 15 },
    price: { type: Number, required: true, min: 0 },
    description: { type: String, trim: true, default: "" },
    active: { type: Boolean, default: true },
  },
  { timestamps: true, collection: "lesson_packages" }
);

module.exports = mongoose.model("LessonPackage", lessonPackageSchema);
