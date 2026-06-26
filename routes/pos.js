// -------------------------------------------------------
// ROUTES: POS (Point of Sale)
// Endpoints for checkout, receipts, transaction log, analytics.
// Admin and music_teacher roles can access POS.
// -------------------------------------------------------

const express = require("express");
const router = express.Router();
const path = require("path");
const { requireLogin, requireRole } = require("../middleware/auth");
const Product = require("../models/Product");
const Transaction = require("../models/Transaction");

// POS is accessible by both admin and music_teacher
const staffOnly = [requireLogin];
const adminOnly = [requireLogin, requireRole("admin")];

// -------------------------------------------------------
// SECTION: Dashboard Page
// -------------------------------------------------------

// Serve the POS dashboard HTML
router.get("/pos", staffOnly, (req, res) => {
  res.sendFile(path.join(__dirname, "../views/pos-dashboard.html"));
});

// -------------------------------------------------------
// SECTION: Checkout API
// Processes a sale — validates stock, deducts quantity, records transaction
// -------------------------------------------------------

router.post("/api/pos/checkout", staffOnly, async (req, res) => {
  try {
    const { items, paymentMethod, amountTendered, discount, notes } = req.body;

    // --- Validate items array ---
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: "Cart is empty." });
    }

    // --- Validate and build line items with live product data ---
    const lineItems = [];
    let subtotal = 0;

    for (const cartItem of items) {
      const product = await Product.findById(cartItem.productId);
      if (!product || !product.active) {
        return res.status(400).json({ success: false, message: `Product not found: ${cartItem.name}` });
      }
      if (product.quantity < cartItem.quantity) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for "${product.name}". Available: ${product.quantity}`,
        });
      }

      const itemSubtotal = product.price * cartItem.quantity;
      subtotal += itemSubtotal;

      lineItems.push({
        productId: product._id,
        name: product.name,
        sku: product.sku || "",
        barcode: product.barcode || "",
        unitPrice: product.price,
        quantity: cartItem.quantity,
        subtotal: itemSubtotal,
      });
    }

    // --- Calculate totals ---
    const discountAmount = Number(discount) || 0;
    const total = Math.max(0, subtotal - discountAmount);
    const tendered = Number(amountTendered) || 0;
    const change = Math.max(0, tendered - total);

    // --- Generate receipt number ---
    const receiptNumber = await Transaction.generateReceiptNumber();

    // --- Create transaction record ---
    const transaction = await Transaction.create({
      receiptNumber,
      items: lineItems,
      subtotal,
      discount: discountAmount,
      total,
      paymentMethod: paymentMethod || "cash",
      amountTendered: tendered,
      change,
      cashierUsername: req.session.username,
      cashierDisplayName: req.session.displayName,
      notes: notes || "",
    });

    // --- Deduct stock for each product ---
    for (const cartItem of items) {
      await Product.findByIdAndUpdate(cartItem.productId, {
        $inc: { quantity: -cartItem.quantity },
      });
    }

    res.json({ success: true, data: transaction });
  } catch (err) {
    console.error("[POS Checkout Error]", err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// -------------------------------------------------------
// SECTION: Receipt API
// -------------------------------------------------------

// GET single transaction by receipt number
router.get("/api/pos/receipt/:receiptNumber", staffOnly, async (req, res) => {
  try {
    const tx = await Transaction.findOne({ receiptNumber: req.params.receiptNumber });
    if (!tx) return res.status(404).json({ success: false, message: "Receipt not found." });
    res.json({ success: true, data: tx });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// -------------------------------------------------------
// SECTION: Sales Log API
// -------------------------------------------------------

// GET paginated transaction history (admin only)
router.get("/api/pos/transactions", adminOnly, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.cashier) filter.cashierUsername = req.query.cashier;

    // Date range filter (optional)
    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
      if (req.query.to) filter.createdAt.$lte = new Date(req.query.to + "T23:59:59");
    }

    const [transactions, total] = await Promise.all([
      Transaction.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Transaction.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: transactions,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH void a transaction (admin only)
router.patch("/api/pos/transactions/:id/void", adminOnly, async (req, res) => {
  try {
    const tx = await Transaction.findById(req.params.id);
    if (!tx) return res.status(404).json({ success: false, message: "Transaction not found." });
    if (tx.status === "voided") return res.status(400).json({ success: false, message: "Already voided." });

    tx.status = "voided";
    await tx.save();

    // Restore stock for each item in the voided transaction
    for (const item of tx.items) {
      await Product.findByIdAndUpdate(item.productId, {
        $inc: { quantity: item.quantity },
      });
    }

    res.json({ success: true, data: tx });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// -------------------------------------------------------
// SECTION: Analytics API
// Daily and weekly sales summaries
// -------------------------------------------------------

router.get("/api/pos/analytics", adminOnly, async (req, res) => {
  try {
    const now = new Date();

    // --- Today range ---
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart.getTime() + 86400000);

    // --- This week range (Mon–Sun) ---
    const dayOfWeek = now.getDay() || 7;
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - (dayOfWeek - 1));
    weekStart.setHours(0, 0, 0, 0);

    // Helper: aggregate sales in a date range
    async function getSummary(from, to) {
      const txs = await Transaction.find({
        createdAt: { $gte: from, $lt: to },
        status: "completed",
      });
      const totalSales = txs.reduce((s, t) => s + t.total, 0);
      const totalTransactions = txs.length;
      const totalItemsSold = txs.reduce(
        (s, t) => s + t.items.reduce((si, i) => si + i.quantity, 0),
        0
      );
      return { totalSales, totalTransactions, totalItemsSold };
    }

    const [daily, weekly] = await Promise.all([
      getSummary(todayStart, todayEnd),
      getSummary(weekStart, now),
    ]);

    // --- Top 5 products this week by quantity sold ---
    const weekTxs = await Transaction.find({
      createdAt: { $gte: weekStart },
      status: "completed",
    });
    const productTotals = {};
    weekTxs.forEach((tx) => {
      tx.items.forEach((item) => {
        if (!productTotals[item.name]) productTotals[item.name] = 0;
        productTotals[item.name] += item.quantity;
      });
    });
    const topProducts = Object.entries(productTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, qty]) => ({ name, qty }));

    res.json({
      success: true,
      data: { daily, weekly, topProducts },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
