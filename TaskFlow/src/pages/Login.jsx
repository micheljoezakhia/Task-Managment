import React, { useState } from "react";
import { Activity } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${BASE_URL}/login.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (data.success) {
        login({
          userId: data.user_id,
          isAdmin: String(data.is_admin) === "1",
          username: data.username,
          teamsLed: data.teams_led || [],
          teamIds: data.team_ids || [],
          can_issue_ptw: data.can_issue_ptw === 1,
        });

        setLoading(false);
        
        // ✅ CHECK FOR QR REDIRECT
        const qrRedirect = sessionStorage.getItem('qr_redirect');
        if (qrRedirect) {
          sessionStorage.removeItem('qr_redirect');
          window.location.href = qrRedirect; // Use window.location for full page reload
        } else {
          navigate("/");
        }
      } else {
        setError(data.message || "Login failed");
        setLoading(false);
      }
    } catch (err) {
      console.error(err);
      setError("Error connecting to server");
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50 px-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-gray-300 rounded-xl p-10 w-full max-w-md shadow-lg"
      >
        {/* HEADER */}
        <div className="flex flex-col items-center mb-8">
          <Activity className="text-gray-700 w-14 h-14 mb-3" />
          <h2 className="text-gray-900 text-3xl font-semibold tracking-wide">
            TaskFlow
          </h2>
        </div>

        {/* ERROR */}
        {error && (
          <div className="bg-red-100 text-red-700 rounded-md px-3 py-2 mb-6 font-medium text-center shadow-sm animate-shake">
            {error}
          </div>
        )}

        {/* USERNAME */}
        <input
          type="text"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="w-full bg-gray-100 border border-gray-300 rounded-md px-4 py-3 mb-5 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-500 transition"
          required
          autoComplete="username"
          disabled={loading}
        />

        {/* PASSWORD */}
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full bg-gray-100 border border-gray-300 rounded-md px-4 py-3 mb-8 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-500 transition"
          required
          autoComplete="current-password"
          disabled={loading}
        />

        {/* LOGIN BUTTON */}
        <button
          type="submit"
          disabled={loading}
          className={`
            w-full flex items-center justify-center gap-2
            bg-gray-900 text-white font-semibold rounded-md py-3
            tracking-wide shadow-md
            transition-all duration-200
            hover:bg-gray-800
            active:scale-[0.98]
            disabled:opacity-70 disabled:cursor-not-allowed
          `}
        >
          {loading ? (
            <>
              <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Logging in...
            </>
          ) : (
            "Login"
          )}
        </button>
      </form>
    </div>
  );
}