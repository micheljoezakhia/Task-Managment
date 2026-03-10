import React, { useEffect, useState } from "react";
import { ClipboardList, Plus } from "lucide-react";
import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import { Textarea } from "@/components/ui/shadcn_components/textarea";
import { Label } from "@/components/ui/shadcn_components/label";
import { Card, CardContent } from "@/components/ui/shadcn_components/card";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/shadcn_components/select";
import PageHero from "@/components/ui/Home/PageHero";
import TeamTasksOverview from "./TeamTasksOverview";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function TaskTemplateAdmin() {
  const [teams, setTeams] = useState([]);
  const [taskTemplateName, setTaskTemplateName] = useState("");
  const [selectedTeamId, setSelectedTeamId] = useState("");
  const [editingTemplateId, setEditingTemplateId] = useState(null);
  const [subtaskTitle, setSubtaskTitle] = useState("");
  const [subtaskDescription, setSubtaskDescription] = useState("");
  const [selectedTaskTemplateId, setSelectedTaskTemplateId] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
const [taskTemplates, setTaskTemplates] = useState([]);

  const startEditFromOverview = (template) => {
    setEditingTemplateId(template.id);
    setTaskTemplateName(template.name);
    setSelectedTeamId(template.team_id);
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

useEffect(() => {
  fetch(`${BASE_URL}/get_teams.php`)
    .then((res) => res.json())
    .then(setTeams)
    .catch(() => {
      setMessage("Failed to load teams");
      setMessageType("error");
    });

  // ✅ ADD THIS
  fetch(`${BASE_URL}/get_task_templates.php`)
    .then((res) => res.json())
    .then((data) => {
      setTaskTemplates(data.templates || []);
    })
    .catch(() => {
      setMessage("Failed to load task templates");
      setMessageType("error");
    });
}, []);

  const saveTaskTemplate = async () => {
    if (!taskTemplateName || !selectedTeamId) {
      setMessage("Please provide a name and select a team");
      setMessageType("error");
      return;
    }

    const url = `${BASE_URL}/task_templates.php`;
    const method = editingTemplateId ? "PUT" : "POST";

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingTemplateId || undefined,
          name: taskTemplateName,
          team_id: selectedTeamId,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setMessage(
          editingTemplateId
            ? "Task template updated successfully"
            : "Task template created successfully"
        );
        setMessageType("success");
        setTaskTemplateName("");
        setSelectedTeamId("");
        setEditingTemplateId(null);
      } else {
        setMessage(data.error || "Error saving task template");
        setMessageType("error");
      }
    } catch {
      setMessage("Network error saving task template");
      setMessageType("error");
    }
  };

  const cancelEdit = () => {
    setEditingTemplateId(null);
    setTaskTemplateName("");
    setSelectedTeamId("");
    setMessage("");
  };

  const createSubtaskTemplate = async () => {
    if (!selectedTaskTemplateId || !subtaskTitle) {
      setMessage("Please select a task template and enter a title");
      setMessageType("error");
      return;
    }

    try {
      const res = await fetch(`${BASE_URL}/subtask_templates.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task_template_id: selectedTaskTemplateId,
          title: subtaskTitle,
          description: subtaskDescription,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setMessage("Subtask template created successfully");
        setMessageType("success");
        setSubtaskTitle("");
        setSubtaskDescription("");
        setSelectedTaskTemplateId("");
      } else {
        setMessage(data.error || "Error creating subtask template");
        setMessageType("error");
      }
    } catch {
      setMessage("Network error creating subtask template");
      setMessageType("error");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="space-y-6 lg:space-y-8">
          {/* Page Hero */}
          <PageHero
            title="Template Management"
            description="Create and manage task & subtask templates"
          />

          {/* Feedback Message */}
          {message && (
            <div
              className={`px-4 py-3 rounded-lg text-sm border ${
                messageType === "success"
                  ? "bg-green-50 text-green-800 border-green-200"
                  : "bg-red-50 text-red-800 border-red-200"
              }`}
            >
              {message}
            </div>
          )}

          {/* Forms */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Task Template */}
            <Card
              className={`shadow-sm ${
                editingTemplateId
                  ? "border-amber-300 bg-amber-50/50"
                  : "border-gray-200"
              }`}
            >
              <CardContent className="p-8">
                <form className="space-y-8">
                  {/* Section Header */}
                  <div className="space-y-6">
                    <h3 className="text-lg font-medium text-gray-900 border-b border-gray-200 pb-2">
                      {editingTemplateId
                        ? "Edit Task Template"
                        : "Create Task Template"}
                    </h3>
                    {editingTemplateId && (
                      <p className="text-sm text-amber-700 -mt-3">
                        You are editing an existing template
                      </p>
                    )}

                      <div className="grid grid-cols-1 gap-6">
                                              {/* Team */}
                        <div className="space-y-2">
                          <Label className="text-sm font-medium text-gray-700">
                            Team
                          </Label>
                          <Select
                            value={selectedTeamId || undefined}
                            onValueChange={setSelectedTeamId}
                            disabled={!!editingTemplateId}
                          >
                            <SelectTrigger className="mt-1.5">
                              <SelectValue placeholder="Select team" />
                            </SelectTrigger>
                              <SelectContent>
                                {teams.map((team) => (
                                  <SelectItem key={team.id} value={String(team.id)}>
                                    {team.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </div>
                      {/* Template Name */}
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-gray-700">
                          Template Name
                        </Label>
                        <Input
                          type="text"
                          value={taskTemplateName}
                          onChange={(e) => setTaskTemplateName(e.target.value)}
                          placeholder="Enter template name"
                          className="mt-1.5"
                        />
                      </div>



                  {/* Submit Button */}
                  <div className="flex gap-3 pt-6 border-t border-gray-200">
                    <Button
                      type="button"
                      onClick={saveTaskTemplate}
                      className="flex-1 bg-blue-600 hover:bg-blue-700"
                    >
                      {editingTemplateId ? "Save Changes" : "Create Template"}
                    </Button>
                    {editingTemplateId && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={cancelEdit}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </form>
              </CardContent>
            </Card>

            {/* Subtask Template */}
            <Card className="shadow-sm border-gray-200">
              <CardContent className="p-8">
                <form className="space-y-8">
                  {/* Section Header */}
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-lg font-medium text-gray-900 border-b border-gray-200 pb-2">
                        Create Subtask Template
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 gap-6">
                      {/* Task Template */}
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-gray-700">
                          Task Template
                        </Label>
                        <Select
                          value={selectedTaskTemplateId || undefined}
                          onValueChange={setSelectedTaskTemplateId}
                        >
                          <SelectTrigger className="mt-1.5">
                            <SelectValue placeholder="Select task template" />
                          </SelectTrigger>
                          <SelectContent>
                            {taskTemplates.map((task) => (
                              <SelectItem key={task.id} value={String(task.id)}>
                                {task.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Subtask Title */}
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-gray-700">
                          Subtask Title
                        </Label>
                        <Input
                          type="text"
                          value={subtaskTitle}
                          onChange={(e) => setSubtaskTitle(e.target.value)}
                          placeholder="Enter subtask title"
                          className="mt-1.5"
                        />
                      </div>

                      {/* Description */}
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-gray-700">
                          Description (optional)
                        </Label>
                        <Textarea
                          rows={3}
                          value={subtaskDescription}
                          onChange={(e) => setSubtaskDescription(e.target.value)}
                          placeholder="Add a description..."
                          className="mt-1.5 min-h-[80px] resize-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <div className="flex justify-end pt-6 border-t border-gray-200">
                    <Button
                      type="button"
                      onClick={createSubtaskTemplate}
                      className="px-8 py-2.5 bg-blue-600 hover:bg-blue-700 gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      Create Subtask Template
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Overview */}
          <TeamTasksOverview onEditTaskTemplate={startEditFromOverview} />
        </div>
      </div>
    </div>
  );
}