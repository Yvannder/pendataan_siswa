const path = require("path");
const express = require("express");
const session = require("express-session");
const flash = require("express-flash");
const passport = require("passport");
const bcrypt = require("bcrypt");
const db = require('./dbConfig/dbConfig');

const app = express();
const PORT = process.env.PORT || 3000;

// Konfigurasi Passport
require("./Middleware/passport")(passport);

// View Engine EJS
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "Views"));

// Middleware Parsing Body
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Konfigurasi Session
app.use(
  session({
    secret: process.env.SESSION_SECRET || "rahasia-session-pengajuan-2026",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60 * 24, // 1 hari
    },
  })
);

// Flash Message & Passport
app.use(flash());
app.use(passport.initialize());
app.use(passport.session());

// Variabel global untuk template EJS
app.use((req, res, next) => {
  res.locals.currentUser = req.user || null;
  res.locals.messages = req.flash();
  next();
});

// Mengakses folder uploads agar foto bisa ditampilkan
app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"))
);

// Routes
const mainRoutes = require("./Route/route");
app.use("/", mainRoutes);

// 404 Handler
app.use((req, res) => {
  res.status(404).send("Halaman tidak ditemukan (404).");
});

// Error Handler
app.use((err, req, res, next) => {
  console.error("Unhandled Error:", err);
  res.status(500).send("Terjadi kesalahan pada server.");
});

// async function siapkanAkunDefault() {;
//   try {
//     const [rows] = await db.query("SELECT COUNT(*) AS jumlah FROM users");
//     if (rows[0].jumlah === 0) {
//       const hashSiswa = await bcrypt.hash("siswa123", 10);
//       const hashPetugas = await bcrypt.hash("admin123", 10);

//       await db.query(
//         `INSERT INTO users (nama, email, password_hash, role, created_at) VALUES 
//         (?, ?, ?, ?, ?),
//         (?, ?, ?, ?, ?)`,
//         [
//           "Budi Santoso", "budi.santoso@example.com", hashSiswa, "siswa", new Date(),
//           "Bu Ratna BK", "ratna.bk@example.com", hashPetugas, "petugas", new Date(),
//         ]
//       );
//       console.log("Akun default otomatis ditambahkan.");
//     }

//   } catch (err) {
//     console.error("Gagal terhubung ke MySQL:", err.message);
//   }
// }
// app.listen(3000, () => {
//   console.log("Server berjalan di http://localhost:3000/login");
// });
// siapkanAkunDefault();

app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});