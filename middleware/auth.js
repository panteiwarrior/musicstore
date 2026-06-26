// -------------------------------------------------------
// MIDDLEWARE: Auth
// Protects routes from unauthenticated or unauthorized access.
// -------------------------------------------------------

// --- Require Login ---
// Redirects to login page if the user has no active session.
function requireLogin(req, res, next) {
  if (req.session && req.session.userId) {
    return next();
  }
  return res.redirect("/login");
}

// --- Require Role ---
// Factory function — pass a role string or array of roles.
// Example: requireRole("admin") or requireRole(["admin", "music_teacher"])
function requireRole(roles) {
  const allowed = Array.isArray(roles) ? roles : [roles];

  return function (req, res, next) {
    if (!req.session || !req.session.userId) {
      return res.redirect("/login");
    }

    if (!allowed.includes(req.session.role)) {
      return res.status(403).sendFile("403.html", { root: "./views" });
    }

    return next();
  };
}

module.exports = { requireLogin, requireRole };
