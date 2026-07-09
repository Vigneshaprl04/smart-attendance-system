import { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

function AdminSetup() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSetup = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);
      setMessage("");

      const response = await axios.post(
        "http://localhost:5000/api/auth/setup-admin",
        {
          name,
          email,
          password,
        }
      );

      setMessage(response.data.message);

      setName("");
      setEmail("");
      setPassword("");

      setTimeout(() => {
        navigate("/", {
          replace: true,
        });
      }, 1500);
    } catch (error) {
      console.log(error);

      setMessage(
        error.response?.data?.message ||
          "Failed to setup admin"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1>First Admin Setup</h1>

      <p>
        Create the first administrator account
      </p>

      <form onSubmit={handleSetup}>
        <input
          type="text"
          placeholder="Admin Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          disabled={loading}
        />

        <br />
        <br />

        <input
          type="email"
          placeholder="Admin Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          disabled={loading}
        />

        <br />
        <br />

        <input
          type="password"
          placeholder="Admin Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength="6"
          required
          disabled={loading}
        />

        <br />
        <br />

        <button
          type="submit"
          disabled={loading}
        >
          {loading
            ? "Creating Admin..."
            : "Create First Admin"}
        </button>
      </form>

      <p>{message}</p>
    </div>
  );
}

export default AdminSetup;