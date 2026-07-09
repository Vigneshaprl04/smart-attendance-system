import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import * as faceapi from "@vladmandic/face-api";

function StudentDashboard() {
  const [sessionCode, setSessionCode] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const navigate = useNavigate();

  // ==========================================
  // STOP CAMERA
  // ==========================================

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.stop();
      });

      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setCameraReady(false);
  };

  // ==========================================
  // LOAD FACE MODELS
  // ==========================================

  useEffect(() => {
    const loadModels = async () => {
      try {
        const MODEL_URL = "/models";

        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);

        setModelsLoaded(true);
        setMessage("Face verification ready");
      } catch (error) {
        console.log(error);

        setMessage("Failed to load face models");
      }
    };

    loadModels();

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => {
          track.stop();
        });
      }
    };
  }, []);

  // ==========================================
  // LOGOUT
  // ==========================================

  const handleLogout = () => {
    stopCamera();

    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");

    navigate("/", {
      replace: true,
    });
  };

  // ==========================================
  // START CAMERA
  // ==========================================

  const startCamera = async () => {
    if (!modelsLoaded) {
      setMessage("Wait for face models to load");
      return;
    }

    try {
      const stream =
        await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",

            width: {
              ideal: 640,
            },

            height: {
              ideal: 480,
            },
          },

          audio: false,
        });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;

        await videoRef.current.play();
      }

      setCameraReady(true);

      setMessage(
        "Camera ready. Enter session code and mark attendance."
      );
    } catch (error) {
      console.log(error);

      setMessage(
        "Camera permission denied or camera unavailable"
      );
    }
  };

  // ==========================================
  // GET REGISTERED FACE
  // ==========================================

  const getRegisteredFace = async () => {
    const token = sessionStorage.getItem("token");

    if (!token) {
      throw new Error("Student login session not found");
    }

    const response = await axios.get(
      "http://localhost:5000/api/face/me",
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const descriptor = response.data.face_descriptor;

    if (
      !Array.isArray(descriptor) ||
      descriptor.length !== 128
    ) {
      throw new Error(
        "Registered face descriptor is invalid"
      );
    }

    return new Float32Array(descriptor);
  };

  // ==========================================
  // CAPTURE LIVE FACE
  // ==========================================

  const captureLiveFace = async () => {
    if (!videoRef.current) {
      throw new Error("Camera is not ready");
    }

    const results = await faceapi
      .detectAllFaces(
        videoRef.current,

        new faceapi.TinyFaceDetectorOptions({
          inputSize: 416,

          scoreThreshold: 0.5,
        })
      )
      .withFaceLandmarks()
      .withFaceDescriptors();

    if (results.length === 0) {
      throw new Error(
        "No face detected. Look directly at the camera."
      );
    }

    if (results.length > 1) {
      throw new Error(
        "Multiple faces detected. Keep only one person in camera."
      );
    }

    return results[0].descriptor;
  };

  // ==========================================
  // GET CURRENT LOCATION
  // ==========================================

  const getCurrentLocation = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(
          new Error("Geolocation is not supported")
        );

        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude:
              position.coords.latitude,

            longitude:
              position.coords.longitude,
          });
        },

        (error) => {
          if (
            error.code ===
            error.PERMISSION_DENIED
          ) {
            reject(
              new Error(
                "Location permission denied"
              )
            );
          } else if (
            error.code === error.TIMEOUT
          ) {
            reject(
              new Error(
                "Location request timed out"
              )
            );
          } else {
            reject(
              new Error(
                "Unable to get current location"
              )
            );
          }
        },

        {
          enableHighAccuracy: true,

          timeout: 10000,

          maximumAge: 0,
        }
      );
    });
  };

  // ==========================================
  // MARK ATTENDANCE
  // ==========================================

  const markAttendance = async () => {
    if (!sessionCode.trim()) {
      setMessage("Enter session code");

      return;
    }

    if (!modelsLoaded) {
      setMessage(
        "Face models are still loading"
      );

      return;
    }

    if (!cameraReady) {
      setMessage("Start camera first");

      return;
    }

    setLoading(true);

    try {
      // ======================================
      // 1. GET REGISTERED FACE
      // ======================================

      setMessage(
        "Getting registered face..."
      );

      const registeredDescriptor =
        await getRegisteredFace();

      // ======================================
      // 2. CAPTURE LIVE FACE
      // ======================================

      setMessage("Detecting live face...");

      const liveDescriptor =
        await captureLiveFace();

      // ======================================
      // 3. COMPARE FACE
      // ======================================

      const faceDistance =
        faceapi.euclideanDistance(
          registeredDescriptor,
          liveDescriptor
        );

      console.log(
        "Face Distance:",
        faceDistance
      );

      const FACE_MATCH_THRESHOLD = 0.6;

      if (
        faceDistance >
        FACE_MATCH_THRESHOLD
      ) {
        setMessage(
          `Face verification failed | Face Distance: ${faceDistance.toFixed(
            4
          )}`
        );

        return;
      }

      // ======================================
      // 4. GET GPS LOCATION
      // ======================================

      setMessage(
        "Face matched. Getting current location..."
      );

      const {
        latitude,
        longitude,
      } = await getCurrentLocation();

      // ======================================
      // 5. GET THIS TAB'S STUDENT TOKEN
      // ======================================

      const token =
        sessionStorage.getItem("token");

      if (!token) {
        throw new Error(
          "Student login session not found"
        );
      }

      // ======================================
      // 6. MARK ATTENDANCE
      // ======================================

      setMessage(
        "Face matched. Marking attendance..."
      );

      const response = await axios.post(
        "http://localhost:5000/api/attendance/mark",

        {
          session_code:
            sessionCode.trim(),

          latitude,

          longitude,
        },

        {
          headers: {
            Authorization:
              `Bearer ${token}`,
          },
        }
      );

      setMessage(
        `${
          response.data.message
        } | Face Distance: ${faceDistance.toFixed(
          4
        )} | GPS Distance: ${
          response.data.attendance
            .distance_meters
        } meters`
      );

      stopCamera();
    } catch (error) {
      console.log(error);

      setMessage(
        error.response?.data?.message ||
          error.message ||
          "Failed to mark attendance"
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // UI
  // ==========================================

  return (
    <div>
      <h1>Student Dashboard</h1>

      <p>{message}</p>

      <video
        ref={videoRef}
        width="640"
        height="480"
        autoPlay
        muted
        playsInline
        style={{
          border: "1px solid black",

          maxWidth: "100%",
        }}
      />

      <br />
      <br />

      <button
        onClick={startCamera}
        disabled={
          !modelsLoaded ||
          cameraReady ||
          loading
        }
      >
        Start Camera
      </button>

      {" "}

      <button
        onClick={stopCamera}
        disabled={
          !cameraReady ||
          loading
        }
      >
        Stop Camera
      </button>

      <br />
      <br />

      <p>
        Enter Faculty Attendance Session Code
      </p>

      <input
        type="text"
        placeholder="Enter Session Code"
        value={sessionCode}
        onChange={(e) =>
          setSessionCode(
            e.target.value.toUpperCase()
          )
        }
      />

      <br />
      <br />

      <button
        onClick={markAttendance}
        disabled={loading}
      >
        {loading
          ? "Verifying..."
          : "Verify Face & Mark Attendance"}
      </button>

      <br />
      <br />

      <button onClick={handleLogout}>
        Logout
      </button>
    </div>
  );
}

export default StudentDashboard;