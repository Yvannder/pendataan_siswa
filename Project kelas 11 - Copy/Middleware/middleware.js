const db = require("../dbConfig/dbConfig");

function ensureAuthenticated(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }
  req.flash("error", "Silakan login terlebih dahulu.");
  return res.redirect("/login");
}

function forwardAuthenticated(req, res, next) {
  if (!req.isAuthenticated || !req.isAuthenticated()) {
    return next();
  }
  if (req.user.role === "petugas") {
    return res.redirect("/petugas");
  }
  return res.redirect("/dashboard");
}

function ensureRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.isAuthenticated || !req.isAuthenticated()) {
      req.flash("error", "Silakan login terlebih dahulu.");
      return res.redirect("/login");
    }

    if (!allowedRoles.includes(req.user.role)) {
      req.flash("error", "Anda tidak memiliki akses ke halaman tersebut.");
      return res.redirect(req.user.role === "petugas" ? "/petugas" : "/dashboard");
    }

    return next();
  };
}

async function catatAuditLog(pengguna, aksi, keterangan = null) {
  try {
    await db.query(
      "INSERT INTO audit_log (pengguna, aksi, keterangan) VALUES (?, ?, ?)",
      [pengguna || "system", aksi, keterangan]
    );
  } catch (err) {
    console.error("Gagal mencatat audit_log:", err.message);
  }
}

module.exports = {
  ensureAuthenticated,
  forwardAuthenticated,
  ensureRole,
  catatAuditLog,
};