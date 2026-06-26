require("dotenv").config();

const express = require("express");
const session = require("express-session");
const mongoose = require("mongoose");
const MongoStore = require("connect-mongo");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// --- Database connection ---
async function connectDB() {
  try {
    if (!process.env.MONGO_URI || process.env.MONGO_URI.includes("<username>")) {
      console.warn("[DB] WARNING: MONGO_URI not configured.");
      return;
    }
    await mongoose.connect(process.env.MONGO_URI);
    console.log("[DB] Connected to MongoDB.");
  } catch (err) {
    console.error("[DB] Connection failed:", err.message);
  }
}
connectDB();

// --- Body parsing and static files ---
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

// --- Session ---
app.use(
  session({
    secret: process.env.SESSION_SECRET || "dev-secret-change-in-production",
    resave: false,
    saveUninitialized: false,
    store: process.env.MONGO_URI && !process.env.MONGO_URI.includes("<username>")
      ? MongoStore.create({ mongoUrl: process.env.MONGO_URI })
      : undefined,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 1000 * 60 * 60 * 8,
    },
  })
);

// --- Routes ---
app.use("/", require("./routes/auth"));
app.use("/", require("./routes/admin"));
app.use("/", require("./routes/tutor"));
app.use("/", require("./routes/inventory")); // Sprint 2: Inventory & Barcode
app.use("/", require("./routes/pos"));       // Sprint 2: POS & Transactions

// --- Legacy /dashboard redirect — sends to correct role-based dashboard ---
app.get("/dashboard", (req, res) => {
  if (!req.session || !req.session.userId) return res.redirect("/login");
  if (req.session.role === "admin") return res.redirect("/admin");
  return res.redirect("/tutor");
});

// --- 404 ---
app.use((req, res) => {
  res.status(404).send("<h2>404 — Page not found</h2><a href='/login'>Back to Login</a>");
});

// --- Start server locally; Vercel handles production itself ---
if (process.env.NODE_ENV !== "production") {
  app.listen(PORT, () => console.log(`[Server] Running at http://localhost:${PORT}`));
}

module.exports = app;
