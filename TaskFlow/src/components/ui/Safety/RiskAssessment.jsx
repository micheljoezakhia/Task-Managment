import React, { useEffect, useState } from "react";
import { useForm, useFieldArray, useWatch } from "react-hook-form";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { toast } from "sonner";
import GeneralInfo from "./RiskAssessment/GeneralInfo";
import TaskDetails from "./RiskAssessment/TaskDetails";
import RiskEvaluation from "./RiskAssessment/RiskEvaluation";
import ControlMeasures from "./RiskAssessment/ControlMeasures";
import PPERequired from "./RiskAssessment/PpeRequired";
import EmergencyPreparedness from "./RiskAssessment/Emergency";
import { useAuth } from "@/hooks/useAuth";
import AssignUsersToRA from "./RiskAssessment/AssignUsersToRA";
import { useTranslation } from "react-i18next";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function RiskAssessment() {
  const { t } = useTranslation();
  const { userId, isAdmin, teamIds, authHeaders } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();

  const task = location.state || {};
  const task_id = location.state?.task_id || null;

  const [teamId, setTeamId] = useState(null);
  const [templates, setTemplates] = useState([]); // ✅ single declaration
  const [submittedId, setSubmittedId] = useState(null);
  const [showAssignment, setShowAssignment] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      task_id: task?.id || "",
      project_id: task?.project_id || "",
      location: "",
      date: "",
      supervisor: task?.assigned_to_user_id || "",
      type_of_work: task?.template_id || "",
      taskDetails: [{ stepNo: "Step 1", activity: "", hazards: "", existingControls: "" }],
      riskEvaluation: [{ hazard: "", severity: "", likelihood: "", riskLevel: "" }],
      controlMeasures: [{ hazard: "", additionalControls: "" }],
      ppeRequired: [],
      ppeOther: "",
      authorization: {
        preparedBy: "",
        preparedDate: "",
        approvedBy: "",
        approvedDate: "",
      },
    },
  });

  // Field arrays must be inside the component and after useForm
  const { fields: taskFields, append, remove, replace: replaceTaskDetails } = useFieldArray({
    control,
    name: "taskDetails",
  });
  const { fields: riskFields, replace: replaceRisk } = useFieldArray({
    control,
    name: "riskEvaluation",
  });
  const { fields: controlFields, replace: replaceControlMeasures } = useFieldArray({
    control,
    name: "controlMeasures",
  });

  // Derived watchers
  const selectedTypeOfWork = useWatch({ control, name: "type_of_work" });
  const taskDetails = useWatch({ control, name: "taskDetails" }) || [];

  // Local lists
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [activitiesList, setActivitiesList] = useState([]);
  const [hazardsList, setHazardsList] = useState([]);

  const projectId = watch("project_id");

  // Update location when project changes
  useEffect(() => {
    if (!projectId) {
      setValue("location", "");
      return;
    }
    const selectedProject = projects.find(p => Number(p.id) === Number(projectId));
    if (selectedProject) {
      setValue("location", selectedProject.location || "");
    }
  }, [projectId, projects, setValue]);

  // Keep teamId in sync with selected template
  useEffect(() => {
    if (!templates.length || !selectedTypeOfWork) return;
    const selectedTemplate = templates.find(t => t.id === Number(selectedTypeOfWork));
    setTeamId(selectedTemplate?.team_id ?? null);
  }, [templates, selectedTypeOfWork]);

  // Load projects, users, activities, templates
  useEffect(() => {
    if (!isAdmin && teamIds.length === 0) return;

    // Projects
    fetch(`${BASE_URL}/get_projects.php`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teamIds, isAdmin }),
    })
      .then(res => res.json())
      .then(data => setProjects(data.projects || []))
      .catch(console.error);

    // Users
    fetch(`${BASE_URL}/get_users.php`, {
      method: "GET",
      headers: { ...authHeaders },
    })
      .then(res => res.json())
      .then(data => setUsers(data.users || []))
      .catch(console.error);

    // Activities
    fetch(`${BASE_URL}/get_activity.php`, {
      method: "GET",
      headers: { ...authHeaders },
    })
      .then(res => res.json())
      .then(setActivitiesList)
      .catch(console.error);

    // Templates
    fetch(`${BASE_URL}/get_task_templates.php`, {
      method: "GET",
      headers: { ...authHeaders },
    })
      .then(res => res.json())
      .then(data => setTemplates(data.templates || []))
      .catch(console.error);
  }, [teamIds, isAdmin, authHeaders]);

  // Load hazards for selected activities
  const selectedActivityIds =
    (taskDetails.map(td => td.activity).filter(Boolean) || []).map(Number);

  useEffect(() => {
    if (selectedActivityIds.length === 0) {
      setHazardsList([]);
      return;
    }
    Promise.all(
      selectedActivityIds.map(id =>
        fetch(`${BASE_URL}/get_hazards.php?activity_id=${id}`, {
          method: "GET",
          headers: { ...authHeaders },
        })
          .then(res => res.json())
          .then(data => data.hazards || [])
          .catch(() => [])
      )
    )
      .then(all => {
        const merged = [];
        const seen = new Set();
        all.flat().forEach(h => {
          if (!seen.has(h.id)) {
            seen.add(h.id);
            merged.push(h);
          }
        });
        setHazardsList(merged);
      })
      .catch(console.error);
  }, [selectedActivityIds.join(","), authHeaders]);

  // Keep step numbers tidy
  useEffect(() => {
    if (taskFields.length === 0) return;
    replaceTaskDetails(taskFields.map((field, i) => ({ ...field, stepNo: `Step ${i + 1}` })));
  }, [taskFields.length, replaceTaskDetails]);

  // Sync risk eval / control measures with hazards
  useEffect(() => {
    if (!taskDetails || hazardsList.length === 0) return;

    replaceRisk(
      taskDetails.map(td => {
        const h = hazardsList.find(hz => hz.id === Number(td.hazards));
        return h
          ? {
              hazard: h.name,
              hazard_ar: h.name_ar,
              severity: h.severity,
              likelihood: h.likelihood,
              riskLevel: h.risk_level || h.riskLevel || "",
            }
          : { hazard: "", severity: "", likelihood: "", riskLevel: "" };
      })
    );

    replaceControlMeasures(
      taskDetails.map(td => {
        const h = hazardsList.find(hz => hz.id === Number(td.hazards));
        return h
          ? {
              hazard: h.name,
              hazard_ar: h.name_ar,
              additionalControls: h.additionalControlMeasures || "",
              additionalControls_ar: h.additionalControlMeasures_ar || "",
            }
          : { hazard: "", hazard_ar: "", additionalControls: "", additionalControls_ar: "" };
      })
    );
  }, [taskDetails, hazardsList, replaceRisk, replaceControlMeasures]);

  // Clear invalid hazard selections
  useEffect(() => {
    taskDetails.forEach((td, idx) => {
      if (td.hazards && !hazardsList.some(h => h.id === Number(td.hazards))) {
        setValue(`taskDetails.${idx}.hazards`, "");
      }
    });
  }, [hazardsList, taskDetails, setValue]);

  // Load draft when editing
  useEffect(() => {
    if (!id) return;

    fetch(`${BASE_URL}/get_single_risk_assessment.php?id=${encodeURIComponent(id)}`, {
      headers: { ...authHeaders },
    })
      .then(res => res.json())
      .then(data => {
        if (data.error) {
          toast.error(data.error);
          return;
        }

        const transformedTaskDetails =
          data.activities?.map((act, index) => {
            const hazardId = act.hazards?.[0]?.id || "";
            const existingControls = act.hazards?.[0]?.control_measures || "";
            return {
              stepNo: `Step ${index + 1}`,
              activity: String(act.activity_id),
              hazards: String(hazardId),
              existingControls,
            };
          }) || [{ stepNo: "Step 1", activity: "", hazards: "", existingControls: "" }];

        let ppeRequired = [];
        try {
          ppeRequired = JSON.parse(data.ppe_selected || "[]");
        } catch {
          ppeRequired = [];
        }

        reset({
          project_id: data.project_id || "",
          location: data.location || "",
          date: data.created_at ? data.created_at.split(" ")[0] : "",
          supervisor: data.responsible_user_id || "",
          type_of_work: data.type_of_work || "",
          task_id: data.task_id || "",
          taskDetails: transformedTaskDetails,
          riskEvaluation: transformedTaskDetails.map(td => {
            const act = data.activities.find(a => String(a.activity_id) === td.activity);
            const hz = act?.hazards?.find(h => String(h.id) === td.hazards);
            return hz
              ? {
                  hazard: hz.name,
                  hazard_ar: hz.name_ar,
                  severity: hz.severity,
                  likelihood: hz.likelihood,
                  riskLevel: hz.risk_level || "",
                }
              : { hazard: "", severity: "", likelihood: "", riskLevel: "" };
          }),
          controlMeasures: transformedTaskDetails.map(td => {
            const act = data.activities.find(a => String(a.activity_id) === td.activity);
            const hz = act?.hazards?.find(h => String(h.id) === td.hazards);
            return hz
              ? {
                  hazard: hz.name,
                  hazard_ar: hz.name_ar || "",
                  additionalControls: hz.additional_control_measures || "",
                  additionalControls_ar: hz.additional_control_measures_ar || "",
                }
              : { hazard: "", additionalControls: "", additionalControls_ar: "" };
          }),
          ppeRequired,
          ppeOther: data.ppe_other || "",
          authorization: {
            preparedBy: data.prepared_by || "",
            preparedDate: data.prepared_date || "",
            approvedBy: data.approved_by || "",
            approvedDate: data.approved_date || "",
          },
        });
      })
      .catch(err => {
        console.error("Failed to load draft:", err);
        toast.error("Failed to load draft data");
      });
  }, [id, authHeaders, reset]);

  const buildPayload = (data, status) => ({
    id: id || null,
    task_id: data.task_id || null,
    project_id: data.project_id,
    location: data.location,
    type_of_work: data.type_of_work,
    task_description: data.taskDetails.map(td => td.activity).join(", "),
    responsible_user_id: Number(data.supervisor),
    created_by: userId,
    signed: status === "submitted" ? 1 : 0,
    signature_data: null,
    attachment_path: null,
    ppeRequired: data.ppeRequired || [],
    ppeOther: data.ppeOther || "",
    selectedActivities: data.taskDetails
      .filter(td => td.activity && td.hazards)
      .map(td => ({
        activity_id: Number(td.activity),
        hazard_id: Number(td.hazards),
      })),
    status,
  });

  const sendData = async (payload, successMsg, redirectOnSuccess = true) => {
    try {
      const response = await fetch(`${BASE_URL}/add_risk_assessment.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();

      if (response.ok) {
        toast.success(successMsg);
        if (payload.status === "submitted") {
          setSubmittedId(result.id || id);
          setShowAssignment(true);
        } else {
          if (redirectOnSuccess) navigate("/risk-assessments");
        }
      } else {
        toast.error("Failed: " + (result.error || "Unknown error"));
      }
    } catch (err) {
      console.error("Unexpected error:", err);
      toast.error("Unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleValidationErrors = (errors) => {
    console.log("❌ Validation errors:", errors);
    
    // Check for specific field errors and show appropriate toast messages
    if (errors.project_id) {
      toast.error("Please select a project");
      return;
    }
    if (errors.location) {
      toast.error("Please enter a location");
      return;
    }
    if (errors.date) {
      toast.error("Please select a date");
      return;
    }
    if (errors.supervisor) {
      toast.error("Please select a supervisor");
      return;
    }
    if (errors.type_of_work) {
      toast.error("Please select a type of work");
      return;
    }
    if (errors.taskDetails) {
      toast.error("Please complete all task details");
      return;
    }
    
    // Generic message if we don't have a specific error
    toast.error("Please fill in all required fields");
  };

  const onSubmit = (data) => {
    setIsSubmitting(true);
    const payload = buildPayload(data, "submitted");
    sendData(payload, "Risk Assessment submitted successfully!");
  };

  const saveDraft = (data) => {
    const payload = buildPayload(data, "draft");
    sendData(payload, "Draft saved successfully!", false);
  };

  if (showAssignment && submittedId) {
    return (
      <div className="p-8 max-w-6xl mx-auto bg-white">
        <button
          onClick={() => {
            setShowAssignment(false);
            navigate("/risk-assessments");
          }}
          className="mb-4 px-4 py-2 bg-zinc-500 text-white rounded-lg hover:bg-gray-300 hover:text-black"
        >
          ← Back to list
        </button>
        <AssignUsersToRA
          raId={submittedId}
          teamId={teamId}
          onAssignmentComplete={() => {
            toast.success("Users assigned successfully!");
            navigate("/risk-assessments");
          }}
        />
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-gray-50 overflow-x-hidden">
      <div className="w-full max-w-full px-2 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8 mx-auto overflow-hidden">
        <button
          onClick={() => navigate(-1)}
          className="w-full sm:w-auto mb-3 sm:mb-4 px-3 sm:px-4 py-2 text-sm sm:text-base bg-zinc-500 text-white rounded-lg hover:bg-gray-300 hover:text-black"
        >
          ← {t("risk_back")}
        </button>

        <h1 className="text-xl sm:text-2xl md:text-4xl font-bold text-zinc-800 mb-4 sm:mb-6">
          {id ? t("risk_edit_title") : t("risk_new_title")}
        </h1>

        <input type="hidden" {...register("task_id")} />

        <form
          onSubmit={handleSubmit(onSubmit, handleValidationErrors)}
        >
          <div className="w-full">
            <GeneralInfo
              register={register}
              projects={projects}
              users={users}
              control={control}
              task={task}
              templates={templates}
            />
          </div>

          <div className="w-full">
            <TaskDetails
              register={register}
              control={control}
              watch={watch}
              fields={taskFields}
              append={append}
              remove={remove}
              hazardsList={hazardsList}
              activitiesList={activitiesList}
            />
          </div>

          <div className="w-full">
            <RiskEvaluation register={register} riskFields={riskFields} />
          </div>

          <div className="w-full">
            <ControlMeasures controlFields={controlFields} />
          </div>

          <div className="w-full">
            <PPERequired register={register} />
          </div>

          <div className="w-full">
            <EmergencyPreparedness />
          </div>

          <div className="flex flex-col sm:flex-row justify-end gap-2 sm:gap-4 w-full pt-2 sm:pt-4">
            <button
              type="button"
              onClick={handleSubmit(saveDraft)}
              className="w-full sm:w-auto px-4 sm:px-6 py-2 sm:py-3 bg-zinc-500 text-white rounded-lg hover:bg-zinc-300 hover:text-black"
            >
              {t("risk_save_draft")}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto px-4 sm:px-6 py-2 sm:py-3 bg-zinc-800 text-white rounded-lg hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Submitting...
                </>
              ) : (
                t("risk_submit")
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}