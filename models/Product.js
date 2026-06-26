// -------------------------------------------------------
// MODEL: Product
// Maps to the "products" collection in jcs_music_DB.
// Extends inventory with barcode, SKU, and low-stock threshold.
// Used by both Inventory and POS dashboards.
// -------------------------------------------------------

const mongoose = require("mongoose");

// -------------------------------------------------------
// SECTION: Schema Definition
// -------------------------------------------------------
const productSchema = new mongoose.Schema(
  {
    // --- Basic Info ---
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
    },

    sku: {
      type: String,
      unique: true,
      sparse: true, // allows multiple docs with no SKU
      trim: true,
      uppercase: true,
    },

    barcode: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },

    category: {
      type: String,
      enum: ["instrument", "accessory", "sheet_music", "other"],
      default: "instrument",
    },

    description: {
      type: String,
      trim: true,
      default: "",
    },

    // --- Pricing & Stock ---
    price: {
      type: Number,
      required: [true, "Price is required"],
      min: 0,
      default: 0,
    },

    quantity: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },

    lowStockThreshold: {
      type: Number,
      min: 0,
      default: 5, // alert when quantity falls to or below this
    },

    // --- Status (auto-derived but also storable) ---
    status: {
      type: String,
      enum: ["available", "low_stock", "out_of_stock"],
      default: "available",
    },

    active: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: "products",
  }
);

// -------------------------------------------------------
// SECTION: Pre-save Hook — Auto-update status
// -------------------------------------------------------
productSchema.pre("save", function (next) {
  if (this.quantity <= 0) {
    this.status = "out_of_stock";
  } else if (this.quantity <= this.lowStockThreshold) {
    this.status = "low_stock";
  } else {
    this.status = "available";
  }
  next();
});

// -------------------------------------------------------
// SECTION: Pre-update Hook — Auto-update status on findByIdAndUpdate
// -------------------------------------------------------
productSchema.pre("findOneAndUpdate", function (next) {
  const update = this.getUpdate();
  if (update.quantity !== undefined) {
    const threshold = update.lowStockThreshold || 5;
    if (update.quantity <= 0) {
      update.status = "out_of_stock";
    } else if (update.quantity <= threshold) {
      update.status = "low_stock";
    } else {
      update.status = "available";
    }
  }
  next();
});

module.exports = mongoose.model("Product", productSchema);
