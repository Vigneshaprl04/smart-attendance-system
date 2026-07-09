import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

function FacultyDashboard() {
  const [selectedClassName, setSelectedClassName] = useState("");
  const [classId, setClassId] = useState("");
  const [radius, setRadius] = useState("100");

  const [message, setMessage] = useState("");
  const [sessionCode, setSessionCode] = useState("");
  const [sessionId, setSessionId] = useState(null);

  const [loading, setLoading] = useState(false);
  const [classesLoading, setClassesLoading] = useState(false);
  const [sessionsLoading, setSessionsLoading] = useState(false);

  const [facultyClasses, setFacultyClasses] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [attendance, setAttendance] = useState([]);

  const navigate = useNavigate();

  // ==========================================
  // GET TOKEN
  // ==========================================

  const getToken = () => {
    return sessionStorage.getItem("token");
  };

  // ==========================================
  // GET FACULTY ASSIGNED CLASSES + SUBJECTS
  // ==========================================

  const fetchFacultyClasses = useCallback(async () => {
    try {
      setClassesLoading(true);

      const token = getToken();

      if (!token) {
        throw new Error("Faculty login session not found");
      }

      const response = await axios.get(
        "http://localhost:5000/api/attendance/faculty/classes",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setFacultyClasses(response.data.classes || []);
    } catch (error) {
      console.log(error);

      setMessage(
        error.response?.data?.message ||
          error.message ||
          "Failed to load assigned classes"
      );
    } finally {
      setClassesLoading(false);
    }
  }, []);

  // ==========================================
  // UNIQUE CLASS NAMES
  // ==========================================

  const uniqueClassNames = useMemo(() => {
    return [
      ...new Set(
        facultyClasses.map((item) => item.class_name)
      ),
    ];
  }, [facultyClasses]);

  // ==========================================
  // SUBJECTS FOR SELECTED CLASS
  // ==========================================

  const availableSubjects = useMemo(() => {
    if (!selectedClassName) {
      return [];
    }

    const subjectMap = new Map();

    facultyClasses
      .filter(
        (item) =>
          item.class_name === selectedClassName
      )
      .forEach((item) => {
        // Duplicate class + subject rows irundha
        // first row mattum use pannum.

        if (!subjectMap.has(item.subject_name)) {
          subjectMap.set(item.subject_name, item);
        }
      });

    return Array.from(subjectMap.values());
  }, [facultyClasses, selectedClassName]);

  // ==========================================
  // GET FACULTY SESSIONS
  // ==========================================

  const fetchFacultySessions = useCallback(
    async (showLoading = false) => {
      try {
        if (showLoading) {
          setSessionsLoading(true);
        }

        const token = getToken();

        if (!token) {
          throw new Error(
            "Faculty login session not found"
          );
        }

        const response = await axios.get(
          "http://localhost:5000/api/attendance/faculty/sessions",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        setSessions(response.data.sessions || []);
      } catch (error) {
        console.log(error);

        if (showLoading) {
          setMessage(
            error.response?.data?.message ||
              error.message ||
              "Failed to load faculty sessions"
          );
        }
      } finally {
        if (showLoading) {
          setSessionsLoading(false);
        }
      }
    },
    []
  );

  // ==========================================
  // GET SESSION ATTENDANCE
  // ==========================================

  const fetchSessionAttendance = useCallback(
    async (selectedSessionId, silent = false) => {
      if (!selectedSessionId) {
        return;
      }

      try {
        const token = getToken();

        if (!token) {
          throw new Error(
            "Faculty login session not found"
          );
        }

        const response = await axios.get(
          `http://localhost:5000/api/attendance/sessions/${selectedSessionId}/records`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        setSessionId(selectedSessionId);

        setAttendance(
          response.data.attendance || []
        );

        if (!silent) {
          if (
            response.data.attendance.length === 0
          ) {
            setMessage(
              "No students have marked attendance yet"
            );
          } else {
            setMessage(
              "Attendance loaded successfully"
            );
          }
        }
      } catch (error) {
        console.log(error);

        if (!silent) {
          setMessage(
            error.response?.data?.message ||
              error.message ||
              "Failed to load attendance"
          );
        }
      }
    },
    []
  );

  // ==========================================
  // INITIAL LOAD
  // ==========================================

  useEffect(() => {
    fetchFacultyClasses();
    fetchFacultySessions(true);
  }, [
    fetchFacultyClasses,
    fetchFacultySessions,
  ]);

  // ==========================================
  // AUTO REFRESH SESSIONS EVERY 5 SECONDS
  // ==========================================

  useEffect(() => {
    const interval = setInterval(() => {
      fetchFacultySessions(false);
    }, 5000);

    return () => clearInterval(interval);
  }, [fetchFacultySessions]);

  // ==========================================
  // AUTO REFRESH SELECTED RECORDS
  // ==========================================

  useEffect(() => {
    if (!sessionId) {
      return;
    }

    const interval = setInterval(() => {
      fetchSessionAttendance(sessionId, true);
    }, 5000);

    return () => clearInterval(interval);
  }, [sessionId, fetchSessionAttendance]);

  // ==========================================
  // CLASS CHANGE
  // ==========================================

  const handleClassChange = (e) => {
    const value = e.target.value;

    setSelectedClassName(value);

    // Reset selected subject/class ID

    setClassId("");
  };

  // ==========================================
  // SUBJECT CHANGE
  // ==========================================

  const handleSubjectChange = (e) => {
    setClassId(e.target.value);
  };

  // ==========================================
  // LOGOUT
  // ==========================================

  const handleLogout = () => {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");

    navigate("/", {
      replace: true,
    });
  };

  // ==========================================
  // OPEN ATTENDANCE SESSION
  // ==========================================

  const openAttendanceSession = () => {
    if (!selectedClassName) {
      setMessage("Choose class first");
      return;
    }

    if (!classId) {
      setMessage("Choose subject first");
      return;
    }

    if (!radius || Number(radius) <= 0) {
      setMessage("Enter valid allowed radius");
      return;
    }

    if (!navigator.geolocation) {
      setMessage("Geolocation is not supported");
      return;
    }

    setLoading(true);

    setMessage(
      "Getting faculty current location..."
    );

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const token = getToken();

          if (!token) {
            throw new Error(
              "Faculty login session not found"
            );
          }

          const response = await axios.post(
            "http://localhost:5000/api/attendance/sessions",

            {
              class_id: Number(classId),

              latitude:
                position.coords.latitude,

              longitude:
                position.coords.longitude,

              allowed_radius: Number(radius),
            },

            {
              headers: {
                Authorization:
                  `Bearer ${token}`,
              },
            }
          );

          const newSession =
            response.data.session;

          setSessionCode(
            newSession.session_code
          );

          setSessionId(newSession.id);

          setAttendance([]);

          setMessage(response.data.message);

          await fetchFacultySessions(false);

          await fetchSessionAttendance(
            newSession.id,
            true
          );
        } catch (error) {
          console.log(error);

          setMessage(
            error.response?.data?.message ||
              error.message ||
              "Failed to open attendance session"
          );
        } finally {
          setLoading(false);
        }
      },

      (error) => {
        console.log(error);

        setLoading(false);

        if (
          error.code ===
          error.PERMISSION_DENIED
        ) {
          setMessage(
            "Location permission denied"
          );
        } else if (
          error.code === error.TIMEOUT
        ) {
          setMessage(
            "Location request timed out"
          );
        } else {
          setMessage(
            "Unable to get current location"
          );
        }
      },

      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  // ==========================================
  // VIEW RECORDS
  // ==========================================

  const viewSessionAttendance = async (
    selectedSessionId
  ) => {
    await fetchSessionAttendance(
      selectedSessionId,
      false
    );
  };

  // ==========================================
  // SELECTED SUBJECT DETAILS
  // ==========================================

  const selectedAssignment =
    facultyClasses.find(
      (item) => String(item.id) === String(classId)
    );

  // ==========================================
  // UI
  // ==========================================

  return (
    <div>
      <h1>Faculty Dashboard</h1>

      <h2>Open New Attendance Session</h2>

      {/* CLASS DROPDOWN */}

      <p>Choose Class</p>

      <select
        value={selectedClassName}
        onChange={handleClassChange}
        disabled={classesLoading}
      >
        <option value="">
          {classesLoading
            ? "Loading Classes..."
            : "Select Class"}
        </option>

        {uniqueClassNames.map((className) => (
          <option
            key={className}
            value={className}
          >
            {className}
          </option>
        ))}
      </select>

      <br />
      <br />

      {/* SUBJECT DROPDOWN */}

      <p>Choose Subject</p>

      <select
        value={classId}
        onChange={handleSubjectChange}
        disabled={
          !selectedClassName ||
          availableSubjects.length === 0
        }
      >
        <option value="">
          Select Subject
        </option>

        {availableSubjects.map((item) => (
          <option
            key={item.id}
            value={item.id}
          >
            {item.subject_name}
          </option>
        ))}
      </select>

      {/* SELECTED DETAILS */}

      {selectedAssignment && (
        <div>
          <p>
            Selected Class:{" "}
            {selectedAssignment.class_name}
          </p>

          <p>
            Selected Subject:{" "}
            {selectedAssignment.subject_name}
          </p>
        </div>
      )}

      <p>Allowed Radius (meters)</p>

      <input
        type="number"
        min="1"
        placeholder="Allowed Radius"
        value={radius}
        onChange={(e) =>
          setRadius(e.target.value)
        }
      />

      <br />
      <br />

      <button
        onClick={openAttendanceSession}
        disabled={
          loading ||
          !selectedClassName ||
          !classId
        }
      >
        {loading
          ? "Getting Location..."
          : "Open Attendance Session"}
      </button>

      <p>{message}</p>

      {/* NEW SESSION */}

      {sessionCode && (
        <div>
          <h2>New Session Created</h2>

          <h3>
            Session Code: {sessionCode}
          </h3>

          <p>Session ID: {sessionId}</p>

          {selectedAssignment && (
            <>
              <p>
                Class:{" "}
                {selectedAssignment.class_name}
              </p>

              <p>
                Subject:{" "}
                {selectedAssignment.subject_name}
              </p>
            </>
          )}

          <p>
            Share this code with students
          </p>
        </div>
      )}

      <hr />

      {/* SESSIONS */}

      <h2>My Attendance Sessions</h2>

      <p>
        Auto refresh enabled: every 5 seconds
      </p>

      {sessionsLoading ? (
        <p>Loading sessions...</p>
      ) : sessions.length === 0 ? (
        <p>No attendance sessions found</p>
      ) : (
        <table border="1" cellPadding="10">
          <thead>
            <tr>
              <th>Session ID</th>
              <th>Class</th>
              <th>Subject</th>
              <th>Session Code</th>
              <th>Radius</th>
              <th>Status</th>
              <th>Students Present</th>
              <th>Created Time</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {sessions.map((session) => (
              <tr key={session.id}>
                <td>{session.id}</td>

                <td>{session.class_name}</td>

                <td>{session.subject_name}</td>

                <td>{session.session_code}</td>

                <td>
                  {session.allowed_radius} m
                </td>

                <td>{session.status}</td>

                <td>
                  {session.attendance_count}
                </td>

                <td>
                  {new Date(
                    session.created_at
                  ).toLocaleString()}
                </td>

                <td>
                  <button
                    onClick={() =>
                      viewSessionAttendance(
                        session.id
                      )
                    }
                  >
                    View Records
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <br />

      {/* ATTENDANCE RECORDS */}

      {sessionId && (
        <div>
          <h2>
            Attendance Records - Session{" "}
            {sessionId}
          </h2>

          <p>
            Selected records auto-refresh every
            5 seconds
          </p>

          {attendance.length === 0 ? (
            <p>
              No attendance records to display
            </p>
          ) : (
            <table border="1" cellPadding="10">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Distance</th>
                  <th>Status</th>
                  <th>Marked Time</th>
                </tr>
              </thead>

              <tbody>
                {attendance.map((record) => (
                  <tr key={record.id}>
                    <td>{record.name}</td>

                    <td>{record.email}</td>

                    <td>
                      {record.distance_meters} m
                    </td>

                    <td>{record.status}</td>

                    <td>
                      {new Date(
                        record.marked_at
                      ).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <br />
      <br />

      <button onClick={handleLogout}>
        Logout
      </button>
    </div>
  );
}

export default FacultyDashboard;