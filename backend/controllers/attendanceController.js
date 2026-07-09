const crypto = require("crypto");
const db = require("../config/db");

// ========================================
// DISTANCE CALCULATE FUNCTION
// ========================================

const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const earthRadius = 6371000;

  const toRadians = (degree) => {
    return degree * (Math.PI / 180);
  };

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return earthRadius * c;
};

// ========================================
// FACULTY OPEN ATTENDANCE SESSION
// ========================================

const openSession = (req, res) => {
  const { class_id, latitude, longitude, allowed_radius } = req.body;

  if (req.user.role !== "faculty") {
    return res.status(403).json({
      success: false,
      message: "Only faculty can open attendance session",
    });
  }

  if (
    !class_id ||
    latitude === undefined ||
    longitude === undefined
  ) {
    return res.status(400).json({
      success: false,
      message: "Class ID, latitude and longitude are required",
    });
  }

  db.query(
    `
    SELECT id
    FROM classes
    WHERE id = ?
      AND faculty_id = ?
    `,
    [class_id, req.user.id],
    (classError, classes) => {
      if (classError) {
        console.log(classError);

        return res.status(500).json({
          success: false,
          message: "Database error",
        });
      }

      if (classes.length === 0) {
        return res.status(403).json({
          success: false,
          message: "You are not the faculty of this class",
        });
      }

      const sessionCode = crypto
        .randomBytes(3)
        .toString("hex")
        .toUpperCase();

      const radius = allowed_radius || 100;

      db.query(
        `
        INSERT INTO attendance_sessions
        (
          class_id,
          faculty_id,
          session_code,
          latitude,
          longitude,
          allowed_radius
        )
        VALUES (?, ?, ?, ?, ?, ?)
        `,
        [
          class_id,
          req.user.id,
          sessionCode,
          latitude,
          longitude,
          radius,
        ],
        (insertError, result) => {
          if (insertError) {
            console.log(insertError);

            return res.status(500).json({
              success: false,
              message: "Failed to open attendance session",
            });
          }

          return res.status(201).json({
            success: true,
            message: "Attendance session opened successfully",

            session: {
              id: result.insertId,
              class_id,
              session_code: sessionCode,
              latitude,
              longitude,
              allowed_radius: radius,
              status: "open",
            },
          });
        }
      );
    }
  );
};

// ========================================
// STUDENT MARK ATTENDANCE
// ========================================

const markAttendance = (req, res) => {
  const { session_code, latitude, longitude } = req.body;

  if (req.user.role !== "student") {
    return res.status(403).json({
      success: false,
      message: "Only students can mark attendance",
    });
  }

  if (
    !session_code ||
    latitude === undefined ||
    longitude === undefined
  ) {
    return res.status(400).json({
      success: false,
      message: "Session code, latitude and longitude are required",
    });
  }

  db.query(
    `
    SELECT *
    FROM attendance_sessions
    WHERE session_code = ?
      AND status = 'open'
    `,
    [session_code],
    (sessionError, sessions) => {
      if (sessionError) {
        console.log(sessionError);

        return res.status(500).json({
          success: false,
          message: "Database error",
        });
      }

      if (sessions.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Invalid session code or session is closed",
        });
      }

      const session = sessions[0];

      db.query(
        `
        SELECT id
        FROM class_students
        WHERE class_id = ?
          AND student_id = ?
        `,
        [session.class_id, req.user.id],
        (memberError, members) => {
          if (memberError) {
            console.log(memberError);

            return res.status(500).json({
              success: false,
              message: "Database error",
            });
          }

          if (members.length === 0) {
            return res.status(403).json({
              success: false,
              message: "You are not a member of this class",
            });
          }

          const distance = calculateDistance(
            Number(session.latitude),
            Number(session.longitude),
            Number(latitude),
            Number(longitude)
          );

          if (distance > session.allowed_radius) {
            return res.status(403).json({
              success: false,
              message: "You are outside the allowed attendance area",
              distance_meters: Number(distance.toFixed(2)),
              allowed_radius: session.allowed_radius,
            });
          }

          db.query(
            `
            INSERT INTO attendance_records
            (
              session_id,
              student_id,
              student_latitude,
              student_longitude,
              distance_meters,
              status
            )
            VALUES (?, ?, ?, ?, ?, 'present')
            `,
            [
              session.id,
              req.user.id,
              latitude,
              longitude,
              distance.toFixed(2),
            ],
            (insertError, result) => {
              if (insertError) {
                if (insertError.code === "ER_DUP_ENTRY") {
                  return res.status(409).json({
                    success: false,
                    message: "Attendance already marked",
                  });
                }

                console.log(insertError);

                return res.status(500).json({
                  success: false,
                  message: "Failed to mark attendance",
                });
              }

              return res.status(201).json({
                success: true,
                message: "Attendance marked successfully",

                attendance: {
                  id: result.insertId,
                  session_id: session.id,
                  student_id: req.user.id,
                  distance_meters: Number(distance.toFixed(2)),
                  status: "present",
                },
              });
            }
          );
        }
      );
    }
  );
};

// ========================================
// FACULTY VIEW ONE SESSION ATTENDANCE
// ========================================

const getSessionAttendance = (req, res) => {
  const { sessionId } = req.params;

  if (req.user.role !== "faculty") {
    return res.status(403).json({
      success: false,
      message: "Only faculty can view attendance",
    });
  }

  db.query(
    `
    SELECT id
    FROM attendance_sessions
    WHERE id = ?
      AND faculty_id = ?
    `,
    [sessionId, req.user.id],
    (sessionError, sessions) => {
      if (sessionError) {
        console.log(sessionError);

        return res.status(500).json({
          success: false,
          message: "Database error",
        });
      }

      if (sessions.length === 0) {
        return res.status(403).json({
          success: false,
          message: "You cannot view this attendance session",
        });
      }

      db.query(
        `
        SELECT
          ar.id,
          ar.student_id,
          u.name,
          u.email,
          ar.distance_meters,
          ar.status,
          ar.marked_at
        FROM attendance_records ar
        JOIN users u
          ON u.id = ar.student_id
        WHERE ar.session_id = ?
        ORDER BY ar.marked_at DESC
        `,
        [sessionId],
        (attendanceError, records) => {
          if (attendanceError) {
            console.log(attendanceError);

            return res.status(500).json({
              success: false,
              message: "Failed to fetch attendance",
            });
          }

          return res.status(200).json({
            success: true,
            count: records.length,
            attendance: records,
          });
        }
      );
    }
  );
};

// ========================================
// GET LOGGED-IN FACULTY PREVIOUS SESSIONS
// ========================================

const getFacultySessions = (req, res) => {
  if (req.user.role !== "faculty") {
    return res.status(403).json({
      success: false,
      message: "Only faculty can view sessions",
    });
  }

  db.query(
    `
    SELECT
      ats.id,
      ats.class_id,
      ats.session_code,
      ats.allowed_radius,
      ats.status,
      ats.started_at AS created_at,
      c.class_name,
      c.subject_name,
      COUNT(ar.id) AS attendance_count
    FROM attendance_sessions ats
    JOIN classes c
      ON c.id = ats.class_id
    LEFT JOIN attendance_records ar
      ON ar.session_id = ats.id
    WHERE ats.faculty_id = ?
    GROUP BY
      ats.id,
      ats.class_id,
      ats.session_code,
      ats.allowed_radius,
      ats.status,
      ats.started_at,
      c.class_name,
      c.subject_name
    ORDER BY ats.id DESC
    `,
    [req.user.id],
    (error, sessions) => {
      if (error) {
        console.log(error);

        return res.status(500).json({
          success: false,
          message: "Failed to fetch faculty sessions",
        });
      }

      return res.status(200).json({
        success: true,
        count: sessions.length,
        sessions,
      });
    }
  );
};

// ========================================
// GET LOGGED-IN FACULTY ASSIGNED CLASSES
// ========================================

const getMyClasses = (req, res) => {
  if (req.user.role !== "faculty") {
    return res.status(403).json({
      success: false,
      message: "Only faculty can view assigned classes",
    });
  }

  db.query(
    `
    SELECT
      id,
      class_name,
      subject_name,
      class_code
    FROM classes
    WHERE faculty_id = ?
    ORDER BY class_name ASC, subject_name ASC
    `,
    [req.user.id],
    (error, classes) => {
      if (error) {
        console.log(error);

        return res.status(500).json({
          success: false,
          message: "Failed to fetch faculty classes",
        });
      }

      return res.status(200).json({
        success: true,
        count: classes.length,
        classes,
      });
    }
  );
};

// ========================================
// EXPORTS
// ========================================

module.exports = {
  openSession,
  markAttendance,
  getSessionAttendance,
  getFacultySessions,
  getMyClasses,
};