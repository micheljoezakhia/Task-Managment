import React, { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Clock } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

function getCurrentLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation not supported"));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        });
      },
      (err) => reject(err),
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  });
}

function formatDuration(from) {
  if (!from) return "";
  const diffMs = Date.now() - new Date(from).getTime();
  const mins = Math.floor(diffMs / 60000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;

  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export default function AttendanceClockCard() {
  const { authHeaders } = useAuth();

  const [loading, setLoading] = useState(false);
  const [clockedIn, setClockedIn] = useState(false);
  const [clockInTime, setClockInTime] = useState(null);
  const [duration, setDuration] = useState("");

  const fetchStatus = async () => {
    try {
      const res = await axios.get(
        `${BASE_URL}/attendance_status.php`,
        { headers: authHeaders }
      );

      if (res.data?.success) {
        setClockedIn(res.data.clockedIn);
        setClockInTime(res.data.attendance?.clock_in || null);
      }
    } catch (err) {
      console.error("Attendance status error:", err);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  useEffect(() => {
    if (!clockedIn || !clockInTime) {
      setDuration("");
      return;
    }

    const update = () => setDuration(formatDuration(clockInTime));
    update();

    const id = setInterval(update, 60000);
    return () => clearInterval(id);
  }, [clockedIn, clockInTime]);

  const toggleAttendance = async () => {
    if (loading) return;
    setLoading(true);

    try {
      const location = await getCurrentLocation();

      const res = await axios.post(
        `${BASE_URL}/${clockedIn ? "clock_out" : "clock_in"}.php`,
        location,
        {
          headers: {
            ...authHeaders,
            "Content-Type": "application/json",
          },
        }
      );

      if (res.data?.success) {
        toast.success(clockedIn ? "Clocked out" : "Clocked in");
        fetchStatus();
      } else {
        toast.error(res.data?.message || "Action failed");
      }
    } catch (err) {
      if (err.code === 1) {
        toast.error("Location permission denied. Location is required.");
      } else if (err.code === 2) {
        toast.error("Location unavailable. Please try again.");
      } else if (err.code === 3) {
        toast.error("Location request timed out.");
      } else {
        toast.error("Cannot clock without location");
      }
    }
    finally {
          setLoading(false);
        }
      };

  return (
    <div className="flex flex-col items-center gap-1">
      <button
        onClick={toggleAttendance}
        disabled={loading}
        className={`
          inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium
          transition-all border
          ${
            clockedIn
              ? "bg-green-50 text-green-700 border-green-200 hover:bg-green-100"
              : "bg-gray-100 text-gray-700 border-gray-200 hover:bg-gray-200"
          }
          ${loading ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
        `}
      >
        <Clock className="w-3.5 h-3.5" />
        {clockedIn ? "Check Out" : "Check In"}
      </button>

      {clockedIn && duration && (
        <span className="text-[11px] text-gray-500">
          {duration}
        </span>
      )}
    </div>
  );
}
