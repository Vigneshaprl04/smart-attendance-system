const db = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// ==========================================
// FIRST ADMIN SETUP
// ==========================================

const setupAdmin = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 6 characters",
      });
    }

    // Check whether an admin already exists

    db.query(
      "SELECT id FROM users WHERE role = 'admin' LIMIT 1",
      async (adminError, admins) => {
        if (adminError) {
          console.log(adminError);

          return res.status(500).json({
            success: false,
            message: "Database error",
          });
        }

        // First-admin setup endpoint becomes unavailable
        // after an admin has been created.

        if (admins.length > 0) {
          return res.status(403).json({
            success: false,
            message: "Admin setup has already been completed",
          });
        }

        // Check duplicate email

        db.query(
          "SELECT id FROM users WHERE email = ? LIMIT 1",
          [email],
          async (emailError, users) => {
            if (emailError) {
              console.log(emailError);

              return res.status(500).json({
                success: false,
                message: "Database error",
              });
            }

            if (users.length > 0) {
              return res.status(409).json({
                success: false,
                message: "Email already registered",
              });
            }

            const hashedPassword = await bcrypt.hash(
              password,
              10
            );

            db.query(
              `
              INSERT INTO users
              (
                name,
                email,
                password,
                role
              )
              VALUES (?, ?, ?, 'admin')
              `,
              [name, email, hashedPassword],
              (insertError, result) => {
                if (insertError) {
                  console.log(insertError);

                  return res.status(500).json({
                    success: false,
                    message: "Admin setup failed",
                  });
                }

                return res.status(201).json({
                  success: true,
                  message: "First admin created successfully",

                  user: {
                    id: result.insertId,
                    name,
                    email,
                    role: "admin",
                  },
                });
              }
            );
          }
        );
      }
    );
  } catch (error) {
    console.log(error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ==========================================
// REGISTER STUDENT OR FACULTY
// ==========================================

const registerUser = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    // Public registration cannot create admins.

    if (
      role !== "student" &&
      role !== "faculty"
    ) {
      return res.status(400).json({
        success: false,
        message: "Role must be student or faculty",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 6 characters",
      });
    }

    db.query(
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [email],
      async (error, results) => {
        if (error) {
          console.log(error);

          return res.status(500).json({
            success: false,
            message: "Database error",
          });
        }

        if (results.length > 0) {
          return res.status(409).json({
            success: false,
            message: "Email already registered",
          });
        }

        const hashedPassword = await bcrypt.hash(
          password,
          10
        );

        db.query(
          `
          INSERT INTO users
          (
            name,
            email,
            password,
            role
          )
          VALUES (?, ?, ?, ?)
          `,
          [name, email, hashedPassword, role],
          (insertError, result) => {
            if (insertError) {
              console.log(insertError);

              return res.status(500).json({
                success: false,
                message: "User registration failed",
              });
            }

            return res.status(201).json({
              success: true,
              message: "User registered successfully",

              user: {
                id: result.insertId,
                name,
                email,
                role,
              },
            });
          }
        );
      }
    );
  } catch (error) {
    console.log(error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ==========================================
// LOGIN
// ==========================================

const loginUser = (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    db.query(
      "SELECT * FROM users WHERE email = ? LIMIT 1",
      [email],
      async (error, results) => {
        if (error) {
          console.log(error);

          return res.status(500).json({
            success: false,
            message: "Database error",
          });
        }

        if (results.length === 0) {
          return res.status(401).json({
            success: false,
            message: "Invalid email or password",
          });
        }

        const user = results[0];

        const isPasswordCorrect =
          await bcrypt.compare(
            password,
            user.password
          );

        if (!isPasswordCorrect) {
          return res.status(401).json({
            success: false,
            message: "Invalid email or password",
          });
        }

        if (!process.env.JWT_SECRET) {
          console.log("JWT_SECRET is missing");

          return res.status(500).json({
            success: false,
            message: "Server configuration error",
          });
        }

        const token = jwt.sign(
          {
            id: user.id,
            role: user.role,
          },
          process.env.JWT_SECRET,
          {
            expiresIn: "1d",
          }
        );

        return res.status(200).json({
          success: true,
          message: "Login successful",
          token,

          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
          },
        });
      }
    );
  } catch (error) {
    console.log(error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ==========================================
// GET LOGGED-IN USER PROFILE
// ==========================================

const getProfile = (req, res) => {
  db.query(
    `
    SELECT
      id,
      name,
      email,
      role,
      created_at
    FROM users
    WHERE id = ?
    `,
    [req.user.id],
    (error, results) => {
      if (error) {
        console.log(error);

        return res.status(500).json({
          success: false,
          message: "Database error",
        });
      }

      if (results.length === 0) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      return res.status(200).json({
        success: true,
        user: results[0],
      });
    }
  );
};

// ==========================================
// EXPORTS
// ==========================================

module.exports = {
  setupAdmin,
  registerUser,
  loginUser,
  getProfile,
};