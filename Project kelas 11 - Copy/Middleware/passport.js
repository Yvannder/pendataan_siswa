const LocalStrategy = require("passport-local").Strategy;
const bcrypt = require("bcrypt");
const db = require("../dbConfig/dbConfig");

module.exports = function (passport) {
  passport.use(
    new LocalStrategy(
      {
        usernameField: "email",
        passwordField: "password",
      },
      async (email, password, done) => {
        try {
          const normalizedEmail = email.trim().toLowerCase();
          const [rows] = await db.query(
            "SELECT id, nama, email, password_hash, role FROM users WHERE email = ? LIMIT 1",
            [normalizedEmail]
          );

          if (rows.length === 0) {
            return done(null, false, {
              message: "Email tidak terdaftar.",
            });
          }

          const user = rows[0];
          const isMatch = await bcrypt.compare(password, user.password_hash);

          if (!isMatch) {
            return done(null, false, {
              message: "Password salah.",
            });
          }

          return done(null, {
            id: user.id,
            nama: user.nama,
            email: user.email,
            role: user.role,
          });
        } catch (err) {
          return done(err);
        }
      }
    )
  );

  passport.serializeUser((user, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id, done) => {
    try {
      const [rows] = await db.query(
        "SELECT id, nama, email, role, created_at FROM users WHERE id = ? LIMIT 1",
        [id]
      );

      if (rows.length === 0) {
        return done(null, false);
      }

      done(null, rows[0]);
    } catch (err) {
      done(err);
    }
  });
};