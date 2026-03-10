import { useState, useEffect } from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import { Card, CardContent } from "@/components/ui/shadcn_components/card";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/shadcn_components/select";
import { Label } from "@/components/ui/shadcn_components/label";
import { Switch } from "@/components/ui/shadcn_components/switch";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/useAuth";
import { Plus, X, ChevronDown, ChevronUp, Check, Copy, Trash2, Layers } from "lucide-react";
import { toast } from "sonner";
import { triggerNotificationRefresh } from "@/utils/notificationTrigger";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

// Custom Searchable Dropdown Component
function SearchableDropdown({ 
  items, 
  value, 
  onChange, 
  placeholder, 
  searchPlaceholder,
  renderItem,
  getItemValue,
  getItemLabel 
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (open && !event.target.closest('.searchable-dropdown')) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const filteredItems = items.filter(item =>
    getItemLabel(item).toLowerCase().includes(search.toLowerCase())
  );

  const selectedItem = items.find(item => getItemValue(item) === value);

  return (
    <div className="relative searchable-dropdown">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full h-8 px-2.5 text-sm border border-gray-300 rounded-md bg-white flex items-center justify-between hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
      >
        <span className={!selectedItem ? "text-gray-500" : "text-gray-900"}>
          {selectedItem ? getItemLabel(selectedItem) : placeholder}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-gray-500" />
      </button>

      {open && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg max-h-64 overflow-hidden">
          <div className="p-1.5 border-b sticky top-0 bg-white">
            <input
              type="text"
              placeholder={searchPlaceholder}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-7 px-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
          </div>
          <div className="max-h-48 overflow-y-auto">
            {filteredItems.length > 0 ? (
              filteredItems.map((item) => {
                const itemValue = getItemValue(item);
                const isSelected = itemValue === value;
                return (
                  <button
                    key={itemValue}
                    type="button"
                    onClick={() => {
                      onChange(itemValue);
                      setOpen(false);
                      setSearch("");
                    }}
                    className={`w-full px-2.5 py-1.5 text-sm text-left hover:bg-gray-100 flex items-center justify-between transition-colors ${
                      isSelected ? "bg-gray-50" : ""
                    }`}
                  >
                    <span className="text-gray-900">{renderItem ? renderItem(item) : getItemLabel(item)}</span>
                    {isSelected && <Check className="h-3.5 w-3.5 text-blue-600" />}
                  </button>
                );
              })
            ) : (
              <div className="p-2.5 text-sm text-gray-500 text-center">
                No results found
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function QuickTaskForm({ onTaskCreated, initialProjectId, autoExpand = false }) {
  const { t } = useTranslation();
  const { userId, teamIds, isAdmin } = useAuth();
  const [showForm, setShowForm] = useState(autoExpand);
  const [saving, setSaving] = useState(false);

  // Bulk mode toggle
  const [bulkMode, setBulkMode] = useState(false);

  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState(initialProjectId || null);

  // Teams for the selected project (used in both modes)
  const [teams, setTeams] = useState([]);
  const [teamId, setTeamId] = useState(null);

  const [taskTemplates, setTaskTemplates] = useState([]);
  const [templatesError, setTemplatesError] = useState("");

  const [users, setUsers] = useState([]);

  // Per-task data storage for bulk mode
  const [taskTeamData, setTaskTeamData] = useState({}); // taskId -> { templates: [], users: [] }

  // 🆕 Collapse state for bulk tasks
  const [collapsedTasks, setCollapsedTasks] = useState({}); // taskId -> boolean

  // Bulk tasks array - each task now has its own teamId
  const [bulkTasks, setBulkTasks] = useState([
    {
      id: Date.now(),
      teamId: null,
      templateId: "",
      description: "",
      startDate: new Date(),
      dueDate: new Date(),
      assignedToUserId: null,
    }
  ]);

  // Single task state (kept for backward compatibility)
  const [templateId, setTemplateId] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState(new Date());
  const [dueDate, setDueDate] = useState(new Date());
  const [assignedToUserId, setAssignedToUserId] = useState(null);

  // Auto-expand form if initialProjectId is provided
  useEffect(() => {
    if (initialProjectId && autoExpand) {
      setShowForm(true);
    }
  }, [initialProjectId, autoExpand]);

  // Reset when project changes
  useEffect(() => {
    setTeamId(null);
    setTemplateId("");
    setTaskTeamData({});
    setCollapsedTasks({});
    setBulkTasks([{
      id: Date.now(),
      teamId: null,
      templateId: "",
      description: "",
      startDate: new Date(),
      dueDate: new Date(),
      assignedToUserId: null,
    }]);
  }, [projectId]);

  // Fetch projects
  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await fetch(`${BASE_URL}/get_projects.php`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ teamIds, isAdmin }),
        });
        const data = await res.json();
        if (data.projects) {
          const activeProjects = data.projects.filter(p => p.isActive === 1 || p.isActive === "1" || p.isActive === true);
          setProjects(activeProjects);
          
          if (initialProjectId) {
            const matchingProject = activeProjects.find(p => p.id === initialProjectId);
            if (matchingProject) {
              setProjectId(initialProjectId);
            } else if (activeProjects.length > 0) {
              setProjectId(activeProjects[0].id);
            }
          } else if (!projectId && activeProjects.length > 0) {
            setProjectId(activeProjects[0].id);
          }
        }
      } catch (err) {
        console.error("Error fetching projects:", err);
      }
    };
    fetchProjects();
  }, [teamIds, isAdmin, initialProjectId]);

  // Fetch teams for the project (both single and bulk mode)
  useEffect(() => {
    const fetchTeams = async () => {
      if (!projectId || !userId) {
        setTeams([]);
        return;
      }
      try {
        const res = await fetch(
          `${BASE_URL}/get_teams_for_user.php?user_id=${userId}&project_id=${projectId}`
        );
        const data = await res.json();
        if (data.success && Array.isArray(data.teams)) {
          setTeams(data.teams);
          // Auto-select team for single mode
          if (!bulkMode && !teamId && data.teams.length > 0) {
            setTeamId(data.teams[0].id);
          }
          // Auto-select team for first bulk task if not set
          if (bulkMode && data.teams.length > 0) {
            setBulkTasks(prev => prev.map((task, index) => 
              index === 0 && !task.teamId 
                ? { ...task, teamId: data.teams[0].id }
                : task
            ));
          }
        } else {
          setTeams([]);
        }
      } catch (err) {
        console.error("Error fetching user-specific teams:", err);
        setTeams([]);
      }
    };
    fetchTeams();
  }, [projectId, userId, bulkMode]);

  // Fetch users for single mode (when team changes)
  useEffect(() => {
    if (bulkMode) return; // Skip in bulk mode
    
    if (!teamId) {
      setUsers([]);
      setAssignedToUserId(null);
      return;
    }

    fetch(`${BASE_URL}/get_users_per_team.php?team_id=${teamId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.user_teams)) {
          setUsers(data.user_teams);
          setAssignedToUserId(data.user_teams[0]?.user_id || null);
        } else {
          setUsers([]);
          setAssignedToUserId(null);
        }
      })
      .catch((err) => {
        console.error("Error fetching users for team:", err);
        setUsers([]);
        setAssignedToUserId(null);
      });
  }, [teamId, bulkMode]);

  // Fetch templates for single mode
  useEffect(() => {
    if (bulkMode) return; // Skip in bulk mode
    
    if (!teamId) return;
    setTemplatesError("");
    fetch(`${BASE_URL}/get_task_templates.php?team_id=${teamId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.error) {
          setTemplatesError(data.error);
          setTaskTemplates([]);
        } else {
          setTaskTemplates(data.templates || []);
          if (data.templates && data.templates.length > 0) {
            setTemplateId(String(data.templates[0].id));
          }
        }
      })
      .catch((err) => {
        setTemplatesError("Failed to fetch templates");
        console.error(err);
      });
  }, [teamId, bulkMode]);

  // Fetch templates and users for a specific task in bulk mode
  const fetchTaskTeamData = async (taskId, teamId) => {
    if (!teamId) return;

    try {
      // Fetch templates
      const templatesRes = await fetch(`${BASE_URL}/get_task_templates.php?team_id=${teamId}`);
      const templatesData = await templatesRes.json();
      
      // Fetch users
      const usersRes = await fetch(`${BASE_URL}/get_users_per_team.php?team_id=${teamId}`);
      const usersData = await usersRes.json();

      const templates = templatesData.templates || [];
      const users = usersData.success ? usersData.user_teams || [] : [];

      // Store in taskTeamData
      setTaskTeamData(prev => ({
        ...prev,
        [taskId]: { templates, users }
      }));

      // Auto-select template and user for this task
      setBulkTasks(prev => prev.map(task => {
        if (task.id === taskId) {
          return {
            ...task,
            templateId: templates.length > 0 ? String(templates[0].id) : "",
            assignedToUserId: users.length > 0 ? users[0].user_id : null
          };
        }
        return task;
      }));

    } catch (err) {
      console.error("Error fetching task team data:", err);
    }
  };

  // 🆕 Toggle collapse state for a task
  const toggleTaskCollapse = (taskId) => {
    setCollapsedTasks(prev => ({
      ...prev,
      [taskId]: !prev[taskId]
    }));
  };

// 🆕 Collapse all tasks except the last one (when adding a new task)
const collapseAllExceptLast = (tasksArray) => {
  const newCollapsed = {};
  tasksArray.forEach((task, index) => {
    if (index < tasksArray.length - 1) {
      newCollapsed[task.id] = true; // collapse everything except the last
    }
  });
  setCollapsedTasks(newCollapsed);
};


  // Bulk task handlers
const addBulkTask = () => {
  const lastTask = bulkTasks[bulkTasks.length - 1];
  const newTaskId = Date.now();

  const nextTasks = [
    ...bulkTasks,
    {
      id: newTaskId,
      teamId: lastTask?.teamId || null,
      templateId: "",
      description: "",
      startDate: new Date(),
      dueDate: new Date(),
      assignedToUserId: null,
    },
  ];

  setBulkTasks(nextTasks);

  // If last task had a team, fetch data for new task
  if (lastTask?.teamId) {
    fetchTaskTeamData(newTaskId, lastTask.teamId);
  }

  // ✅ This now collapses the previous one immediately and keeps the new one expanded
  collapseAllExceptLast(nextTasks);
};


  const removeBulkTask = (id) => {
    if (bulkTasks.length === 1) {
      toast.error("Must have at least one task");
      return;
    }
    setBulkTasks(bulkTasks.filter(task => task.id !== id));
    // Clean up task team data
    setTaskTeamData(prev => {
      const newData = { ...prev };
      delete newData[id];
      return newData;
    });
    // Clean up collapse state
    setCollapsedTasks(prev => {
      const newCollapsed = { ...prev };
      delete newCollapsed[id];
      return newCollapsed;
    });
  };

  const updateBulkTask = (id, field, value) => {
    setBulkTasks(bulkTasks.map(task =>
      task.id === id ? { ...task, [field]: value } : task
    ));

    // If team changed, fetch new templates and users
    if (field === 'teamId' && value) {
      fetchTaskTeamData(id, value);
    }
  };

  const duplicateBulkTask = (id) => {
    const taskToDuplicate = bulkTasks.find(task => task.id === id);
    if (taskToDuplicate) {
      const newTaskId = Date.now();
      setBulkTasks([...bulkTasks, {
        ...taskToDuplicate,
        id: newTaskId,
        description: "", // Clear description for new task
      }]);
      
      // Copy team data if exists
      if (taskTeamData[id]) {
        setTaskTeamData(prev => ({
          ...prev,
          [newTaskId]: taskTeamData[id]
        }));
      }
      
      toast.success("Task duplicated");
    }
  };

  // Save handler for single task
  const handleSaveSingle = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!projectId || !templateId) {
      toast.error("Please select project and template");
      return;
    }

    setSaving(true);

    const payload = {
      project_id: projectId,
      team_id: teamId,
      template_id: parseInt(templateId),
      description,
      start_date: startDate ? format(startDate, "yyyy-MM-dd") : null,
      due_date: dueDate ? format(dueDate, "yyyy-MM-dd") : null,
      assigned_to_user_id: assignedToUserId || userId,
      created_by_user_id: userId,
    };

    try {
      const res = await fetch(`${BASE_URL}/add_tasks.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-User-Id": userId,
          "X-User-Role": isAdmin ? "admin" : "user",
          "X-Teams-Led": teamIds.join(","),
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (data.success) {
        toast.success("Task added successfully!");
        triggerNotificationRefresh();

        // Reset form
        setShowForm(false);
        setTemplateId("");
        setDescription("");
        setStartDate(new Date());
        setDueDate(new Date());

        if (onTaskCreated) onTaskCreated();
      } else {
        toast.error("Error creating task: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      console.error(err);
      toast.error("Error creating task");
    } finally {
      setSaving(false);
    }
  };

  // Save handler for bulk tasks
  const handleSaveBulk = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!projectId) {
      toast.error("Please select a project");
      return;
    }

    // Validate all tasks have teams and templates
    const invalidTasks = bulkTasks.filter(task => !task.teamId || !task.templateId);
    if (invalidTasks.length > 0) {
      toast.error("All tasks must have a team and template selected");
      return;
    }

    setSaving(true);

    const payload = {
      project_id: projectId,
      created_by_user_id: userId,
      tasks: bulkTasks.map(task => ({
        team_id: parseInt(task.teamId),
        template_id: parseInt(task.templateId),
        description: task.description,
        start_date: task.startDate ? format(task.startDate, "yyyy-MM-dd") : null,
        due_date: task.dueDate ? format(task.dueDate, "yyyy-MM-dd") : null,
        assigned_to_user_id: task.assignedToUserId || userId,
      }))
    };

    try {
      const res = await fetch(`${BASE_URL}/bulk_add_tasks.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-User-Id": userId,
          "X-User-Role": isAdmin ? "admin" : "user",
          "X-Teams-Led": teamIds.join(","),
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (data.success) {
        toast.success(`${data.created_count} task${data.created_count > 1 ? 's' : ''} added successfully!`);
        triggerNotificationRefresh();

        // Reset bulk tasks
        setBulkTasks([{
          id: Date.now(),
          teamId: teams[0]?.id || null,
          templateId: "",
          description: "",
          startDate: new Date(),
          dueDate: new Date(),
          assignedToUserId: null,
        }]);
        setTaskTeamData({});
        setCollapsedTasks({});
        
        setShowForm(false);
        if (onTaskCreated) onTaskCreated();
      } else {
        toast.error("Error creating tasks: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      console.error(err);
      toast.error("Error creating tasks");
    } finally {
      setSaving(false);
    }
  };

  // 🆕 Helper to get display values for collapsed view
  const getTaskDisplayInfo = (task) => {
    const taskData = taskTeamData[task.id] || { templates: [], users: [] };
    const team = teams.find(t => t.id === task.teamId);
    const template = taskData.templates.find(t => t.id === parseInt(task.templateId));
    const user = taskData.users.find(u => u.user_id === task.assignedToUserId);
    
    return {
      teamName: team?.name || "No team",
      templateName: template?.name || "No template",
      userName: user?.username || "Unassigned",
      dueDate: task.dueDate ? format(task.dueDate, "MMM dd, yyyy") : "No due date"
    };
  };

  return (
    <div className="w-full">
      {/* Header Section - Compact */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold text-gray-900">Add New Task</h2>
          <Button
            className="bg-stone-300 hover:bg-stone-400 transition-colors h-7 w-7 p-0"
            variant="outline"
            size="sm"
            onClick={() => setShowForm(!showForm)}
            aria-label={showForm ? "Hide add task form" : "Show add task form"}
          >
            {showForm ? <X size={16} /> : <Plus size={16} />}
          </Button>
        </div>

        {/* Bulk mode toggle */}
        {showForm && (
          <div className="flex items-center gap-2">
            <Label className="text-xs font-medium text-gray-700">Bulk Mode</Label>
            <Switch checked={bulkMode} onCheckedChange={setBulkMode} />
            {bulkMode && <Layers className="h-4 w-4 text-blue-600" />}
          </div>
        )}
      </div>

      {/* Form Section - Very Compact */}
      {showForm && (
        <Card className="shadow-sm border border-gray-200">
          <CardContent className="p-4">
            <form onSubmit={bulkMode ? handleSaveBulk : handleSaveSingle} className="space-y-4">
              {/* Shared Information Section */}
              <div className="space-y-3">
                <h3 className="text-sm font-medium text-gray-900 border-b border-gray-200 pb-1.5">
                  {bulkMode ? "Project (Shared)" : "Task Information"}
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Project selector */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-gray-700">Project</Label>
                    <SearchableDropdown
                      items={projects}
                      value={projectId}
                      onChange={setProjectId}
                      placeholder="Choose project"
                      searchPlaceholder="Search projects..."
                      getItemValue={(p) => p.id}
                      getItemLabel={(p) => p.name}
                    />
                  </div>

                  {/* Team selector - Only for single mode */}
                  {!bulkMode && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-gray-700">Team</Label>
                      <Select
                        value={teamId ? String(teamId) : ""}
                        onValueChange={(val) => setTeamId(Number(val))}
                      >
                        <SelectTrigger className="h-8">
                          <SelectValue placeholder="Select team" />
                        </SelectTrigger>
                        <SelectContent>
                          {teams.map((t) => (
                            <SelectItem key={t.id} value={String(t.id)}>
                              {t.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              </div>

              {/* Single Task Mode */}
              {!bulkMode && (
                <div className="space-y-3">
                  <h3 className="text-sm font-medium text-gray-900 border-b border-gray-200 pb-1.5">
                    Task Details
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* Assign user */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-gray-700">Assigned to</Label>
                      <SearchableDropdown
                        items={users}
                        value={assignedToUserId}
                        onChange={setAssignedToUserId}
                        placeholder="Assign to user"
                        searchPlaceholder="Search users..."
                        getItemValue={(u) => u.user_id}
                        getItemLabel={(u) => u.username}
                        renderItem={(u) => (
                          <>
                            {u.username} {u.is_leader ? "(Leader)" : ""}
                          </>
                        )}
                      />
                    </div>

                    {/* Template selector */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-gray-700">Task Template</Label>
                      <Select value={templateId} onValueChange={setTemplateId}>
                        <SelectTrigger className="h-8">
                          <SelectValue placeholder="Select template" />
                        </SelectTrigger>
                        <SelectContent>
                          {templatesError ? (
                            <div className="p-2 text-red-500 text-xs">{templatesError}</div>
                          ) : taskTemplates.length === 0 ? (
                            <div className="p-2 text-gray-500 text-xs">No templates found</div>
                          ) : (
                            taskTemplates.map((template) => (
                              <SelectItem key={template.id} value={String(template.id)}>
                                {template.name}
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Start Date */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-gray-700">Start Date</Label>
                      <input
                        type="date"
                        value={startDate.toISOString().split("T")[0]}
                        onChange={(e) =>
                          setStartDate(e.target.value ? new Date(e.target.value) : new Date())
                        }
                        className="w-full h-8 px-2.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>

                    {/* Due Date */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-gray-700">Due Date</Label>
                      <input
                        type="date"
                        value={dueDate ? dueDate.toISOString().split("T")[0] : ""}
                        onChange={(e) =>
                          setDueDate(e.target.value ? new Date(e.target.value) : null)
                        }
                        className="w-full h-8 px-2.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>

                    {/* Description - Full width */}
                    <div className="md:col-span-2 space-y-1.5">
                      <Label className="text-xs font-medium text-gray-700">Description (optional)</Label>
                      <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="w-full min-h-[50px] px-2.5 py-2 text-sm border border-gray-300 rounded-md resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="Enter task description..."
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Bulk Tasks Mode - With Collapsible Cards */}
              {bulkMode && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-gray-200 pb-1.5">
                    <h3 className="text-sm font-medium text-gray-900">
                      Tasks ({bulkTasks.length})
                    </h3>
                    <Button
                      type="button"
                      size="sm"
                      onClick={addBulkTask}
                      className="bg-green-600 hover:bg-green-700 h-7 text-xs px-2"
                    >
                      <Plus size={14} className="mr-1" />
                      Add Task
                    </Button>
                  </div>

                  <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-1">
                    {bulkTasks.map((task, index) => {
                      const taskData = taskTeamData[task.id] || { templates: [], users: [] };
                      const isCollapsed = collapsedTasks[task.id];
                      const displayInfo = getTaskDisplayInfo(task);
                      
                      return (
                        <Card 
                          key={task.id} 
                          className={`border transition-all duration-200 ${
                            isCollapsed 
                              ? 'border-gray-200 hover:border-gray-300' 
                              : 'border-blue-200 hover:border-blue-300'
                          }`}
                        >
                          <CardContent className="p-3">
                            {/* Header - Always Visible */}
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2 flex-1">
                                <button
                                  type="button"
                                  onClick={() => toggleTaskCollapse(task.id)}
                                  className="flex items-center gap-1.5 hover:bg-gray-100 px-2 py-1 rounded transition-colors group"
                                >
                                  <span className="text-xs font-semibold text-gray-700">
                                    Task #{index + 1}
                                  </span>
                                  {isCollapsed ? (
                                    <ChevronDown className="h-3.5 w-3.5 text-gray-500 group-hover:text-gray-700" />
                                  ) : (
                                    <ChevronUp className="h-3.5 w-3.5 text-gray-500 group-hover:text-gray-700" />
                                  )}
                                </button>

                                {/* Collapsed Preview Info */}
                                {isCollapsed && (
                                  <div className="flex items-center gap-2 text-xs text-gray-600 flex-wrap">
                                    <span className="bg-blue-50 px-2 py-0.5 rounded">
                                      {displayInfo.teamName}
                                    </span>
                                    <span className="bg-purple-50 px-2 py-0.5 rounded">
                                      {displayInfo.templateName}
                                    </span>
                                    <span className="bg-green-50 px-2 py-0.5 rounded">
                                      {displayInfo.userName}
                                    </span>
                                    <span className="bg-orange-50 px-2 py-0.5 rounded">
                                      {displayInfo.dueDate}
                                    </span>
                                  </div>
                                )}
                              </div>

                              <div className="flex gap-1">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => duplicateBulkTask(task.id)}
                                  title="Duplicate this task"
                                  className="h-6 w-6 p-0"
                                >
                                  <Copy size={13} />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => removeBulkTask(task.id)}
                                  className="text-red-600 hover:text-red-700 hover:bg-red-50 h-6 w-6 p-0"
                                  title="Remove this task"
                                >
                                  <Trash2 size={13} />
                                </Button>
                              </div>
                            </div>

                            {/* Expandable Content */}
                            {!isCollapsed && (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                                {/* Team */}
                                <div className="space-y-1">
                                  <Label className="text-xs font-medium text-gray-600">Team *</Label>
                                  <Select
                                    value={task.teamId ? String(task.teamId) : ""}
                                    onValueChange={(val) => updateBulkTask(task.id, "teamId", Number(val))}
                                  >
                                    <SelectTrigger className="h-8">
                                      <SelectValue placeholder="Select team" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {teams.map((t) => (
                                        <SelectItem key={t.id} value={String(t.id)}>
                                          {t.name}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>

                                {/* Template */}
                                <div className="space-y-1">
                                  <Label className="text-xs font-medium text-gray-600">Template *</Label>
                                  <Select
                                    value={task.templateId}
                                    onValueChange={(val) => updateBulkTask(task.id, "templateId", val)}
                                    disabled={!task.teamId}
                                  >
                                    <SelectTrigger className="h-8">
                                      <SelectValue placeholder={task.teamId ? "Select template" : "Select team first"} />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {taskData.templates.length === 0 ? (
                                        <div className="p-1.5 text-gray-500 text-xs">
                                          {task.teamId ? "No templates found" : "Select a team first"}
                                        </div>
                                      ) : (
                                        taskData.templates.map((template) => (
                                          <SelectItem key={template.id} value={String(template.id)}>
                                            {template.name}
                                          </SelectItem>
                                        ))
                                      )}
                                    </SelectContent>
                                  </Select>
                                </div>

                                {/* Assigned User */}
                                <div className="space-y-1">
                                  <Label className="text-xs font-medium text-gray-600">Assigned to</Label>
                                  <SearchableDropdown
                                    items={taskData.users}
                                    value={task.assignedToUserId}
                                    onChange={(val) => updateBulkTask(task.id, "assignedToUserId", val)}
                                    placeholder={task.teamId ? "Assign to user" : "Select team first"}
                                    searchPlaceholder="Search users..."
                                    getItemValue={(u) => u.user_id}
                                    getItemLabel={(u) => u.username}
                                    renderItem={(u) => (
                                      <>
                                        {u.username} {u.is_leader ? "(Leader)" : ""}
                                      </>
                                    )}
                                  />
                                </div>

                                {/* Start Date */}
                                <div className="space-y-1">
                                  <Label className="text-xs font-medium text-gray-600">Start Date</Label>
                                  <input
                                    type="date"
                                    value={task.startDate.toISOString().split("T")[0]}
                                    onChange={(e) =>
                                      updateBulkTask(
                                        task.id,
                                        "startDate",
                                        e.target.value ? new Date(e.target.value) : new Date()
                                      )
                                    }
                                    className="w-full h-8 px-2.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                  />
                                </div>

                                {/* Due Date */}
                                <div className="md:col-span-2 space-y-1">
                                  <Label className="text-xs font-medium text-gray-600">Due Date</Label>
                                  <input
                                    type="date"
                                    value={task.dueDate ? task.dueDate.toISOString().split("T")[0] : ""}
                                    onChange={(e) =>
                                      updateBulkTask(
                                        task.id,
                                        "dueDate",
                                        e.target.value ? new Date(e.target.value) : null
                                      )
                                    }
                                    className="w-full h-8 px-2.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                  />
                                </div>

                                {/* Description */}
                                <div className="md:col-span-2 space-y-1">
                                  <Label className="text-xs font-medium text-gray-600">Description (optional)</Label>
                                  <textarea
                                    value={task.description}
                                    onChange={(e) => updateBulkTask(task.id, "description", e.target.value)}
                                    className="w-full min-h-[45px] px-2.5 py-1.5 text-sm border border-gray-300 rounded-md resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    placeholder="Enter task description..."
                                  />
                                </div>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Submit Button */}
              <div className="flex justify-end pt-3 border-t border-gray-200">
                <Button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {saving ? (
                    <span className="flex items-center gap-2">
                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      Creating...
                    </span>
                  ) : bulkMode ? (
                    `Create ${bulkTasks.length} Task${bulkTasks.length > 1 ? 's' : ''}`
                  ) : (
                    "Create Task"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}