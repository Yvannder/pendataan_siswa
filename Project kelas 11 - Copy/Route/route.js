
const express = require("express");
const passport = require("passport");
const bcrypt = require("bcrypt");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const db = require("../dbConfig/dbConfig");

const {
    ensureAuthenticated,
    forwardAuthenticated,
    ensureRole,
    catatAuditLog
} = require("../Middleware/middleware");

const router = express.Router();

// ================= UPLOAD FOTO =================

const UPLOAD_DIR = path.join(__dirname, "../uploads");

if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storageFoto = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, UPLOAD_DIR);
    },

    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const namaFile = `foto-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
        cb(null, namaFile);
    }
});

const uploadFoto = multer({
    storage: storageFoto,
    limits: {
        fileSize: 5 * 1024 * 1024
    },
    fileFilter: (req, file, cb) => {
        const allowed = [
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/jfif"
        ];

        if (allowed.includes(file.mimetype)) {
            return cb(null, true);
        }

        cb(new Error("Format foto harus JPG, JPEG, PNG, atau WEBP."));
    }
});

// ================= ENUM =================

const STATUS_TINGGAL_ENUM = [
    "Orang tua",
    "Wali keluarga",
    "Kos",
    "Sendiri",
    "Tidak ingin menjawab"
];

const KONDISI_KELUARGA_ENUM = [
    "Tinggal dengan orang tua",
    "Salah satu keluarga",
    "Wali keluarga",
    "Lainnya",
    "Tidak ingin menjawab"
];

const KONDISI_HUNIAN_ENUM = [
    "Layak",
    "Cukup",
    "Perlu perbaikan",
    "Tidak ingin menjawab"
];

const STATUS_PENGAJUAN_ENUM = [
    "Menunggu",
    "Diproses",
    "Disetujui",
    "Ditolak"
];

// ================= HALAMAN UTAMA =================

router.get("/", (req, res) => {
    if (req.isAuthenticated()) {
        return res.redirect(
            req.user.role === "petugas"
                ? "/petugas"
                : "/dashboard"
        );
    }

    res.redirect("/login");
});

// ================= LOGIN =================

router.get("/login", forwardAuthenticated, (req, res) => {
    res.render("login", {
        title: "Login",
        user: req.user || null
    });
});

router.post("/login", forwardAuthenticated, (req, res, next) => {
    passport.authenticate("local", async (err, user, info) => {
        if (err) return next(err);

        if (!user) {
            req.flash("error", info?.message || "Email atau password salah.");
            return res.redirect("/login");
        }

        req.logIn(user, async (loginErr) => {
            if (loginErr) return next(loginErr);

            await catatAuditLog(
                user.email,
                "LOGIN",
                `Pengguna ${user.nama} berhasil login`
            );

            req.flash("success", `Selamat datang, ${user.nama}!`);

            return res.redirect(
                user.role === "petugas"
                    ? "/petugas"
                    : "/dashboard"
            );
        });
    })(req, res, next);
});

// ================= REGISTER =================

router.get("/register", forwardAuthenticated, (req, res) => {
    res.render("register", {
        title: "Register",
        user: req.user || null
    });
});

router.post("/register", forwardAuthenticated, async (req, res, next) => {
    try {
        const { nama, email, password, konfirmasi_password } = req.body;

        if (!nama || !email || !password) {
            req.flash("error", "Semua data wajib diisi.");
            return res.redirect("/register");
        }

        if (password !== konfirmasi_password) {
            req.flash("error", "Konfirmasi password tidak cocok.");
            return res.redirect("/register");
        }

        const cleanNama = nama.trim();
        const cleanEmail = email.trim().toLowerCase();

        const [existing] = await db.query(
            "SELECT id FROM users WHERE email = ? LIMIT 1",
            [cleanEmail]
        );

        if (existing.length > 0) {
            req.flash("error", "Email sudah terdaftar.");
            return res.redirect("/register");
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const [result] = await db.query(
            `INSERT INTO users
            (nama, email, password_hash, role)
            VALUES (?, ?, ?, 'siswa')`,
            [cleanNama, cleanEmail, passwordHash]
        );

        const newUser = {
            id: result.insertId,
            nama: cleanNama,
            email: cleanEmail,
            role: "siswa"
        };

        await catatAuditLog(
            cleanEmail,
            "REGISTER",
            `Registrasi akun baru: ${cleanNama}`
        );

        req.logIn(newUser, (err) => {
            if (err) return next(err);

            req.flash("success", "Registrasi berhasil.");
            res.redirect("/dashboard");
        });

    } catch (err) {
        console.error("Register error:", err);
        req.flash("error", "Gagal membuat akun.");
        res.redirect("/register");
    }
});

// ================= LOGOUT =================

router.post("/logout", ensureAuthenticated, async (req, res, next) => {
    const user = req.user;

    req.logout(async (err) => {
        if (err) return next(err);

        if (user) {
            await catatAuditLog(
                user.email,
                "LOGOUT",
                `Pengguna ${user.nama} logout`
            );
        }

        req.flash("success", "Berhasil logout.");
        res.redirect("/login");
    });
});

// ================= DASHBOARD SISWA =================

router.get("/dashboard", ensureRole("siswa"), async (req, res) => {
    try {
        const [pengajuanList] = await db.query(
            `SELECT *
             FROM pengajuan
             WHERE user_id = ?
             ORDER BY created_at DESC`,
            [req.user.id]
        );

        res.render("dashboard", {
            title: "Dashboard Siswa",
            user: req.user,
            pengajuanList,
            statusTinggalOptions: STATUS_TINGGAL_ENUM,
            kondisiKeluargaOptions: KONDISI_KELUARGA_ENUM,
            kondisiHunianOptions: KONDISI_HUNIAN_ENUM
        });

    } catch (err) {
        console.error("Dashboard siswa error:", err);
        req.flash("error", "Gagal memuat dashboard.");
        res.redirect("/login");
    }
});

// ================= KIRIM PENGAJUAN + FOTO =================

router.post(
    "/pengajuan",
    ensureRole("siswa"),
    (req, res, next) => {
        uploadFoto.single("foto")(req, res, (err) => {
            if (err) {
                req.flash(
                    "error",
                    err.code === "LIMIT_FILE_SIZE"
                        ? "Ukuran foto maksimal 5 MB."
                        : err.message
                );

                return res.redirect("/dashboard#page-pengajuan");
            }

            next();
        });
    },
    async (req, res) => {
        try {
            const {
                alamat_tempat_tinggal,
                status_tinggal,
                kondisi_keluarga,
                kondisi_hunian,
                kendala
            } = req.body;

            if (
                !alamat_tempat_tinggal ||
                !STATUS_TINGGAL_ENUM.includes(status_tinggal) ||
                !KONDISI_KELUARGA_ENUM.includes(kondisi_keluarga) ||
                !KONDISI_HUNIAN_ENUM.includes(kondisi_hunian)
            ) {
                if (req.file) {
                    fs.unlink(req.file.path, () => {});
                }

                req.flash("error", "Lengkapi data pengajuan.");
                return res.redirect("/dashboard#page-pengajuan");
            }

            const foto = req.file
                ? `/uploads/${req.file.filename}`
                : null;

            const [result] = await db.query(
                `INSERT INTO pengajuan (
                    user_id,
                    alamat_tempat_tinggal,
                    status_tinggal,
                    kondisi_keluarga,
                    kondisi_hunian,
                    kendala,
                    foto
                ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [
                    req.user.id,
                    alamat_tempat_tinggal.trim(),
                    status_tinggal,
                    kondisi_keluarga,
                    kondisi_hunian,
                    kendala?.trim() || null,
                    foto
                ]
            );

            await catatAuditLog(
                req.user.email,
                "CREATE_PENGAJUAN",
                `Membuat pengajuan ID #${result.insertId}`
            );

            req.flash("success", "Pengajuan berhasil dikirim.");
            res.redirect("/dashboard");

        } catch (err) {
            if (req.file) {
                fs.unlink(req.file.path, () => {});
            }

            console.error("Pengajuan error:", err);
            req.flash("error", "Gagal menyimpan pengajuan.");
            res.redirect("/dashboard#page-pengajuan");
        }
    }
);

// ================= DASHBOARD PETUGAS =================

router.get("/petugas", ensureRole("petugas"), async (req, res) => {
    try {
        const [pengajuanList] = await db.query(
            `SELECT
                p.*,
                u.nama AS nama_siswa,
                u.email AS email_siswa
             FROM pengajuan p
             JOIN users u ON p.user_id = u.id
             ORDER BY p.created_at DESC`
        );

        const [auditLogs] = await db.query(
            `SELECT *
             FROM audit_log
             ORDER BY waktu DESC
             LIMIT 50`
        );

        res.render("petugas", {
            title: "Dashboard Petugas",
            user: req.user,
            pengajuanList,
            auditLogs,
            statusOptions: STATUS_PENGAJUAN_ENUM
        });

    } catch (err) {
        console.error("Dashboard petugas error:", err);
        req.flash("error", "Gagal memuat dashboard petugas.");
        res.redirect("/login");
    }
});

// ================= UPDATE STATUS =================

router.post(
    "/petugas/pengajuan/:id/status",
    ensureRole("petugas"),
    async (req, res) => {
        try {
            const pengajuanId = req.params.id;
            const { status, catatan_petugas } = req.body;

            if (!STATUS_PENGAJUAN_ENUM.includes(status)) {
                req.flash("error", "Status tidak valid.");
                return res.redirect("/petugas");
            }

            const [existing] = await db.query(
                "SELECT id, status FROM pengajuan WHERE id = ? LIMIT 1",
                [pengajuanId]
            );

            if (existing.length === 0) {
                req.flash("error", "Pengajuan tidak ditemukan.");
                return res.redirect("/petugas");
            }

            await db.query(
                `UPDATE pengajuan
                 SET status = ?, catatan_petugas = ?
                 WHERE id = ?`,
                [
                    status,
                    catatan_petugas?.trim() || null,
                    pengajuanId
                ]
            );

            await catatAuditLog(
                req.user.email,
                "UPDATE_STATUS_PENGAJUAN",
                `Mengubah status pengajuan #${pengajuanId} menjadi ${status}`
            );

            req.flash("success", "Status pengajuan berhasil diperbarui.");
            res.redirect("/petugas");

        } catch (err) {
            console.error("Update status error:", err);
            req.flash("error", "Gagal memperbarui status.");
            res.redirect("/petugas");
        }
    }
);

module.exports = router;
