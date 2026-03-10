import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Trash2, ClipboardList } from "lucide-react";
import { Button } from "../shadcn_components/button";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function TeamTasksOverview( {onEditTaskTemplate} ) {
  const [teams, setTeams] = useState([]);
  const [tasksByTeam, setTasksByTeam] = useState({});
  const [subtaskTemplates, setSubtaskTemplates] = useState({});
  const [expandedTaskId, setExpandedTaskId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  useEffect(() => {
    setLoading(true);

    const teamsFetch = fetch(`${BASE_URL}/get_teams.php`).then((res) => res.json());
    const tasksFetch = fetch(`${BASE_URL}/get_task_templates.php`).then((res) => res.json());

    Promise.all([teamsFetch, tasksFetch])
      .then(([teamsData, tasksData]) => {
        const allTeams = Array.isArray(teamsData) ? teamsData : [];
        setTeams(allTeams);

        // Map tasks to their teams
        const map = {};
        (tasksData.templates || []).forEach((task) => {
          if (!map[task.team_id]) map[task.team_id] = [];
          map[task.team_id].push(task);
        });
        setTasksByTeam(map);
      })
      .catch((err) => {
        console.error(err);
        setMessage("❌ Failed to load teams or tasks");
        setMessageType("error");
      })
      .finally(() => setLoading(false));
  }, []);

  const toggleExpand = async (taskId) => {
    if (expandedTaskId === taskId) {
      setExpandedTaskId(null);
      return;
    }

    try {
      const res = await fetch(`${BASE_URL}/subtask_templates.php?task_template_id=${taskId}`);
      const data = await res.json();
      if (res.ok) {
        setSubtaskTemplates((prev) => ({ ...prev, [taskId]: data }));
        setExpandedTaskId(taskId);
      } else {
        setMessage("❌ Failed to load subtasks");
        setMessageType("error");
      }
    } catch {
      setMessage("❌ Network error loading subtasks");
      setMessageType("error");
    }
  };

  const deleteTaskTemplate = async (taskId) => {
    if (!window.confirm("Are you sure you want to delete this task template?")) return;

    try {
      const res = await fetch(`${BASE_URL}/task_templates.php?id=${taskId}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        setMessage("✅ Task Template deleted");
        setMessageType("success");
        // remove from tasksByTeam
        setTasksByTeam((prev) => {
          const copy = { ...prev };
          Object.keys(copy).forEach((teamId) => {
            copy[teamId] = copy[teamId].filter((t) => t.id !== taskId);
          });
          return copy;
        });
      } else {
        setMessage("❌ " + (data.error || "Error deleting task template"));
        setMessageType("error");
      }
    } catch {
      setMessage("❌ Network error deleting task template");
      setMessageType("error");
    }
  };

  const renderSubtasks = (taskId) => {
    const subtasks = subtaskTemplates[taskId] || [];
    if (subtasks.length === 0) {
      return <p className="text-slate-400 text-sm italic mt-2">No subtasks yet</p>;
    }
    return (
      <div className="mt-2 space-y-1">
        {subtasks.map((sub) => (
          <div key={sub.id} className="flex items-center justify-between bg-slate-50 px-3 py-1 rounded-lg border border-slate-200">
            <span className="text-slate-800">{sub.title}</span>
            <Button size="sm" variant="destructive" onClick={() => toast.error("Implement subtask delete")}>
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-slate-900 flex items-center gap-2">
        <ClipboardList className="w-6 h-6 text-indigo-600" />
        Teams & Tasks Overview
      </h2>

      {message && (
        <div
          className={`px-4 py-3 rounded-lg ${
            messageType === "success"
              ? "bg-green-50 text-green-800 border border-green-200"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          {message}
        </div>
      )}

      {loading ? (
        <p className="text-slate-500">Loading teams and tasks...</p>
      ) : teams.length === 0 ? (
        <p className="text-red-500">No teams available.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {teams.map((team) => {
            const tasks = tasksByTeam[team.id] || [];
            return (
              <div
                key={team.id}
                className="bg-white rounded-2xl shadow-lg border border-slate-200 p-5 flex flex-col justify-between hover:shadow-xl transition-shadow duration-300"
              >
                <h3 className="text-xl font-semibold text-slate-800 mb-4">{team.name}</h3>
                {team.description && <p className="text-sm text-slate-500 mb-3">{team.description}</p>}

                {tasks.length === 0 ? (
                  <p className="text-slate-400 text-sm italic">No tasks assigned</p>
                ) : (
                  <div className="space-y-2">
                    {tasks.map((task) => (
                      <div key={task.id} className="bg-slate-50 p-2 rounded-lg border border-slate-200">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-slate-900">{task.name}</span>
                          <div className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => toggleExpand(task.id)}>
                              {expandedTaskId === task.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </Button>
                            <Button
    size="sm"
    variant="secondary"
    onClick={() => onEditTaskTemplate(task)}
  >
    Edit
  </Button>
                            <Button size="sm" variant="destructive" onClick={() => deleteTaskTemplate(task.id)}>
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                        {expandedTaskId === task.id && renderSubtasks(task.id)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
