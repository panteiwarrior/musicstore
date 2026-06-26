const mongoose = require("mongoose");

const inventorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: ["instrument", "accessory", "other"], default: "instrument" },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    price: { type: Number, min: 0, default: 0 },
    description: { type: String, trim: true, default: "" },
    status: { type: String, enum: ["available", "low_stock", "out_of_stock"], default: "available" },
  },
  { timestamps: true, collection: "inventory" }
);

module.exports = mongoose.model("InventoryItem", inventorySchema);
