// -------------------------------------------------------
// inventory.js — Client-side logic for Inventory Dashboard
// Handles: product CRUD, barcode generation (JsBarcode),
//          low-stock alerts, analytics tab.
// -------------------------------------------------------

// -------------------------------------------------------
// SECTION: Shared State
// -------------------------------------------------------
var allProducts = [];
var editingId = null;
var deleteId = null;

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

function showError(id, msg) {
  var el = document.getElementById(id);
  if (el) { el.textContent = msg; el.style.display = "block"; }
}
function clearError(id) {
  var el = document.getElementById(id);
  if (el) { el.textContent = ""; el.style.display = "none"; }
}

function formatPrice(n) {
  return "₱" + Number(n).toLocaleString("en-PH", { minimumFractionDigits: 2 });
}

function statusBadge(status) {
  var map = { available: "badge--ok", low_stock: "badge--warn", out_of_stock: "badge--danger" };
  var labels = { available: "Available", low_stock: "Low Stock", out_of_stock: "Out of Stock" };
  return '<span class="badge ' + (map[status] || "") + '">' + (labels[status] || status) + '</span>';
}

async function apiFetch(url, options) {
  var res = await fetch(url, options);
  var data = await res.json();
  if (!data.success) throw new Error(data.message || "Request failed.");
  return data;
}

// -------------------------------------------------------
// SECTION: Tab Navigation
// -------------------------------------------------------
function initTabs() {
  var links = document.querySelectorAll(".sidebar__link[data-tab]");
  var sections = document.querySelectorAll(".content__section");

  links.forEach(function (link) {
    link.addEventListener("click", function () {
      links.forEach(function (l) { l.classList.remove("is-active"); });
      sections.forEach(function (s) { s.classList.remove("is-active"); });
      link.classList.add("is-active");
      var section = document.getElementById("tab-" + link.dataset.tab);
      if (section) section.classList.add("is-active");

      // Lazy-load tab data
      if (link.dataset.tab === "items") loadProducts();
      if (link.dataset.tab === "barcode") loadBarcodeDropdown();
      if (link.dataset.tab === "alerts") loadAlerts();
      if (link.dataset.tab === "analytics") loadAnalytics();
    });
  });
}

// -------------------------------------------------------
// SECTION: Inventory — Load & Render Products Table
// -------------------------------------------------------
async function loadProducts() {
  var category = document.getElementById("invCategoryFilter").value;
  var status = document.getElementById("invStatusFilter").value;
  var params = new URLSearchParams();
  if (category) params.set("category", category);
  if (status) params.set("status", status);

  var tbody = document.getElementById("invTableBody");
  tbody.innerHTML = '<tr><td colspan="7" class="table-empty">Loading…</td></tr>';

  try {
    var data = await apiFetch("/api/inventory/products?" + params.toString());
    allProducts = data.data;
    renderProductsTable(allProducts);
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="7" class="table-empty table-empty--error">' + err.message + '</td></tr>';
  }
}

function renderProductsTable(products) {
  var tbody = document.getElementById("invTableBody");
  if (!products.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="table-empty">No products found.</td></tr>';
    return;
  }
  tbody.innerHTML = products.map(function (p) {
    return '<tr>' +
      '<td>' + p.name + '</td>' +
      '<td><code>' + (p.sku || "—") + '</code></td>' +
      '<td>' + p.category + '</td>' +
      '<td>' + formatPrice(p.price) + '</td>' +
      '<td>' + p.quantity + '</td>' +
      '<td>' + statusBadge(p.status) + '</td>' +
      '<td class="table-actions">' +
        '<button class="btn btn--ghost btn--sm" onclick="openEditModal(\'' + p._id + '\')">Edit</button>' +
        '<button class="btn btn--ghost btn--sm" onclick="openBarcodeForProduct(\'' + p._id + '\')">Barcode</button>' +
        '<button class="btn btn--danger btn--sm" onclick="openDeleteModal(\'' + p._id + '\',\'' + p.name.replace(/'/g, "\\'") + '\')">Remove</button>' +
      '</td>' +
    '</tr>';
  }).join("");
}

// -------------------------------------------------------
// SECTION: Inventory — Filter Listeners
// -------------------------------------------------------
function initFilters() {
  document.getElementById("invCategoryFilter").addEventListener("change", loadProducts);
  document.getElementById("invStatusFilter").addEventListener("change", loadProducts);
}

// -------------------------------------------------------
// SECTION: Inventory — Add Modal
// -------------------------------------------------------
function initAddModal() {
  document.getElementById("invAddBtn").addEventListener("click", function () {
    editingId = null;
    document.getElementById("invModalTitle").textContent = "Add Product";
    document.getElementById("invEditId").value = "";
    ["invName","invSku","invBarcode","invDesc"].forEach(function(id){ document.getElementById(id).value = ""; });
    document.getElementById("invPrice").value = "";
    document.getElementById("invQty").value = "";
    document.getElementById("invThreshold").value = "5";
    document.getElementById("invCategory").value = "instrument";
    clearError("invModalError");
    openModal("invModal");
  });

  document.getElementById("invModalClose").addEventListener("click", function () { closeModal("invModal"); });
  document.getElementById("invModalCancel").addEventListener("click", function () { closeModal("invModal"); });

  document.getElementById("invModal").addEventListener("click", function (e) {
    if (e.target === this) closeModal("invModal");
  });

  document.getElementById("invModalSave").addEventListener("click", saveProduct);
}

// -------------------------------------------------------
// SECTION: Inventory — Edit Modal
// -------------------------------------------------------
function openEditModal(id) {
  var product = allProducts.find(function (p) { return p._id === id; });
  if (!product) return;

  editingId = id;
  document.getElementById("invModalTitle").textContent = "Edit Product";
  document.getElementById("invEditId").value = id;
  document.getElementById("invName").value = product.name;
  document.getElementById("invCategory").value = product.category;
  document.getElementById("invSku").value = product.sku || "";
  document.getElementById("invBarcode").value = product.barcode || "";
  document.getElementById("invPrice").value = product.price;
  document.getElementById("invQty").value = product.quantity;
  document.getElementById("invThreshold").value = product.lowStockThreshold || 5;
  document.getElementById("invDesc").value = product.description || "";
  clearError("invModalError");
  openModal("invModal");
}

// -------------------------------------------------------
// SECTION: Inventory — Save Product (Create or Update)
// -------------------------------------------------------
async function saveProduct() {
  clearError("invModalError");

  var name = document.getElementById("invName").value.trim();
  var price = document.getElementById("invPrice").value;
  var qty = document.getElementById("invQty").value;

  if (!name) return showError("invModalError", "Product name is required.");
  if (price === "" || isNaN(price)) return showError("invModalError", "Valid price is required.");
  if (qty === "" || isNaN(qty)) return showError("invModalError", "Valid quantity is required.");

  var body = {
    name: name,
    category: document.getElementById("invCategory").value,
    sku: document.getElementById("invSku").value.trim() || undefined,
    barcode: document.getElementById("invBarcode").value.trim() || undefined,
    price: parseFloat(price),
    quantity: parseInt(qty),
    lowStockThreshold: parseInt(document.getElementById("invThreshold").value) || 5,
    description: document.getElementById("invDesc").value.trim(),
  };

  var btn = document.getElementById("invModalSave");
  btn.disabled = true;
  btn.textContent = "Saving…";

  try {
    if (editingId) {
      await apiFetch("/api/inventory/products/" + editingId, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      showToast("Product updated.");
    } else {
      await apiFetch("/api/inventory/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      showToast("Product added.");
    }
    closeModal("invModal");
    loadProducts();
  } catch (err) {
    showError("invModalError", err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Save Product";
  }
}

// -------------------------------------------------------
// SECTION: Inventory — Delete Modal
// -------------------------------------------------------
function openDeleteModal(id, name) {
  deleteId = id;
  document.getElementById("invDeleteName").textContent = name;
  clearError("invDeleteError");
  openModal("invDeleteModal");
}

function initDeleteModal() {
  document.getElementById("invDeleteClose").addEventListener("click", function () { closeModal("invDeleteModal"); });
  document.getElementById("invDeleteCancel").addEventListener("click", function () { closeModal("invDeleteModal"); });
  document.getElementById("invDeleteModal").addEventListener("click", function (e) {
    if (e.target === this) closeModal("invDeleteModal");
  });

  document.getElementById("invDeleteConfirm").addEventListener("click", async function () {
    if (!deleteId) return;
    var btn = this;
    btn.disabled = true;
    btn.textContent = "Removing…";
    try {
      await apiFetch("/api/inventory/products/" + deleteId, { method: "DELETE" });
      showToast("Product removed.");
      closeModal("invDeleteModal");
      loadProducts();
    } catch (err) {
      showError("invDeleteError", err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = "Remove";
    }
  });
}

// -------------------------------------------------------
// SECTION: Barcode Generator
// Uses JsBarcode to render CODE128 barcodes as SVG
// -------------------------------------------------------
function loadBarcodeDropdown() {
  var select = document.getElementById("barcodeProductSelect");
  // Use cached product list or fetch fresh
  var products = allProducts.length ? allProducts : [];

  if (!products.length) {
    apiFetch("/api/inventory/products").then(function (data) {
      allProducts = data.data;
      populateBarcodeDropdown(allProducts);
    }).catch(function () {});
  } else {
    populateBarcodeDropdown(products);
  }
}

function populateBarcodeDropdown(products) {
  var select = document.getElementById("barcodeProductSelect");
  select.innerHTML = '<option value="">— Choose a product —</option>';
  products.forEach(function (p) {
    var opt = document.createElement("option");
    opt.value = p._id;
    opt.textContent = p.name + (p.sku ? " (" + p.sku + ")" : "");
    opt.dataset.barcode = p.barcode || p.sku || p._id;
    opt.dataset.name = p.name;
    select.appendChild(opt);
  });
}

// Jump directly to barcode tab for a specific product (called from items table)
function openBarcodeForProduct(id) {
  // Switch to barcode tab
  document.querySelectorAll(".sidebar__link[data-tab]").forEach(function (l) { l.classList.remove("is-active"); });
  document.querySelectorAll(".content__section").forEach(function (s) { s.classList.remove("is-active"); });
  document.querySelector('[data-tab="barcode"]').classList.add("is-active");
  document.getElementById("tab-barcode").classList.add("is-active");

  loadBarcodeDropdown();
  setTimeout(function () {
    document.getElementById("barcodeProductSelect").value = id;
    generateBarcode();
  }, 150);
}

function initBarcodeGenerator() {
  document.getElementById("barcodeGenerateBtn").addEventListener("click", generateBarcode);
  document.getElementById("barcodePrintBtn").addEventListener("click", printBarcode);
}

function generateBarcode() {
  var select = document.getElementById("barcodeProductSelect");
  var selectedOpt = select.options[select.selectedIndex];
  var display = document.getElementById("barcodeDisplay");

  if (!select.value) {
    display.innerHTML = '<p class="barcode-panel__placeholder">Select a product above to generate its barcode.</p>';
    document.getElementById("barcodePrintBtn").disabled = true;
    return;
  }

  var barcodeValue = selectedOpt.dataset.barcode;
  var productName = selectedOpt.dataset.name;
  var qty = parseInt(document.getElementById("barcodePrintQty").value) || 1;

  // Build the repeat grid
  var grid = "";
  for (var i = 0; i < qty; i++) {
    grid += '<div class="barcode-item">' +
      '<svg class="barcode-svg" id="barcode-svg-' + i + '"></svg>' +
      '<p class="barcode-item__name">' + productName + '</p>' +
      '<p class="barcode-item__code">' + barcodeValue + '</p>' +
    '</div>';
  }
  display.innerHTML = grid;

  // Render each barcode using JsBarcode
  for (var j = 0; j < qty; j++) {
    try {
      JsBarcode("#barcode-svg-" + j, barcodeValue, {
        format: "CODE128",
        width: 2,
        height: 60,
        displayValue: false,  // we show name + code below the SVG manually
        margin: 8,
      });
    } catch (err) {
      document.getElementById("barcode-svg-" + j).outerHTML =
        '<p class="table-empty--error">Invalid barcode value: ' + barcodeValue + '</p>';
    }
  }

  document.getElementById("barcodePrintBtn").disabled = false;
}

function printBarcode() {
  // Open a minimal print window with just the barcode display content
  var content = document.getElementById("barcodeDisplay").innerHTML;
  var win = window.open("", "_blank", "width=800,height=600");
  win.document.write(
    '<!DOCTYPE html><html><head><title>Print Barcodes</title>' +
    '<style>' +
    'body{font-family:sans-serif;padding:1rem;background:#fff}' +
    '.barcode-item{display:inline-block;margin:0.5rem;text-align:center;page-break-inside:avoid}' +
    '.barcode-item__name{font-size:0.75rem;font-weight:600;margin-top:0.25rem}' +
    '.barcode-item__code{font-size:0.65rem;color:#555}' +
    '@media print{button{display:none}}' +
    '</style></head><body>' + content +
    '<br/><button onclick="window.print()">Print</button>' +
    '</body></html>'
  );
  win.document.close();
  win.focus();
}

// -------------------------------------------------------
// SECTION: Low-Stock Alerts
// -------------------------------------------------------
async function loadAlerts() {
  var tbody = document.getElementById("alertsTableBody");
  var summary = document.getElementById("alertsSummary");
  tbody.innerHTML = '<tr><td colspan="7" class="table-empty">Loading…</td></tr>';
  summary.style.display = "none";

  try {
    var data = await apiFetch("/api/inventory/low-stock");
    var products = data.data;
    document.getElementById("alertsCount").textContent = products.length;
    summary.style.display = products.length > 0 ? "flex" : "none";

    if (!products.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="table-empty">✓ All products are adequately stocked.</td></tr>';
      return;
    }

    tbody.innerHTML = products.map(function (p) {
      return '<tr class="' + (p.status === "out_of_stock" ? "row--danger" : "row--warn") + '">' +
        '<td>' + p.name + '</td>' +
        '<td><code>' + (p.sku || "—") + '</code></td>' +
        '<td>' + p.category + '</td>' +
        '<td><strong>' + p.quantity + '</strong></td>' +
        '<td>' + p.lowStockThreshold + '</td>' +
        '<td>' + statusBadge(p.status) + '</td>' +
        '<td><button class="btn btn--ghost btn--sm" onclick="openEditModal(\'' + p._id + '\');switchToItems()">Edit Stock</button></td>' +
      '</tr>';
    }).join("");

    // Cache for edit modal use
    products.forEach(function (p) {
      if (!allProducts.find(function (x) { return x._id === p._id; })) allProducts.push(p);
    });
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="7" class="table-empty table-empty--error">' + err.message + '</td></tr>';
  }
}

// Switch back to items tab (used from alerts edit button)
function switchToItems() {
  document.querySelectorAll(".sidebar__link[data-tab]").forEach(function (l) { l.classList.remove("is-active"); });
  document.querySelectorAll(".content__section").forEach(function (s) { s.classList.remove("is-active"); });
  document.querySelector('[data-tab="items"]').classList.add("is-active");
  document.getElementById("tab-items").classList.add("is-active");
  loadProducts();
}

// -------------------------------------------------------
// SECTION: Analytics
// -------------------------------------------------------
async function loadAnalytics() {
  document.getElementById("statTotal").textContent = "—";
  document.getElementById("statValue").textContent = "—";

  try {
    var data = await apiFetch("/api/inventory/analytics");
    var d = data.data;

    document.getElementById("statTotal").textContent = d.totalItems;
    document.getElementById("statValue").textContent = formatPrice(d.totalValue);
    document.getElementById("statAvailable").textContent = d.available;
    document.getElementById("statLow").textContent = d.lowStock;
    document.getElementById("statOut").textContent = d.outOfStock;

    var catBody = document.getElementById("analyticsCategoryBody");
    var cats = Object.entries(d.byCategory);
    if (!cats.length) {
      catBody.innerHTML = '<tr><td colspan="2" class="table-empty">No data.</td></tr>';
    } else {
      catBody.innerHTML = cats.map(function (c) {
        return '<tr><td>' + c[0] + '</td><td>' + c[1] + '</td></tr>';
      }).join("");
    }
  } catch (err) {
    document.getElementById("statTotal").textContent = "Error";
  }
}

// -------------------------------------------------------
// SECTION: Refresh Buttons
// -------------------------------------------------------
function initRefreshButtons() {
  var alertsBtn = document.getElementById("alertsRefreshBtn");
  if (alertsBtn) alertsBtn.addEventListener("click", loadAlerts);

  var analyticsBtn = document.getElementById("analyticsRefreshBtn");
  if (analyticsBtn) analyticsBtn.addEventListener("click", loadAnalytics);
}

// -------------------------------------------------------
// SECTION: Topbar Session Info
// -------------------------------------------------------
function initTopbar() {
  fetch("/session-info")
    .then(function (r) { return r.json(); })
    .then(function (d) {
      var el = document.getElementById("topName");
      if (el) el.textContent = d.displayName;
    })
    .catch(function () { window.location.href = "/login"; });
}

// -------------------------------------------------------
// SECTION: Init — Run on page load
// -------------------------------------------------------
document.addEventListener("DOMContentLoaded", function () {
  initTopbar();
  initTabs();
  initFilters();
  initAddModal();
  initDeleteModal();
  initBarcodeGenerator();
  initRefreshButtons();
  loadProducts(); // load items tab by default
});
