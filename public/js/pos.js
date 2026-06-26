// -------------------------------------------------------
// pos.js — Client-side logic for POS Dashboard
// Handles: barcode scan input, camera scan (Quagga),
//          cart management, checkout, receipt display.
// -------------------------------------------------------

// -------------------------------------------------------
// SECTION: Shared State
// -------------------------------------------------------
var cart = [];           // array of { productId, name, sku, barcode, unitPrice, quantity }
var cameraActive = false;
var lastScannedProduct = null;

// -------------------------------------------------------
// SECTION: Shared Helpers
// -------------------------------------------------------

function showToast(message, isError) {
  var container = document.getElementById("toastContainer");
  var toast = document.createElement("div");
  toast.className = "toast" + (isError ? " toast--error" : "");
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(function () { toast.classList.add("is-visible"); }, 10);
  setTimeout(function () {
    toast.classList.remove("is-visible");
    setTimeout(function () { toast.remove(); }, 250);
  }, 3000);
}

function openModal(id) { document.getElementById(id).classList.add("is-open"); }
function closeModal(id) { document.getElementById(id).classList.remove("is-open"); }

function formatPrice(n) {
  return "₱" + Number(n).toLocaleString("en-PH", { minimumFractionDigits: 2 });
}

async function apiFetch(url, options) {
  var res = await fetch(url, options);
  var data = await res.json();
  if (!data.success) throw new Error(data.message || "Request failed.");
  return data;
}

// -------------------------------------------------------
// SECTION: Topbar Session Info
// -------------------------------------------------------
function initTopbar() {
  fetch("/session-info")
    .then(function (r) { return r.json(); })
    .then(function (d) {
      var nameEl = document.getElementById("topName");
      var roleEl = document.getElementById("topRole");
      if (nameEl) nameEl.textContent = d.displayName;
      if (roleEl) {
        roleEl.textContent = d.role === "admin" ? "Admin" : "Music Teacher";
        if (d.role === "admin") roleEl.classList.add("topbar__role--admin");
      }
      // Show today's summary panel for admins
      if (d.role === "admin") {
        var panel = document.getElementById("salesLogSection");
        if (panel) { panel.style.display = "block"; loadDailySummary(); }
      }
    })
    .catch(function () { window.location.href = "/login"; });
}

// -------------------------------------------------------
// SECTION: Daily Summary (Admin only)
// -------------------------------------------------------
async function loadDailySummary() {
  try {
    var data = await apiFetch("/api/pos/analytics");
    var d = data.data.daily;
    document.getElementById("statDailySales").textContent = formatPrice(d.totalSales);
    document.getElementById("statDailyTx").textContent = d.totalTransactions;
  } catch (err) {
    // Non-critical — silently fail
  }
}

// -------------------------------------------------------
// SECTION: Barcode / SKU Lookup
// Searches the inventory by barcode value
// -------------------------------------------------------
function initLookup() {
  var input = document.getElementById("barcodeInput");
  var btn = document.getElementById("scanLookupBtn");

  // Lookup on button click
  btn.addEventListener("click", function () {
    var code = input.value.trim();
    if (code) lookupBarcode(code);
  });

  // Lookup on Enter key (common for barcode scanners that append Enter)
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      var code = input.value.trim();
      if (code) lookupBarcode(code);
    }
  });
}

async function lookupBarcode(code) {
  var errorEl = document.getElementById("lookupError");
  var preview = document.getElementById("itemPreview");
  errorEl.style.display = "none";
  preview.style.display = "none";
  lastScannedProduct = null;

  try {
    var data = await apiFetch("/api/inventory/barcode/" + encodeURIComponent(code));
    var product = data.data;
    lastScannedProduct = product;

    // Populate preview
    document.getElementById("previewName").textContent = product.name;
    document.getElementById("previewPrice").textContent = formatPrice(product.price);
    document.getElementById("previewStock").textContent = "Stock: " + product.quantity;
    document.getElementById("previewQty").value = 1;
    document.getElementById("previewQty").max = product.quantity;
    preview.style.display = "flex";

    document.getElementById("barcodeInput").value = "";
    document.getElementById("addToCartBtn").focus();
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.style.display = "block";
  }
}

// -------------------------------------------------------
// SECTION: Add to Cart
// -------------------------------------------------------
function initAddToCart() {
  document.getElementById("addToCartBtn").addEventListener("click", function () {
    if (!lastScannedProduct) return;

    var qty = parseInt(document.getElementById("previewQty").value) || 1;
    if (qty < 1) return showToast("Quantity must be at least 1.", true);
    if (qty > lastScannedProduct.quantity) {
      return showToast("Only " + lastScannedProduct.quantity + " in stock.", true);
    }

    addToCart(lastScannedProduct, qty);

    // Reset preview
    document.getElementById("itemPreview").style.display = "none";
    document.getElementById("barcodeInput").value = "";
    document.getElementById("barcodeInput").focus();
    lastScannedProduct = null;
  });
}

function addToCart(product, qty) {
  // Check if product already in cart — merge quantities
  var existing = cart.find(function (item) { return item.productId === product._id; });
  if (existing) {
    existing.quantity += qty;
  } else {
    cart.push({
      productId: product._id,
      name: product.name,
      sku: product.sku || "",
      barcode: product.barcode || "",
      unitPrice: product.price,
      quantity: qty,
    });
  }
  renderCart();
  showToast(product.name + " added to cart.");
}

// -------------------------------------------------------
// SECTION: Cart Render & Management
// -------------------------------------------------------
function renderCart() {
  var container = document.getElementById("cartItems");
  var emptyMsg = document.getElementById("cartEmpty");
  var checkoutBtn = document.getElementById("checkoutBtn");

  if (!cart.length) {
    container.innerHTML = "";
    emptyMsg.style.display = "block";
    checkoutBtn.disabled = true;
    updateTotals();
    return;
  }

  emptyMsg.style.display = "none";
  checkoutBtn.disabled = false;

  container.innerHTML = cart.map(function (item, idx) {
    return '<div class="cart-item">' +
      '<div class="cart-item__info">' +
        '<span class="cart-item__name">' + item.name + '</span>' +
        '<span class="cart-item__price">' + formatPrice(item.unitPrice) + ' each</span>' +
      '</div>' +
      '<div class="cart-item__controls">' +
        '<button class="btn btn--ghost btn--xs" onclick="changeCartQty(' + idx + ', -1)">−</button>' +
        '<span class="cart-item__qty">' + item.quantity + '</span>' +
        '<button class="btn btn--ghost btn--xs" onclick="changeCartQty(' + idx + ', 1)">+</button>' +
        '<span class="cart-item__subtotal">' + formatPrice(item.unitPrice * item.quantity) + '</span>' +
        '<button class="btn btn--danger btn--xs" onclick="removeFromCart(' + idx + ')">✕</button>' +
      '</div>' +
    '</div>';
  }).join("");

  updateTotals();
}

function changeCartQty(idx, delta) {
  cart[idx].quantity += delta;
  if (cart[idx].quantity < 1) {
    cart.splice(idx, 1);
  }
  renderCart();
}

function removeFromCart(idx) {
  cart.splice(idx, 1);
  renderCart();
}

function updateTotals() {
  var discount = parseFloat(document.getElementById("discountInput").value) || 0;
  var subtotal = cart.reduce(function (s, item) { return s + item.unitPrice * item.quantity; }, 0);
  var total = Math.max(0, subtotal - discount);

  document.getElementById("cartSubtotal").textContent = formatPrice(subtotal);
  document.getElementById("cartTotal").textContent = formatPrice(total);

  updateChange();
}

// -------------------------------------------------------
// SECTION: Payment & Change Calculation
// -------------------------------------------------------
function initPaymentHandlers() {
  document.getElementById("discountInput").addEventListener("input", updateTotals);
  document.getElementById("amountTendered").addEventListener("input", updateChange);

  document.getElementById("paymentMethod").addEventListener("change", function () {
    var isCash = this.value === "cash";
    document.getElementById("tenderedField").style.display = isCash ? "block" : "none";
  });
}

function updateChange() {
  var discount = parseFloat(document.getElementById("discountInput").value) || 0;
  var subtotal = cart.reduce(function (s, item) { return s + item.unitPrice * item.quantity; }, 0);
  var total = Math.max(0, subtotal - discount);
  var tendered = parseFloat(document.getElementById("amountTendered").value) || 0;
  var change = Math.max(0, tendered - total);

  var changeDisplay = document.getElementById("changeDisplay");
  var payMethod = document.getElementById("paymentMethod").value;

  if (payMethod === "cash" && tendered > 0 && cart.length > 0) {
    changeDisplay.style.display = "block";
    document.getElementById("changeAmt").textContent = formatPrice(change);
  } else {
    changeDisplay.style.display = "none";
  }
}

// -------------------------------------------------------
// SECTION: Clear Cart
// -------------------------------------------------------
function initClearCart() {
  document.getElementById("clearCartBtn").addEventListener("click", function () {
    if (!cart.length) return;
    if (confirm("Clear all items from the cart?")) {
      cart = [];
      renderCart();
    }
  });
}

// -------------------------------------------------------
// SECTION: Checkout
// -------------------------------------------------------
function initCheckout() {
  document.getElementById("checkoutBtn").addEventListener("click", async function () {
    if (!cart.length) return;

    var errorEl = document.getElementById("checkoutError");
    errorEl.style.display = "none";

    var discount = parseFloat(document.getElementById("discountInput").value) || 0;
    var paymentMethod = document.getElementById("paymentMethod").value;
    var amountTendered = parseFloat(document.getElementById("amountTendered").value) || 0;

    var btn = this;
    btn.disabled = true;
    btn.textContent = "Processing…";

    try {
      var data = await apiFetch("/api/pos/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart,
          paymentMethod: paymentMethod,
          amountTendered: amountTendered,
          discount: discount,
        }),
      });

      // Success — show receipt
      var tx = data.data;
      showReceipt(tx);

      // Clear cart
      cart = [];
      renderCart();
      document.getElementById("discountInput").value = 0;
      document.getElementById("amountTendered").value = 0;

      // Refresh daily stats if admin
      if (document.getElementById("salesLogSection").style.display !== "none") {
        loadDailySummary();
      }
    } catch (err) {
      errorEl.textContent = err.message;
      errorEl.style.display = "block";
    } finally {
      btn.disabled = false;
      btn.textContent = "Process Sale";
    }
  });
}

// -------------------------------------------------------
// SECTION: Receipt Display
// -------------------------------------------------------
function showReceipt(tx) {
  var body = document.getElementById("receiptBody");

  var itemRows = tx.items.map(function (item) {
    return '<tr>' +
      '<td>' + item.name + '</td>' +
      '<td style="text-align:center">' + item.quantity + '</td>' +
      '<td style="text-align:right">' + formatPrice(item.unitPrice) + '</td>' +
      '<td style="text-align:right">' + formatPrice(item.subtotal) + '</td>' +
    '</tr>';
  }).join("");

  body.innerHTML =
    '<div class="receipt">' +
      '<div class="receipt__header">' +
        '<p class="receipt__store">Music Store</p>' +
        '<p class="receipt__no">Receipt # ' + tx.receiptNumber + '</p>' +
        '<p class="receipt__date">' + new Date(tx.createdAt).toLocaleString("en-PH") + '</p>' +
        '<p class="receipt__cashier">Cashier: ' + tx.cashierDisplayName + '</p>' +
      '</div>' +
      '<table class="receipt__table">' +
        '<thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>' +
        '<tbody>' + itemRows + '</tbody>' +
      '</table>' +
      '<div class="receipt__totals">' +
        '<div class="receipt__row"><span>Subtotal</span><span>' + formatPrice(tx.subtotal) + '</span></div>' +
        (tx.discount > 0 ? '<div class="receipt__row"><span>Discount</span><span>−' + formatPrice(tx.discount) + '</span></div>' : '') +
        '<div class="receipt__row receipt__row--total"><span>Total</span><span>' + formatPrice(tx.total) + '</span></div>' +
        '<div class="receipt__row"><span>Payment</span><span>' + tx.paymentMethod.toUpperCase() + '</span></div>' +
        (tx.paymentMethod === "cash" ? '<div class="receipt__row"><span>Tendered</span><span>' + formatPrice(tx.amountTendered) + '</span></div>' : '') +
        (tx.paymentMethod === "cash" ? '<div class="receipt__row"><span>Change</span><span>' + formatPrice(tx.change) + '</span></div>' : '') +
      '</div>' +
      '<p class="receipt__footer">Thank you for your purchase!</p>' +
    '</div>';

  openModal("receiptModal");
}

function initReceiptModal() {
  document.getElementById("receiptClose").addEventListener("click", function () { closeModal("receiptModal"); });
  document.getElementById("receiptClose2").addEventListener("click", function () { closeModal("receiptModal"); });
  document.getElementById("receiptModal").addEventListener("click", function (e) {
    if (e.target === this) closeModal("receiptModal");
  });

  document.getElementById("receiptPrintBtn").addEventListener("click", function () {
    var content = document.getElementById("receiptBody").innerHTML;
    var win = window.open("", "_blank", "width=400,height=600");
    win.document.write(
      '<!DOCTYPE html><html><head><title>Receipt</title>' +
      '<style>body{font-family:monospace;padding:1rem;max-width:320px;margin:0 auto}' +
      '.receipt__store{font-size:1.2rem;font-weight:bold;text-align:center}' +
      '.receipt__no,.receipt__date,.receipt__cashier{text-align:center;font-size:0.8rem;color:#555}' +
      '.receipt__table{width:100%;border-collapse:collapse;margin:1rem 0;font-size:0.8rem}' +
      '.receipt__table th,.receipt__table td{padding:0.2rem 0.1rem;border-bottom:1px solid #eee}' +
      '.receipt__row{display:flex;justify-content:space-between;font-size:0.85rem;padding:0.2rem 0}' +
      '.receipt__row--total{font-weight:bold;border-top:1px solid #000;margin-top:0.25rem}' +
      '.receipt__footer{text-align:center;font-size:0.75rem;margin-top:1rem;color:#555}' +
      '@media print{button{display:none}}</style></head>' +
      '<body>' + content + '<br/><button onclick="window.print()">Print</button></body></html>'
    );
    win.document.close();
    win.focus();
  });
}

// -------------------------------------------------------
// SECTION: Camera Barcode Scanner (QuaggaJS)
// -------------------------------------------------------
function initCameraScanner() {
  var toggleBtn = document.getElementById("cameraToggleBtn");
  var stopBtn = document.getElementById("cameraStopBtn");
  var container = document.getElementById("cameraContainer");

  if (!toggleBtn) return;

  toggleBtn.addEventListener("click", function () {
    if (cameraActive) return;
    container.style.display = "block";
    toggleBtn.disabled = true;
    startCamera();
  });

  stopBtn.addEventListener("click", function () {
    stopCamera();
    container.style.display = "none";
    toggleBtn.disabled = false;
  });
}

function startCamera() {
  if (typeof Quagga === "undefined") {
    showToast("Camera scanner unavailable. Type the barcode manually.", true);
    return;
  }

  Quagga.init({
    inputStream: {
      type: "LiveStream",
      target: document.getElementById("cameraViewport"),
      constraints: { facingMode: "environment" },
    },
    decoder: {
      readers: ["code_128_reader", "ean_reader", "code_39_reader"],
    },
  }, function (err) {
    if (err) {
      showToast("Camera access failed: " + err.message, true);
      document.getElementById("cameraContainer").style.display = "none";
      document.getElementById("cameraToggleBtn").disabled = false;
      return;
    }
    Quagga.start();
    cameraActive = true;
  });

  // On successful decode — debounce to avoid duplicate scans
  var lastCode = "";
  var lastTime = 0;
  Quagga.onDetected(function (result) {
    var code = result.codeResult.code;
    var now = Date.now();
    if (code === lastCode && now - lastTime < 2000) return; // debounce 2s
    lastCode = code;
    lastTime = now;

    document.getElementById("barcodeInput").value = code;
    lookupBarcode(code);
  });
}

function stopCamera() {
  if (typeof Quagga !== "undefined" && cameraActive) {
    Quagga.stop();
    cameraActive = false;
  }
}

// -------------------------------------------------------
// SECTION: Init — Run on page load
// -------------------------------------------------------
document.addEventListener("DOMContentLoaded", function () {
  initTopbar();
  initLookup();
  initAddToCart();
  initPaymentHandlers();
  initClearCart();
  initCheckout();
  initReceiptModal();
  initCameraScanner();
  renderCart(); // render empty state
});
