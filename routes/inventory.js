// -------------------------------------------------------
// ROUTES: Inventory
// All endpoints for the Inventory & Barcode dashboard.
// Admin-only access throughout.
// -------------------------------------------------------

const express = require("express");
const router = express.Router();
const path = require("path");
const { requireLogin, requireRole } = require("../middleware/auth");
const Product = require("../models/Product");

// All inventory routes require admin role
const adminOnly = [requireLogin, requireRole("admin")];

// -------------------------------------------------------
// SECTION: Dashboard Page
// -------------------------------------------------------

// Serve the inventory dashboard HTML
router.get("/inventory", adminOnly, (req, res) => {
  res.sendFile(path.join(__dirname, "../views/inventory-dashboard.html"));
});

// -------------------------------------------------------
// SECTION: Product CRUD API
// -------------------------------------------------------

// GET all products (supports ?status=low_stock filter)
router.get("/api/inventory/products", adminOnly, async (req, res) => {
  try {
    const filter = { active: true };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.category) filter.category = req.query.category;

    const products = await Product.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, data: products });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET single product by ID
router.get("/api/inventory/products/:id", adminOnly, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: "Product not found." });
    res.json({ success: true, data: product });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST create new product
router.post("/api/inventory/products", adminOnly, async (req, res) => {
  try {
    // Auto-generate SKU if not provided
    if (!req.body.sku) {
      const count = await Product.countDocuments();
      req.body.sku = "SKU-" + String(count + 1).padStart(5, "0");
    }

    // Auto-generate barcode from SKU if not provided
    if (!req.body.barcode) {
      req.body.barcode = req.body.sku.replace(/[^A-Z0-9]/g, "");
    }

    const product = await Product.create(req.body);
    res.json({ success: true, data: product });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// PUT update product by ID
router.put("/api/inventory/products/:id", adminOnly, async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!product) return res.status(404).json({ success: false, message: "Product not found." });
    res.json({ success: true, data: product });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// DELETE (soft-delete) product by ID
router.delete("/api/inventory/products/:id", adminOnly, async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { active: false },
      { new: true }
    );
    if (!product) return res.status(404).json({ success: false, message: "Product not found." });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// -------------------------------------------------------
// SECTION: Barcode Lookup API
// Used by POS to find a product by scanning its barcode
// -------------------------------------------------------

// GET product by barcode value
router.get("/api/inventory/barcode/:code", [requireLogin], async (req, res) => {
  try {
    const product = await Product.findOne({
      barcode: req.params.code,
      active: true,
    });
    if (!product) return res.status(404).json({ success: false, message: "No product found for this barcode." });
    res.json({ success: true, data: product });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// -------------------------------------------------------
// SECTION: Low-Stock Alert API
// -------------------------------------------------------

// GET all products at or below their low-stock threshold
router.get("/api/inventory/low-stock", adminOnly, async (req, res) => {
  try {
    const products = await Product.find({
      active: true,
      $expr: { $lte: ["$quantity", "$lowStockThreshold"] },
    }).sort({ quantity: 1 });
    res.json({ success: true, data: products });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// -------------------------------------------------------
// SECTION: Inventory Analytics API
// -------------------------------------------------------

// GET summary stats for the analytics tab
router.get("/api/inventory/analytics", adminOnly, async (req, res) => {
  try {
    const products = await Product.find({ active: true });

    const totalItems = products.length;
    const totalValue = products.reduce((sum, p) => sum + p.price * p.quantity, 0);
    const outOfStock = products.filter((p) => p.status === "out_of_stock").length;
    const lowStock = products.filter((p) => p.status === "low_stock").length;
    const available = products.filter((p) => p.status === "available").length;

    // Category breakdown
    const byCategory = {};
    products.forEach((p) => {
      byCategory[p.category] = (byCategory[p.category] || 0) + 1;
    });

    res.json({
      success: true,
      data: {
        totalItems,
        totalValue,
        outOfStock,
        lowStock,
        available,
        byCategory,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
