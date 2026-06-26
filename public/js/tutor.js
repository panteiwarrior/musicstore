// tutor.js — client-side logic for the tutor dashboard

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

async function apiFetch(url) {
  var res = await fetch(url);
  var data = await res.json();
  if (!data.success) throw new Error(data.message || "Request failed.");
  return data;
}

function formatPrice(n) {
  return "₱" + Number(n).toLocaleString("en-PH", { minimumFractionDigits: 2 });
}

// -------------------------------------------------------
// SECTION: Tab Navigation
// -------------------------------------------------------

function initTabs() {
  document.querySelectorAll(".sidebar__link").forEach(function (link) {
    link.addEventListener("click", function () { switchTab(link.dataset.tab); });
  });
}

function switchTab(tab) {
  document.querySelectorAll(".sidebar__link").forEach(function (l) {
    l.classList.toggle("is-active", l.dataset.tab === tab);
  });
  document.querySelectorAll(".content__section").forEach(function (s) {
    s.classList.toggle("is-active", s.id === "tab-" + tab);
  });
  if (tab === "packages") loadTutorPackages();
  else if (tab === "rooms") loadTutorRooms();
}

// -------------------------------------------------------
// SECTION: Load Lesson Packages (read-only)
// -------------------------------------------------------

async function loadTutorPackages() {
  try {
    var data = await apiFetch("/api/tutor/packages");
    var tbody = document.getElementById("tutorPkgBody");
    if (!data.data.length) {
      tbody.innerHTML = '<tr><td colspan="5" style="padding:2rem;text-align:center;color:#a3a3a3">No active packages available.</td></tr>';
      return;
    }
    tbody.innerHTML = data.data.map(function (pkg) {
      return '<tr>' +
        '<td><strong>' + pkg.name + '</strong>' + (pkg.description ? '<br><small style="color:#a3a3a3">' + pkg.description + '</small>' : '') + '</td>' +
        '<td>' + pkg.instrument + '</td>' +
        '<td>' + pkg.sessions_count + ' sessions</td>' +
        '<td>' + pkg.duration_minutes + ' min</td>' +
        '<td>' + formatPrice(pkg.price) + '</td>' +
      '</tr>';
    }).join("");
    document.getElementById("tutorPackageCount").textContent = data.data.length;
  } catch (err) {
    showToast("Failed to load packages.", true);
  }
}

// -------------------------------------------------------
// SECTION: Load Rooms (read-only)
// -------------------------------------------------------

async function loadTutorRooms() {
  try {
    var data = await apiFetch("/api/tutor/rooms");
    var tbody = document.getElementById("tutorRoomBody");
    if (!data.data.length) {
      tbody.innerHTML = '<tr><td colspan="4" style="padding:2rem;text-align:center;color:#a3a3a3">No rooms found.</td></tr>';
      return;
    }
    var available = data.data.filter(function (r) { return r.status === "available"; }).length;
    document.getElementById("tutorRoomCount").textContent = available;
    tbody.innerHTML = data.data.map(function (room) {
      return '<tr>' +
        '<td><strong>' + room.room_name + '</strong></td>' +
        '<td>' + room.capacity + '</td>' +
        '<td>' + (room.equipment && room.equipment.length ? room.equipment.join(", ") : '—') + '</td>' +
        '<td><span class="badge badge--' + room.status + '">' + room.status + '</span></td>' +
      '</tr>';
    }).join("");
  } catch (err) {
    showToast("Failed to load rooms.", true);
  }
}

// -------------------------------------------------------
// SECTION: Init — session info + overview counters
// -------------------------------------------------------

(function init() {
  initTabs();

  // Personalize topbar and greeting
  fetch("/session-info")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      if (!data) { window.location.href = "/login"; return; }
      document.getElementById("topName").textContent = data.displayName;
      document.getElementById("tutorGreeting").textContent = "Hello, " + data.displayName + ".";
    })
    .catch(function () { window.location.href = "/login"; });

  // Pre-load overview counts
  apiFetch("/api/tutor/packages")
    .then(function (d) { document.getElementById("tutorPackageCount").textContent = d.data.length; })
    .catch(function () {});

  apiFetch("/api/tutor/rooms")
    .then(function (d) {
      var available = d.data.filter(function (r) { return r.status === "available"; }).length;
      document.getElementById("tutorRoomCount").textContent = available;
    })
    .catch(function () {});
})();
