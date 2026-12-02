const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: "localhost",
  user: "root",
  password: "",
  database: "db_pengajuan",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Uji koneksi aja bre
(async () => {
  try {
    const connection = await pool.getConnection();
    console.log("Terhubung ke database MySQL.");
    connection.release();
  } catch (err) {
    console.error("Gagal terhubung ke database MySQL:", err.message);
  }
})();

module.exports = pool;