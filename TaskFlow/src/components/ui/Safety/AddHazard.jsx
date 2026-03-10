import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { AlertCircle, PlusCircle, Layers3 } from "lucide-react";
import { Button } from "../shadcn_components/button";
import { Input } from "../shadcn_components/input";
import { Textarea } from "../shadcn_components/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "../shadcn_components/card";
import { Label } from "../shadcn_components/label";
import { Select, SelectItem, SelectContent, SelectTrigger, SelectValue } from "../shadcn_components/select";
import { useTranslation } from "react-i18next";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;


export default function HazardAdminPanel() {
  const { t } = useTranslation();
  const [activities, setActivities] = useState([]);
  const [hazards, setHazards] = useState([]);

  const [selectedActivityId, setSelectedActivityId] = useState(null);
  const [selectedActivityName, setSelectedActivityName] = useState("");

  const [newActivityName, setNewActivityName] = useState("");

  const [name, setName] = useState("");
  const [severity, setSeverity] = useState(1);
  const [likelihood, setLikelihood] = useState(1);
  const [controlMeasures, setControlMeasures] = useState("");

  const [message, setMessage] = useState(null);

  useEffect(() => {
    fetchActivities();
  }, []);

  useEffect(() => {
    if (selectedActivityId) {
      fetchHazards(selectedActivityId);
    } else {
      setHazards([]);
    }
  }, [selectedActivityId]);

  async function fetchActivities() {
    try {
      const res = await fetch(`${BASE_URL}/get_activity.php`);
      const data = await res.json();
      setActivities(data);
    // eslint-disable-next-line no-unused-vars
    } catch (err) {
      setMessage("Failed to load activities.");
    }
  }

  async function fetchHazards(activityId) {
    try {
      const res = await fetch(`${BASE_URL}/get_hazards.php?activity_id=${activityId}`);
      const data = await res.json();
      setHazards(Array.isArray(data) ? data : data.hazards || []);
    } catch {
      setHazards([]);
    }
  }

  async function handleCreateActivity(e) {
    e.preventDefault();
    setMessage(null);
    if (!newActivityName.trim()) {
      setMessage("Activity name is required.");
      return;
    }

    try {
      const res = await fetch(`${BASE_URL}/add_activity.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newActivityName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create activity.");

      setMessage(`✅ Activity "${newActivityName}" created.`);
      await fetchActivities();
      setSelectedActivityId(data.id);
      setSelectedActivityName(newActivityName);
      setNewActivityName("");
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function handleAddHazard(e) {
    e.preventDefault();
    setMessage(null);
    if (!selectedActivityId) {
      setMessage("Select an activity first.");
      return;
    }
    if (!name.trim()) {
      setMessage("Hazard name is required.");
      return;
    }

    const payload = {
      activity_id: selectedActivityId,
      name: name.trim(),
      severity,
      likelihood,
      control_measures: controlMeasures.trim(),
    };

    try {
      const res = await fetch(`${BASE_URL}/add_hazard.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add hazard.");

      setMessage(`✅ Hazard "${name}" added.`);
      setName("");
      setSeverity(1);
      setLikelihood(1);
      setControlMeasures("");
      await fetchHazards(selectedActivityId);
    } catch (err) {
      setMessage(err.message);
    }
  }

 return (
  <motion.div
    initial={{ opacity: 0, y: -10 }}
    animate={{ opacity: 1, y: 0 }}
    className="grid gap-8 max-w-3xl mx-auto"
  >
    <Card className="border-muted shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Layers3 className="text-primary" />
          {t("hazard_select_existing_activity")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Select
          value={selectedActivityId?.toString() || ""}
          onValueChange={(id) => {
            setSelectedActivityId(id);
            const act = activities.find((a) => a.id.toString() === id);
            setSelectedActivityName(act?.name || "");
            setMessage(null);
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder={t("hazard_select_activity_placeholder")} />
          </SelectTrigger>
          <SelectContent>
            {activities.map((activity) => (
              <SelectItem key={activity.id} value={activity.id.toString()}>
                {activity.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <form onSubmit={handleAddHazard} className="grid gap-4">
          <Label className="text-md font-medium">
            {t("hazard_add_hazard")} {selectedActivityName && `to "${selectedActivityName}"`}
          </Label>
          <Input
            placeholder={t("hazard_name")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!selectedActivityId}
          />

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>{t("hazard_severity")}</Label>
              <Select
                value={severity.toString()}
                onValueChange={(v) => setSeverity(Number(v))}
                disabled={!selectedActivityId}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5].map((num) => (
                    <SelectItem key={num} value={num.toString()}>{num}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t("hazard_likelihood")}</Label>
              <Select
                value={likelihood.toString()}
                onValueChange={(v) => setLikelihood(Number(v))}
                disabled={!selectedActivityId}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5].map((num) => (
                    <SelectItem key={num} value={num.toString()}>{num}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label>{t("hazard_control_measures")}</Label>
            <Textarea
              placeholder={t("hazard_control_measures_placeholder")}
              value={controlMeasures}
              onChange={(e) => setControlMeasures(e.target.value)}
              disabled={!selectedActivityId}
            />
          </div>

          <Button type="submit" disabled={!selectedActivityId} className="w-full">
            <PlusCircle className="w-4 h-4 mr-2" />
            {t("hazard_add_button")}
          </Button>
        </form>
      </CardContent>
    </Card>

    <Card className="border-muted shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <PlusCircle className="text-green-600" />
          {t("hazard_create_new_activity")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleCreateActivity} className="grid gap-4">
          <Label>{t("hazard_activity_name")}</Label>
          <Input
            placeholder={t("hazard_activity_name_placeholder")}
            value={newActivityName}
            onChange={(e) => setNewActivityName(e.target.value)}
          />
          <Button type="submit" className="w-full">
            {t("hazard_create_activity_button")}
          </Button>
        </form>
      </CardContent>
    </Card>

    {message && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="text-center text-sm text-muted-foreground border rounded p-3 bg-zinc-50"
      >
        <AlertCircle className="inline w-4 h-4 mr-1 text-yellow-500" />
        {message}
      </motion.div>
    )}
  </motion.div>
);
}
