// admin.js — client-side logic for the admin dashboard

// -------------------------------------------------------
// SECTION: Shared Helpers
// -------------------------------------------------------

// Show a temporary toast notification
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

// Open a modal by its ID
function openModal(id) {
  document.getElementById(id).classList.add("is-open");
}

// Close a modal by its ID
function closeModal(id) {
  document.getElementById(id).classList.remove("is-open");
}

// Hide an error message inside a form
function clearError(id) {
  var el = document.getElementById(id);
  if (el) { el.style.display = "none"; el.textContent = ""; }
}

// Show an error message inside a form
function showError(id, msg) {
  var el = document.getElementById(id);
  if (el) { el.textContent = msg; el.style.display = "block"; }
}

// Format a price number as ₱ currency string
function formatPrice(n) {
  return "₱" + Number(n).toLocaleString("en-PH", { minimumFractionDigits: 2 });
}

// Generic fetch wrapper — returns parsed JSON or throws
async function apiFetch(url, options) {
  var res = await fetch(url, options);
  var data = await res.json();
  if (!data.success) throw new Error(data.message || "Request failed.");
  return data;
}

// -------------------------------------------------------
// SECTION: Tab Navigation
// -------------------------------------------------------

var activeTab = "inventory";

function initTabs() {
  var links = document.querySelectorAll(".sidebar__link");
  links.forEach(function (link) {
    link.addEventListener("click", function () {
      var tab = link.dataset.tab;
      switchTab(tab);
    });
  });
}

function switchTab(tab) {
  activeTab = tab;

  // Update sidebar active state
  document.querySelectorAll(".sidebar__link").forEach(function (l) {
    l.classList.toggle("is-active", l.dataset.tab === tab);
  });

  // Show the right content section
  document.querySelectorAll(".content__section").forEach(function (s) {
    s.classList.toggle("is-active", s.id === "tab-" + tab);
  });

  // Load data for the newly visible tab
  if (tab === "inventory") loadInventory();
  else if (tab === "rooms") loadRooms();
  else if (tab === "packages") loadPackages();
  else if (tab === "users") loadUsers();
}

// -------------------------------------------------------
// SECTION: Modal Close Buttons
// -------------------------------------------------------

function initModalClose() {
  // Close button inside modal header
  document.querySelectorAll("[data-close]").forEach(function (btn) {
    btn.addEventListener("click", function () { closeModal(btn.dataset.close); });
  });

  // Click on overlay backdrop to close
  document.querySelectorAll(".modal-overlay").forEach(function (overlay) {
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) overlay.classList.remove("is-open");
    });
  });
}

// -------------------------------------------------------
// SECTION: Inventory CRUD
// -------------------------------------------------------

async function loadInventory() {
  try {
    var data = await apiFetch("/api/admin/inventory");
    renderInventory(data.data);
  } catch (err) {
    showToast("Failed to load inventory: " + err.message, true);
  }
}

function renderInventory(items) {
  var tbody = document.getElementById("invTableBody");
  if (!items.length) {
    tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state"><span class="empty-state__icon">♩</span>No items yet. Add your first item.</div></td></tr>';
    return;
  }
  tbody.innerHTML = items.map(function (item) {
    return '<tr>' +
      '<td><strong>' + item.name + '</strong></td>' +
      '<td><span class="badge badge--' + item.category + '">' + item.category + '</span></td>' +
      '<td>' + item.quantity + '</td>' +
      '<td>' + formatPrice(item.price) + '</td>' +
      '<td><span class="badge badge--' + item.status + '">' + item.status.replace("_", " ") + '</span></td>' +
      '<td><div class="table-actions">' +
        '<button class="btn btn--ghost btn--sm" onclick="openEditInventory(\'' + item._id + '\')">Edit</button>' +
        '<button class="btn btn--danger btn--sm" onclick="confirmDelete(\'inventory\',\'' + item._id + '\',\'' + item.name.replace(/'/g, "\\'") + '\')">Delete</button>' +
      '</div></td>' +
    '</tr>';
  }).join("");
}

function openAddInventory() {
  clearError("invError");
  document.getElementById("invId").value = "";
  document.getElementById("invName").value = "";
  document.getElementById("invCategory").value = "instrument";
  document.getElementById("invStatus").value = "available";
  document.getElementById("invQty").value = "0";
  document.getElementById("invPrice").value = "0";
  document.getElementById("invDesc").value = "";
  document.getElementById("invModalTitle").textContent = "Add Item";
  openModal("invModal");
}

async function openEditInventory(id) {
  try {
    var data = await apiFetch("/api/admin/inventory");
    var item = data.data.find(function (i) { return i._id === id; });
    if (!item) return;
    clearError("invError");
    document.getElementById("invId").value = item._id;
    document.getElementById("invName").value = item.name;
    document.getElementById("invCategory").value = item.category;
    document.getElementById("invStatus").value = item.status;
    document.getElementById("invQty").value = item.quantity;
    document.getElementById("invPrice").value = item.price;
    document.getElementById("invDesc").value = item.description || "";
    document.getElementById("invModalTitle").textContent = "Edit Item";
    openModal("invModal");
  } catch (err) {
    showToast("Could not load item.", true);
  }
}

async function saveInventory() {
  clearError("invError");
  var name = document.getElementById("invName").value.trim();
  if (!name) { showError("invError", "Name is required."); return; }

  var id = document.getElementById("invId").value;
  var payload = {
    name: name,
    category: document.getElementById("invCategory").value,
    status: document.getElementById("invStatus").value,
    quantity: Number(document.getElementById("invQty").value),
    price: Number(document.getElementById("invPrice").value),
    description: document.getElementById("invDesc").value.trim(),
  };

  var btn = document.getElementById("invSaveBtn");
  btn.disabled = true;
  try {
    var url = id ? "/api/admin/inventory/" + id : "/api/admin/inventory";
    var method = id ? "PUT" : "POST";
    await apiFetch(url, { method: method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    closeModal("invModal");
    showToast(id ? "Item updated." : "Item added.");
    loadInventory();
  } catch (err) {
    showError("invError", err.message);
  }
  btn.disabled = false;
}

// -------------------------------------------------------
// SECTION: Rooms CRUD
// -------------------------------------------------------

async function loadRooms() {
  try {
    var data = await apiFetch("/api/admin/rooms");
    renderRooms(data.data);
  } catch (err) {
    showToast("Failed to load rooms: " + err.message, true);
  }
}

function renderRooms(rooms) {
  var tbody = document.getElementById("roomTableBody");
  if (!rooms.length) {
    tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state"><span class="empty-state__icon">♩</span>No rooms yet.</div></td></tr>';
    return;
  }
  tbody.innerHTML = rooms.map(function (room) {
    return '<tr>' +
      '<td><strong>' + room.room_name + '</strong></td>' +
      '<td>' + room.capacity + '</td>' +
      '<td>' + (room.equipment && room.equipment.length ? room.equipment.join(", ") : '—') + '</td>' +
      '<td><span class="badge badge--' + room.status + '">' + room.status + '</span></td>' +
      '<td>' + (room.notes || '—') + '</td>' +
      '<td><div class="table-actions">' +
        '<button class="btn btn--ghost btn--sm" onclick="openEditRoom(\'' + room._id + '\')">Edit</button>' +
        '<button class="btn btn--danger btn--sm" onclick="confirmDelete(\'rooms\',\'' + room._id + '\',\'' + room.room_name.replace(/'/g, "\\'") + '\')">Delete</button>' +
      '</div></td>' +
    '</tr>';
  }).join("");
}

function openAddRoom() {
  clearError("roomError");
  document.getElementById("roomId").value = "";
  document.getElementById("roomName").value = "";
  document.getElementById("roomCapacity").value = "1";
  document.getElementById("roomEquipment").value = "";
  document.getElementById("roomStatus").value = "available";
  document.getElementById("roomNotes").value = "";
  document.getElementById("roomModalTitle").textContent = "Add Room";
  openModal("roomModal");
}

async function openEditRoom(id) {
  try {
    var data = await apiFetch("/api/admin/rooms");
    var room = data.data.find(function (r) { return r._id === id; });
    if (!room) return;
    clearError("roomError");
    document.getElementById("roomId").value = room._id;
    document.getElementById("roomName").value = room.room_name;
    document.getElementById("roomCapacity").value = room.capacity;
    document.getElementById("roomEquipment").value = (room.equipment || []).join(", ");
    document.getElementById("roomStatus").value = room.status;
    document.getElementById("roomNotes").value = room.notes || "";
    document.getElementById("roomModalTitle").textContent = "Edit Room";
    openModal("roomModal");
  } catch (err) {
    showToast("Could not load room.", true);
  }
}

async function saveRoom() {
  clearError("roomError");
  var name = document.getElementById("roomName").value.trim();
  if (!name) { showError("roomError", "Room name is required."); return; }

  var id = document.getElementById("roomId").value;
  var payload = {
    room_name: name,
    capacity: Number(document.getElementById("roomCapacity").value),
    equipment: document.getElementById("roomEquipment").value,
    status: document.getElementById("roomStatus").value,
    notes: document.getElementById("roomNotes").value.trim(),
  };

  var btn = document.getElementById("roomSaveBtn");
  btn.disabled = true;
  try {
    var url = id ? "/api/admin/rooms/" + id : "/api/admin/rooms";
    var method = id ? "PUT" : "POST";
    await apiFetch(url, { method: method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    closeModal("roomModal");
    showToast(id ? "Room updated." : "Room added.");
    loadRooms();
  } catch (err) {
    showError("roomError", err.message);
  }
  btn.disabled = false;
}

// -------------------------------------------------------
// SECTION: Lesson Packages CRUD
// -------------------------------------------------------

async function loadPackages() {
  try {
    var data = await apiFetch("/api/admin/packages");
    renderPackages(data.data);
  } catch (err) {
    showToast("Failed to load packages: " + err.message, true);
  }
}

function renderPackages(pkgs) {
  var tbody = document.getElementById("pkgTableBody");
  if (!pkgs.length) {
    tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><span class="empty-state__icon">♩</span>No packages yet.</div></td></tr>';
    return;
  }
  tbody.innerHTML = pkgs.map(function (pkg) {
    return '<tr>' +
      '<td><strong>' + pkg.name + '</strong></td>' +
      '<td>' + pkg.instrument + '</td>' +
      '<td>' + pkg.sessions_count + '</td>' +
      '<td>' + pkg.duration_minutes + ' min</td>' +
      '<td>' + formatPrice(pkg.price) + '</td>' +
      '<td><span class="badge badge--' + (pkg.active ? 'active' : 'inactive') + '">' + (pkg.active ? 'Active' : 'Inactive') + '</span></td>' +
      '<td><div class="table-actions">' +
        '<button class="btn btn--ghost btn--sm" onclick="openEditPackage(\'' + pkg._id + '\')">Edit</button>' +
        '<button class="btn btn--danger btn--sm" onclick="confirmDelete(\'packages\',\'' + pkg._id + '\',\'' + pkg.name.replace(/'/g, "\\'") + '\')">Delete</button>' +
      '</div></td>' +
    '</tr>';
  }).join("");
}

function openAddPackage() {
  clearError("pkgError");
  document.getElementById("pkgId").value = "";
  document.getElementById("pkgName").value = "";
  document.getElementById("pkgInstrument").value = "";
  document.getElementById("pkgSessions").value = "8";
  document.getElementById("pkgDuration").value = "60";
  document.getElementById("pkgPrice").value = "0";
  document.getElementById("pkgActive").value = "true";
  document.getElementById("pkgDesc").value = "";
  document.getElementById("pkgModalTitle").textContent = "Add Package";
  openModal("pkgModal");
}

async function openEditPackage(id) {
  try {
    var data = await apiFetch("/api/admin/packages");
    var pkg = data.data.find(function (p) { return p._id === id; });
    if (!pkg) return;
    clearError("pkgError");
    document.getElementById("pkgId").value = pkg._id;
    document.getElementById("pkgName").value = pkg.name;
    document.getElementById("pkgInstrument").value = pkg.instrument;
    document.getElementById("pkgSessions").value = pkg.sessions_count;
    document.getElementById("pkgDuration").value = pkg.duration_minutes;
    document.getElementById("pkgPrice").value = pkg.price;
    document.getElementById("pkgActive").value = pkg.active ? "true" : "false";
    document.getElementById("pkgDesc").value = pkg.description || "";
    document.getElementById("pkgModalTitle").textContent = "Edit Package";
    openModal("pkgModal");
  } catch (err) {
    showToast("Could not load package.", true);
  }
}

async function savePackage() {
  clearError("pkgError");
  var name = document.getElementById("pkgName").value.trim();
  var instrument = document.getElementById("pkgInstrument").value.trim();
  if (!name || !instrument) { showError("pkgError", "Name and instrument are required."); return; }

  var price = Number(document.getElementById("pkgPrice").value);
  if (isNaN(price) || price < 0) { showError("pkgError", "Enter a valid price."); return; }

  var id = document.getElementById("pkgId").value;
  var payload = {
    name: name,
    instrument: instrument,
    sessions_count: Number(document.getElementById("pkgSessions").value),
    duration_minutes: Number(document.getElementById("pkgDuration").value),
    price: price,
    active: document.getElementById("pkgActive").value === "true",
    description: document.getElementById("pkgDesc").value.trim(),
  };

  var btn = document.getElementById("pkgSaveBtn");
  btn.disabled = true;
  try {
    var url = id ? "/api/admin/packages/" + id : "/api/admin/packages";
    var method = id ? "PUT" : "POST";
    await apiFetch(url, { method: method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    closeModal("pkgModal");
    showToast(id ? "Package updated." : "Package created.");
    loadPackages();
  } catch (err) {
    showError("pkgError", err.message);
  }
  btn.disabled = false;
}

// -------------------------------------------------------
// SECTION: User Management (Tutors)
// -------------------------------------------------------

async function loadUsers() {
  try {
    var data = await apiFetch("/api/admin/users");
    renderUsers(data.data);
  } catch (err) {
    showToast("Failed to load users: " + err.message, true);
  }
}

function renderUsers(users) {
  var tbody = document.getElementById("userTableBody");
  if (!users.length) {
    tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state"><span class="empty-state__icon">♩</span>No tutors yet.</div></td></tr>';
    return;
  }
  tbody.innerHTML = users.map(function (u) {
    return '<tr>' +
      '<td><strong>' + u.displayName + '</strong></td>' +
      '<td>' + u.username + '</td>' +
      '<td>' + (u.email || '—') + '</td>' +
      '<td>' + (u.specialization && u.specialization.length ? u.specialization.join(", ") : '—') + '</td>' +
      '<td><span class="badge badge--' + (u.active ? 'active' : 'inactive') + '">' + (u.active ? 'Active' : 'Inactive') + '</span></td>' +
      '<td><div class="table-actions">' +
        '<button class="btn btn--ghost btn--sm" onclick="toggleUser(\'' + u._id + '\')">' + (u.active ? 'Deactivate' : 'Reactivate') + '</button>' +
        '<button class="btn btn--danger btn--sm" onclick="confirmDelete(\'users\',\'' + u._id + '\',\'' + u.displayName.replace(/'/g, "\\'") + '\')">Delete</button>' +
      '</div></td>' +
    '</tr>';
  }).join("");
}

function openAddUser() {
  clearError("userError");
  ["userDisplayName","userUsername","userPassword","userEmail","userPhone","userSpec"].forEach(function(id) {
    document.getElementById(id).value = "";
  });
  openModal("userModal");
}

async function saveUser() {
  clearError("userError");
  var displayName = document.getElementById("userDisplayName").value.trim();
  var username    = document.getElementById("userUsername").value.trim();
  var password    = document.getElementById("userPassword").value;
  if (!displayName || !username || !password) { showError("userError", "Display name, username, and password are required."); return; }
  if (password.length < 6) { showError("userError", "Password must be at least 6 characters."); return; }

  var payload = {
    displayName: displayName,
    username: username,
    password: password,
    email: document.getElementById("userEmail").value.trim(),
    phone: document.getElementById("userPhone").value.trim(),
    specialization: document.getElementById("userSpec").value.trim(),
  };

  var btn = document.getElementById("userSaveBtn");
  btn.disabled = true;
  try {
    await apiFetch("/api/admin/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    closeModal("userModal");
    showToast("Tutor account created.");
    loadUsers();
  } catch (err) {
    showError("userError", err.message);
  }
  btn.disabled = false;
}

async function toggleUser(id) {
  try {
    await apiFetch("/api/admin/users/" + id + "/toggle", { method: "PATCH" });
    showToast("User status updated.");
    loadUsers();
  } catch (err) {
    showToast("Failed to update user: " + err.message, true);
  }
}

// -------------------------------------------------------
// SECTION: Delete Confirmation
// -------------------------------------------------------

var pendingDelete = { resource: null, id: null };

function confirmDelete(resource, id, name) {
  pendingDelete = { resource: resource, id: id };
  document.getElementById("deleteConfirmText").textContent = 'Delete "' + name + '"?';
  openModal("deleteModal");
}

async function executeDelete() {
  if (!pendingDelete.id) return;
  var btn = document.getElementById("deleteConfirmBtn");
  btn.disabled = true;
  try {
    await apiFetch("/api/admin/" + pendingDelete.resource + "/" + pendingDelete.id, { method: "DELETE" });
    closeModal("deleteModal");
    showToast("Deleted successfully.");
    // Reload the current tab
    if (pendingDelete.resource === "inventory") loadInventory();
    else if (pendingDelete.resource === "rooms") loadRooms();
    else if (pendingDelete.resource === "packages") loadPackages();
    else if (pendingDelete.resource === "users") loadUsers();
  } catch (err) {
    showToast("Delete failed: " + err.message, true);
  }
  btn.disabled = false;
  pendingDelete = { resource: null, id: null };
}

// -------------------------------------------------------
// SECTION: Init — wire up buttons and load initial data
// -------------------------------------------------------

(function init() {
  initTabs();
  initModalClose();

  // Load the default tab data
  loadInventory();

  // Inventory buttons
  document.getElementById("invAddBtn").addEventListener("click", openAddInventory);
  document.getElementById("invSaveBtn").addEventListener("click", saveInventory);

  // Room buttons
  document.getElementById("roomAddBtn").addEventListener("click", openAddRoom);
  document.getElementById("roomSaveBtn").addEventListener("click", saveRoom);

  // Package buttons
  document.getElementById("pkgAddBtn").addEventListener("click", openAddPackage);
  document.getElementById("pkgSaveBtn").addEventListener("click", savePackage);

  // User buttons
  document.getElementById("userAddBtn").addEventListener("click", openAddUser);
  document.getElementById("userSaveBtn").addEventListener("click", saveUser);

  // Delete confirm button
  document.getElementById("deleteConfirmBtn").addEventListener("click", executeDelete);

  // Load session info to personalize topbar
  fetch("/session-info")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      if (data) document.getElementById("topName").textContent = data.displayName;
    });
})();
