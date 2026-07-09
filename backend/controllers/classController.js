const crypto = require("crypto");
const db = require("../config/db");

const createClass = (req, res) => {
  const { class_name, subject_name } = req.body;

  if (req.user.role !== "faculty") {
    return res.status(403).json({
      success: false,
      message: "Only faculty can create classes",
    });
  }

  if (!class_name || !subject_name) {
    return res.status(400).json({
      success: false,
      message: "Class name and subject name are required",
    });
  }

  const classCode = crypto.randomBytes(3).toString("hex").toUpperCase();

  db.query(
    `INSERT INTO classes
     (class_name, subject_name, class_code, faculty_id)
     VALUES (?, ?, ?, ?)`,
    [class_name, subject_name, classCode, req.user.id],
    (error, result) => {
      if (error) {
        console.log(error);

        return res.status(500).json({
          success: false,
          message: "Class creation failed",
        });
      }

      return res.status(201).json({
        success: true,
        message: "Class created successfully",
        class: {
          id: result.insertId,
          class_name,
          subject_name,
          class_code: classCode,
          faculty_id: req.user.id,
        },
      });
    }
  );
};

module.exports = {
  createClass,
};
const joinClass = (req, res) => {
  const { class_code } = req.body;

  if (req.user.role !== "student") {
    return res.status(403).json({
      success: false,
      message: "Only students can join classes",
    });
  }

  if (!class_code) {
    return res.status(400).json({
      success: false,
      message: "Class code is required",
    });
  }

  db.query(
    "SELECT id, class_name, subject_name FROM classes WHERE class_code = ?",
    [class_code],
    (error, classes) => {
      if (error) {
        return res.status(500).json({
          success: false,
          message: "Database error",
        });
      }

      if (classes.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Invalid class code",
        });
      }

      const classData = classes[0];

      db.query(
        "INSERT INTO class_students (class_id, student_id) VALUES (?, ?)",
        [classData.id, req.user.id],
        (insertError) => {
          if (insertError) {
            if (insertError.code === "ER_DUP_ENTRY") {
              return res.status(409).json({
                success: false,
                message: "Student already joined this class",
              });
            }

            return res.status(500).json({
              success: false,
              message: "Failed to join class",
            });
          }

          return res.status(201).json({
            success: true,
            message: "Class joined successfully",
            class: classData,
          });
        }
      );
    }
  );
};
module.exports = {
  createClass,
  joinClass,
};