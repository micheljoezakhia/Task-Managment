// EditTeamsDialog.jsx
import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/shadcn_components/dialog";
import { Button } from "@/components/ui/shadcn_components/button";
import { Check, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { toast } from "sonner";
import { triggerNotificationRefresh } from "@/utils/notificationTrigger"; // 🆕 Import trigger

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function EditTeamsDialog({ project, open, onOpenChange, onTeamsUpdated }) {
  const { t } = useTranslation();
  const [teams, setTeams] = useState([]);
  const [selectedTeams, setSelectedTeams] = useState([]);
  const [originalSelectedTeams, setOriginalSelectedTeams] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && project) {
      fetchTeams();
    }
  }, [open, project]);

  const fetchTeams = async () => {
    setLoading(true);
    try {
      // Fetch all available teams
      const res = await axios.get(`${BASE_URL}/get_teams.php`);
      setTeams(res.data);

      // Determine already assigned teams
      let assignedIds = [];
      if (project.teams && project.teams.length > 0) {
        assignedIds = project.teams.map(t => Number(t.id)); // cast to number
      } else {
        const assignedRes = await axios.get(
          `${BASE_URL}/get_project_teams.php?project_id=${project.id}`
        );
        assignedIds = assignedRes.data.map(t => Number(t.id)); // cast to number
      }

      setSelectedTeams(assignedIds);
      setOriginalSelectedTeams(assignedIds); // save for cancel
    } catch {
      toast.error("Failed to load teams")    } finally {
      setLoading(false);
    }
  };

  const toggleTeam = (teamId) => {
    teamId = Number(teamId); // ensure numeric comparison
    setSelectedTeams((prev) =>
      prev.includes(teamId)
        ? prev.filter((id) => id !== teamId)
        : [...prev, teamId]
    );
  };

const handleSave = async () => {
  if (saving) return;
  setSaving(true);
  try {
    // Use PUT for updating existing project / teams
    const response = await axios.put(`${BASE_URL}/projects_admin.php`, {
      id: project.id,
      teams: selectedTeams, // array of team IDs
    }, {
      headers: {
        'Content-Type': 'application/json', // ensures PHP reads json_decode correctly
      },
    });

    toast.success("Project teams updated successfully");
    
    // 🔔 Trigger immediate notification refresh
    triggerNotificationRefresh();
    
    if (onTeamsUpdated) onTeamsUpdated();
    onOpenChange(false);
  } catch {
    toast.error("Failed to update project teams");
  } finally {
    setSaving(false);
  }
};


  const handleCancel = () => {
    // Reset selection to original assigned teams
    setSelectedTeams(originalSelectedTeams);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] bg-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-semibold text-gray-900">
            <Users className="w-5 h-5 text-gray-600" />
            Assign Teams
          </DialogTitle>
          <DialogDescription className="text-gray-600">
            Select Teams for {" "}
            <span className="font-medium text-gray-900">{project?.name}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="py-4">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-gray-500">Loading Teams</div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-gray-700">Available Teams</p>
                <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (selectedTeams.length === teams.length) {
                    setSelectedTeams([]); // Deselect all
                  } else {
                    setSelectedTeams(teams.map(t => Number(t.id))); // Select all
                  }
                }}
                disabled={loading || saving}
                className="text-xs h-7 px-2 text-gray-600 hover:text-gray-900"
              >
                {selectedTeams.length === teams.length ? "Deselect All" : "Select All"}
              </Button>
                <p className="text-xs text-gray-500">
                  {selectedTeams.length} Selected
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 max-h-[300px] overflow-y-auto pr-2">
                {teams.map((team) => {
                  const isSelected = selectedTeams.includes(Number(team.id)); // cast to number
                  return (
                    <button
                      key={team.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleTeam(team.id);
                      }}
                      className={`relative flex items-center justify-between px-4 py-3 rounded-lg border-2 transition-all duration-200
                        ${isSelected
                          ? "border-gray-800 bg-gray-50 shadow-sm"
                          : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
                        }`}
                    >
                      <span className={`text-sm font-medium ${isSelected ? "text-gray-900" : "text-gray-700"}`}>
                        {team.name}
                      </span>
                      {isSelected && (
                        <div className="flex items-center justify-center w-5 h-5 rounded-full bg-gray-800">
                          <Check className="w-3 h-3 text-white" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {teams.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  {t("no_teams_available")}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
          <Button
            variant="outline"
            onClick={handleCancel}
            disabled={saving}
            className="px-4 border-gray-300 text-gray-700 hover:bg-gray-50"
          >
            {t("cancel")}
          </Button>
<Button
  onClick={handleSave}
  disabled={saving || loading}
  className="px-4 bg-gray-900 text-white hover:bg-gray-800"
>
  {saving ? "Saving..." : "Save Changes"}
</Button>

        </div>
      </DialogContent>
    </Dialog>
  );
}