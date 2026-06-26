// -------------------------------------------------------
// MODEL: Transaction
// Maps to the "transactions" collection in jcs_music_DB.
// Records every POS sale: items sold, total, cashier, receipt no.
// -------------------------------------------------------

const mongoose = require("mongoose");

// -------------------------------------------------------
// SECTION: Line Item Sub-schema
// Each item in a transaction cart
// -------------------------------------------------------
const lineItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    name: { type: String, required: true },       // snapshot at time of sale
    sku: { type: String, default: "" },
    barcode: { type: String, default: "" },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    subtotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

// -------------------------------------------------------
// SECTION: Transaction Schema
// -------------------------------------------------------
const transactionSchema = new mongoose.Schema(
  {
    // --- Receipt Identifier ---
    receiptNumber: {
      type: String,
      unique: true,
      required: true,
    },

    // --- Line Items ---
    items: {
      type: [lineItemSchema],
      required: true,
      validate: [(arr) => arr.length > 0, "At least one item is required"],
    },

    // --- Totals ---
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },

    // --- Payment ---
    paymentMethod: {
      type: String,
      enum: ["cash", "card", "gcash", "maya", "other"],
      default: "cash",
    },
    amountTendered: { type: Number, default: 0 },
    change: { type: Number, default: 0 },

    // --- Cashier ---
    cashierUsername: { type: String, required: true },
    cashierDisplayName: { type: String, default: "" },

    // --- Status ---
    status: {
      type: String,
      enum: ["completed", "voided"],
      default: "completed",
    },

    notes: { type: String, default: "" },
  },
  {
    timestamps: true,
    collection: "transactions",
  }
);

// -------------------------------------------------------
// SECTION: Static — Generate Receipt Number
// Format: RCP-YYYYMMDD-XXXX (e.g. RCP-20260619-0001)
// -------------------------------------------------------
transactionSchema.statics.generateReceiptNumber = async function () {
  const today = new Date();
  const dateStr =
    today.getFullYear().toString() +
    String(today.getMonth() + 1).padStart(2, "0") +
    String(today.getDate()).padStart(2, "0");

  const prefix = `RCP-${dateStr}-`;

  // Count today's transactions to get sequence number
  const count = await this.countDocuments({
    receiptNumber: { $regex: `^${prefix}` },
  });

  const seq = String(count + 1).padStart(4, "0");
  return `${prefix}${seq}`;
};

module.exports = mongoose.model("Transaction", transactionSchema);
