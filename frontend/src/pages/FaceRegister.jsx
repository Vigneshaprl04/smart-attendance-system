import { useEffect, useRef, useState } from "react";
import * as faceapi from "@vladmandic/face-api";
import axios from "axios";

function FaceRegister() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [message, setMessage] = useState("Loading face models...");
  const [descriptor, setDescriptor] = useState(null);
  const [saving, setSaving] = useState(false);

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
        setMessage("Face models loaded successfully");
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

        streamRef.current = null;
      }
    };
  }, []);

  // ==========================================
  // START CAMERA
  // ==========================================

  const startCamera = async () => {
    if (!modelsLoaded) {
      setMessage("Wait for face models to load");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraReady(true);
      setDescriptor(null);

      setMessage("Camera ready. Keep one face clearly visible.");
    } catch (error) {
      console.log(error);

      setMessage("Camera permission denied or camera unavailable");
    }
  };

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
  // CAPTURE FACE
  // ==========================================

  const captureFace = async () => {
    if (!cameraReady || !videoRef.current) {
      setMessage("Start camera first");
      return;
    }

    setMessage("Detecting face...");

    try {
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
        setMessage("No face detected. Look directly at the camera.");
        return;
      }

      if (results.length > 1) {
        setMessage(
          "Multiple faces detected. Keep only one person in camera."
        );
        return;
      }

      const faceDescriptor = Array.from(results[0].descriptor);

      setDescriptor(faceDescriptor);

      setMessage(
        `Face captured successfully. Descriptor length: ${faceDescriptor.length}`
      );
    } catch (error) {
      console.log(error);

      setMessage("Failed to capture face");
    }
  };

  // ==========================================
  // SAVE FACE
  // ==========================================

  const saveFace = async () => {
    if (!descriptor) {
      setMessage("Capture face first");
      return;
    }

    const token = sessionStorage.getItem("token");

    if (!token) {
      setMessage("Student login session not found");
      return;
    }

    try {
      setSaving(true);
      setMessage("Saving face...");

      const response = await axios.post(
        "http://localhost:5000/api/face/register",
        {
          face_descriptor: descriptor,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setMessage(response.data.message);

      stopCamera();
    } catch (error) {
      console.log(error);

      setMessage(
        error.response?.data?.message ||
          "Failed to register face"
      );
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // UI
  // ==========================================

  return (
    <div>
      <h1>Register Face</h1>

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
        disabled={!modelsLoaded || cameraReady || saving}
      >
        Start Camera
      </button>

      {" "}

      <button
        onClick={captureFace}
        disabled={!cameraReady || saving}
      >
        Capture Face
      </button>

      {" "}

      <button
        onClick={saveFace}
        disabled={!descriptor || saving}
      >
        {saving ? "Saving..." : "Save Face"}
      </button>

      {" "}

      <button
        onClick={stopCamera}
        disabled={!cameraReady || saving}
      >
        Stop Camera
      </button>

      {descriptor && (
        <div>
          <h2>Face Capture Result</h2>

          <p>Descriptor Length: {descriptor.length}</p>

          <p>Face is ready to save to backend.</p>
        </div>
      )}
    </div>
  );
}

export default FaceRegister;