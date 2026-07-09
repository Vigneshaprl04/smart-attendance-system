const db = require("../config/db");

// ========================================
// REGISTER / UPDATE STUDENT FACE
// ========================================

const registerFace = (req, res) => {
  const { face_descriptor } = req.body;

  if (req.user.role !== "student") {
    return res.status(403).json({
      success: false,
      message: "Only students can register face",
    });
  }

  if (
    !Array.isArray(face_descriptor) ||
    face_descriptor.length !== 128
  ) {
    return res.status(400).json({
      success: false,
      message: "Valid 128-value face descriptor is required",
    });
  }

  const validDescriptor = face_descriptor.every(
    (value) =>
      typeof value === "number" &&
      Number.isFinite(value)
  );

  if (!validDescriptor) {
    return res.status(400).json({
      success: false,
      message: "Face descriptor contains invalid values",
    });
  }

  db.query(
    `
    UPDATE users
    SET face_descriptor = ?
    WHERE id = ?
    AND role = 'student'
    `,
    [
      JSON.stringify(face_descriptor),
      req.user.id,
    ],
    (error, result) => {
      if (error) {
        console.log(error);

        return res.status(500).json({
          success: false,
          message: "Failed to save face descriptor",
        });
      }

      if (result.affectedRows === 0) {
        return res.status(404).json({
          success: false,
          message: "Student not found",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Face registered successfully",
      });
    }
  );
};

// ========================================
// GET LOGGED-IN STUDENT REGISTERED FACE
// ========================================

const getMyFace = (req, res) => {
  if (req.user.role !== "student") {
    return res.status(403).json({
      success: false,
      message: "Only students can access registered face",
    });
  }

  db.query(
    `
    SELECT face_descriptor
    FROM users
    WHERE id = ?
    AND role = 'student'
    `,
    [req.user.id],
    (error, users) => {
      if (error) {
        console.log(error);

        return res.status(500).json({
          success: false,
          message: "Failed to fetch registered face",
        });
      }

      if (users.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Student not found",
        });
      }

      if (!users[0].face_descriptor) {
        return res.status(404).json({
          success: false,
          message: "Face not registered",
        });
      }

      let faceDescriptor;

      try {
        faceDescriptor =
          typeof users[0].face_descriptor === "string"
            ? JSON.parse(users[0].face_descriptor)
            : users[0].face_descriptor;
      } catch (error) {
        return res.status(500).json({
          success: false,
          message: "Stored face descriptor is invalid",
        });
      }

      return res.status(200).json({
        success: true,
        face_descriptor: faceDescriptor,
      });
    }
  );
};

module.exports = {
  registerFace,
  getMyFace,
};