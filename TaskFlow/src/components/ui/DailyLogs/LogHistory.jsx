import React, { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../shadcn_components/dialog";
import { Loader2 } from "lucide-react";
import { Badge } from "../shadcn_components/badge";
import TaskFileManager from "../Projects/TaskFileManager";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

const LogsHistoryModal = ({ isOpen, onClose, taskId, subtaskId }) => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen || !taskId) return;

    const fetchLogs = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${BASE_URL}/get_daily_logs.php?task_id=${taskId}`);
        const data = await res.json();
        setLogs(data);
      } catch (error) {
        console.error("Error fetching logs:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchLogs();
  }, [isOpen, taskId]);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Logs History</DialogTitle>
        </DialogHeader>

        {/* Files at the top */}
        <div className="mb-4">
          <TaskFileManager taskId={taskId} />
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-32">
            <Loader2 className="animate-spin mr-2" />
            <span>Loading logs...</span>
          </div>
        ) : logs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No logs found.</p>
        ) : (
          <div className="divide-y border rounded-md">
            {logs.map((log) => (
              <div
                key={log.id}
                className="p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-medium">{log.username}</span>
                  {log.comment && (
                    <span className="text-xs text-muted-foreground">{log.comment}</span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {log.progress_percent !== null && (
                    <Badge variant="secondary" className="text-xs">
                      {log.progress_percent}%
                    </Badge>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default LogsHistoryModal;
