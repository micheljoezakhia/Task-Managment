import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Bell, X, CheckSquare, Layers, Users, FolderKanban, AlertCircle, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/shadcn_components/button";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const RAW_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";
const BASE_URL = RAW_BASE_URL.replace(/\/+$/, "");

export default function Notifications({ userId }) {
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const abortControllerRef = useRef(null);
  const intervalRef = useRef(null);
  const fetchIntervalMs = 30000;

  /* -----------------------------
     STORAGE HELPERS (USER SAFE)
  ------------------------------ */
  const lastSeenKey = `lastSeenNotificationId:${userId}`;

  const getLastSeenId = () => {
    const v = sessionStorage.getItem(lastSeenKey);
    return v ? Number(v) : 0;
  };

  const setLastSeenId = (id) => {
    sessionStorage.setItem(lastSeenKey, String(id));
  };

  /* -----------------------------
     ENDPOINT
  ------------------------------ */
  const endpoint = useMemo(() => {
    if (!userId) return null;
    return `${BASE_URL}/get_notifications.php?user_id=${encodeURIComponent(userId)}`;
  }, [userId]);

  /* -----------------------------
     FETCH NOTIFICATIONS
  ------------------------------ */
  const fetchNotifications = useCallback(async (reason = "poll") => {
    if (!endpoint) return;

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const ac = new AbortController();
    abortControllerRef.current = ac;

    if (reason === "open") setLoading(true);
    setError("");

    try {
      const res = await fetch(endpoint, {
        headers: { Accept: "application/json" },
        signal: ac.signal,
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (!Array.isArray(data.notifications)) {
        setNotifications([]);
        return;
      }

      setNotifications(data.notifications);
    } catch (err) {
      if (err.name !== "AbortError") {
        console.error("[Notifications] Fetch failed:", err);
        setError("Failed to load notifications");
      }
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  /* -----------------------------
     INITIAL LOAD + POLLING
  ------------------------------ */
  useEffect(() => {
    if (!endpoint) return;

    fetchNotifications("mount");

    intervalRef.current = setInterval(
      () => fetchNotifications("poll"),
      fetchIntervalMs
    );

    return () => {
      clearInterval(intervalRef.current);
      abortControllerRef.current?.abort();
    };
  }, [endpoint, fetchNotifications]);

  /* -----------------------------
     WINDOW FOCUS REFRESH
  ------------------------------ */
  useEffect(() => {
    const onFocus = () => fetchNotifications("focus");
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [fetchNotifications]);

  /* -----------------------------
     CROSS-TAB REAL-TIME SIGNAL
  ------------------------------ */
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "notification:ping") {
        fetchNotifications("cross-tab");
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [fetchNotifications]);

  /* -----------------------------
     🆕 CUSTOM EVENT FOR IMMEDIATE FETCH
  ------------------------------ */
  useEffect(() => {
    const onRefresh = () => {
      console.log("[Notifications] Immediate refresh triggered");
      fetchNotifications("immediate");
    };
    window.addEventListener("refresh-notifications", onRefresh);
    return () => window.removeEventListener("refresh-notifications", onRefresh);
  }, [fetchNotifications]);

  /* -----------------------------
     TOAST FOR NEW NOTIFICATIONS
  ------------------------------ */
  useEffect(() => {
    if (!notifications.length) return;

    const newestId = notifications[0].id;
    const lastSeen = getLastSeenId();

    if (newestId <= lastSeen) return;

    const newOnes = notifications.filter(n => n.id > lastSeen);

    newOnes
      .slice()
      .reverse()
      .forEach(n => {
        toast(n.message, {
          description: formatTimestamp(n.created_at),
          action: n.link
            ? { label: "Open", onClick: () => navigate(n.link) }
            : undefined,
        });
      });

    setLastSeenId(newestId);

    // 🔔 Notify other tabs
    localStorage.setItem("notification:ping", Date.now().toString());
  }, [notifications, navigate]);

  /* -----------------------------
     MARK AS READ
  ------------------------------ */
  const markAsRead = async (id) => {
    // Optimistic UI: remove immediately (keeps app feeling fast)
    setNotifications(prev => prev.filter(n => n.id !== id));

    try {
      const res = await fetch(`${BASE_URL}/mark_notification_read.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notification_id: id }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error || "Failed to mark as read");
      }

      // ✅ Success — nothing else needed
    } catch (err) {
      console.error("[Notifications] markAsRead failed:", err);

      // Optional: re-fetch to re-sync UI if backend failed
      fetchNotifications("markAsRead-failed");

      toast.error("Failed to mark notification as read");
    }
  };

  const unreadCount = notifications.length;
  
  const markAllAsRead = async () => {
    if (notifications.length === 0) return;

    // Optimistic UI: clear all immediately
    const ids = notifications.map(n => n.id);
    setNotifications([]);

    try {
      await Promise.all(
        ids.map(id =>
          fetch(`${BASE_URL}/mark_notification_read.php`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ notification_id: id }),
          })
        )
      );

      toast.success("All notifications marked as read");
    } catch (err) {
      console.error("[Notifications] markAllAsRead failed:", err);

      // Re-sync if anything failed
      fetchNotifications("markAllAsRead-failed");

      toast.error("Failed to mark all notifications as read");
    }
  };

  /* -----------------------------
     UI HELPERS
  ------------------------------ */
  const getIcon = (type) => {
    switch (type) {
      case "subtask": return <Layers className="w-5 h-5 text-blue-500" />;
      case "team": return <Users className="w-5 h-5 text-orange-500" />;
      case "project": return <FolderKanban className="w-5 h-5 text-indigo-500" />;
      case "customer": return <Users className="w-5 h-5 text-green-500" />;
      case "mention": return <MessageSquare className="w-5 h-5 text-purple-500" />;
      default: return <CheckSquare className="w-5 h-5 text-green-500" />;
    }
  };

  /* -----------------------------
     RENDER
  ------------------------------ */
  return (
    <div className="relative">
      <Button variant="ghost" onClick={() => setOpen(o => !o)}>
        <Bell className="w-6 h-6" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 px-2 py-0.5 text-xs bg-red-600 text-white rounded-full">
            {unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <>
          {/* Backdrop - darkens screen on mobile, invisible on desktop */}
          <div 
            className="fixed inset-0 z-40 bg-black/50 md:bg-transparent transition-opacity" 
            onClick={() => setOpen(false)} 
          />
          
          {/* Notification Panel - Bottom sheet on mobile, Popover on desktop */}
          <div className={`
            fixed md:absolute
            left-0 right-0 bottom-0 md:left-full md:right-auto md:bottom-auto
            md:ml-2 md:mt-2 md:w-96
            w-full
            bg-white border rounded-t-2xl md:rounded-lg shadow-2xl z-50
            transform transition-transform duration-300 ease-out
            ${open ? 'translate-y-0' : 'translate-y-full md:translate-y-0'}
            max-h-[85vh] md:max-h-[500px]
            flex flex-col
          `}>
            {/* Mobile Handle Indicator (top of panel) */}
            <div className="md:hidden absolute top-2 left-1/2 -translate-x-1/2 w-10 h-1 bg-gray-300 rounded-full" />
            
            {/* Header */}
            <div className="p-4 pt-6 md:pt-4 border-b font-semibold flex justify-between items-center flex-shrink-0">
              <span className="text-lg">Notifications</span>

              <div className="flex items-center gap-3">
                {notifications.length > 0 && (
                  <button
                    onClick={markAllAsRead}
                    className="text-xs md:text-sm text-blue-600 hover:text-blue-700 font-medium transition-colors"
                  >
                    Mark all as read
                  </button>
                )}

                <button
                  onClick={() => setOpen(false)}
                  className="text-gray-400 hover:text-gray-600 transition-colors p-1"
                  aria-label="Close notifications"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="p-3 text-sm text-red-600 flex items-center gap-2 bg-red-50 border-b border-red-100 flex-shrink-0">
                <AlertCircle className="w-4 h-4 flex-shrink-0" /> 
                <span>{error}</span>
              </div>
            )}

            {/* Notifications List - Scrollable */}
            <div className="flex-1 overflow-y-auto overscroll-contain">
              {notifications.length === 0 ? (
                <div className="p-8 md:p-6 text-center text-gray-500 flex flex-col items-center gap-3">
                  <Bell className="w-12 h-12 text-gray-300" />
                  <p className="text-base">No new notifications</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {notifications.map(n => (
                    <div
                      key={n.id}
                      className="flex gap-3 p-4 hover:bg-gray-50 active:bg-gray-100 cursor-pointer transition-colors"
                      onClick={() => {
                        if (n.link) navigate(n.link);
                        markAsRead(n.id);
                        setOpen(false);
                      }}
                    >
                      {/* Icon */}
                      <div className="flex-shrink-0 mt-0.5">
                        {getIcon(n.type)}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="text-sm md:text-base text-gray-900 leading-snug">
                          {n.message}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          {formatTimestamp(n.created_at)}
                        </div>
                      </div>

                      {/* Mark as read button */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          markAsRead(n.id);
                        }}
                        className="flex-shrink-0 ml-2 text-gray-400 hover:text-red-500 active:text-red-600 transition-colors p-1"
                        title="Mark as read"
                        aria-label="Mark as read"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Safe area padding for mobile devices with notches */}
            <div className="md:hidden pb-safe h-4" />
          </div>
        </>
      )}
    </div>
  );
}

/* -----------------------------
   TIME FORMATTER
------------------------------ */
function formatTimestamp(ts) {
  const d = new Date(ts);
  const diff = Date.now() - d.getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "Just now";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.floor(m / 60)}h ago`;
  return d.toLocaleDateString();
}