// src/components/ui/Offers/ConvertToProjectDialog.jsx
import * as React from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/shadcn_components/dialog";
import { Input } from "@/components/ui/shadcn_components/input";
import { Label } from "@/components/ui/shadcn_components/label";
import CustomerCombobox from "./CustomerCombobox";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

export default function ConvertToProjectDialog({
  open,
  onOpenChange,
  baseUrl,
  endpoint = "/convert_to_project.php",
  offer,                        // { id, title, notes, customer_id, customer_name? }
  customers = [],
  loadingCustomers = false,
  onConverted,                  // (project_id) => void
  // Teams
  teamsEndpoint = "/get_teams.php",
  enableTeamPicker = false,
}) {
  const [saving, setSaving] = React.useState(false);
  const { authHeaders } = useAuth();

  // Prefill from offer
  const [name, setName] = React.useState(offer?.title || "");
  const [description, setDescription] = React.useState(offer?.notes || "");
  const [customerId, setCustomerId] = React.useState(offer?.customer_id ? String(offer.customer_id) : "");
  const [location, setLocation] = React.useState("");
  const [status, setStatus] = React.useState("Pending");
  const [isActive, setIsActive] = React.useState(true);
  const [startDate, setStartDate] = React.useState(""); // yyyy-mm-dd
  const [endDate, setEndDate] = React.useState("");     // yyyy-mm-dd
  const [latitude, setLatitude] = React.useState("");
  const [longitude, setLongitude] = React.useState("");

  // Team picker state
  const [teams, setTeams] = React.useState([]);
  const [teamIds, setTeamIds] = React.useState([]); // array of string IDs
  const [teamsLoading, setTeamsLoading] = React.useState(false);
  const [teamsError, setTeamsError] = React.useState("");

  // Derived for "Select all"
  const allIds = React.useMemo(() => teams.map(t => String(t.id)), [teams]);
  const allSelected = teamIds.length > 0 && teamIds.length === allIds.length;
  const someSelected = teamIds.length > 0 && teamIds.length < allIds.length;
  const selectAllRef = React.useRef(null);

  React.useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected && !allSelected;
    }
  }, [someSelected, allSelected]);

  // Keep fields in sync when switching offers
  React.useEffect(() => {
    setName(offer?.title || "");
    setDescription(offer?.notes || "");
    setCustomerId(offer?.customer_id ? String(offer.customer_id) : "");
  }, [offer]);

  // Reset selected teams each time the dialog opens or offer changes
  React.useEffect(() => {
    if (open) setTeamIds([]); // start clean; change if you want to persist last choices
  }, [open, offer?.id]);

  // Load teams (only if picker enabled and dialog is open)
  React.useEffect(() => {
    if (!enableTeamPicker || !open) return;
    let alive = true;
    (async () => {
      setTeamsLoading(true);
      setTeamsError("");
      try {
        const res = await fetch(`${baseUrl}${teamsEndpoint}`);
        const json = await res.json();
        if (!alive) return;

        const raw = Array.isArray(json) ? json : (json?.teams || []);
        // Normalize to { id: "string", name: "string" }
        const normalized = raw
          .map((t) => {
            const id = t?.id ?? t?.team_id;
            if (id == null) return null;
            const name = t?.name ?? t?.team_name ?? `Team #${id}`;
            return { id: String(id), name: String(name) };
          })
          .filter(Boolean);

        setTeams(normalized);
      } catch (e) {
        console.warn("Failed to load teams", e);
        setTeamsError("Failed to load teams.");
        setTeams([]);
      } finally {
        if (alive) setTeamsLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [enableTeamPicker, open, baseUrl, teamsEndpoint]);

  function toggleTeam(id) {
    const key = String(id);
    setTeamIds(prev =>
      prev.includes(key) ? prev.filter(x => x !== key) : [...prev, key]
    );
  }

  function handleToggleAll() {
    if (allSelected) {
      setTeamIds([]); // clear all
    } else {
      setTeamIds(allIds); // select all
    }
  }

  async function handleSubmit(e) {
    e?.preventDefault?.();
    if (!offer?.id) {
      toast.error("Invalid offer");
      return;
    }

    if (!name.trim()) {
      toast.error("Project name is required");
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("offer_id", offer.id);
      fd.append("name", name.trim());
      if (description) fd.append("description", description.trim());
      if (customerId) fd.append("customer_id", customerId);
      if (location) fd.append("location", location.trim());
      fd.append("status", status || "Pending");
      fd.append("isActive", isActive ? "1" : "0");
      if (startDate) fd.append("start_date", startDate);
      if (endDate) fd.append("end_date", endDate);
      if (latitude) fd.append("Latitude", latitude);
      if (longitude) fd.append("Longitude", longitude);
      if (teamIds.length) {
        teamIds.forEach(id => fd.append("team_ids[]", id)); // PHP-friendly array
      }

      const r = await fetch(`${baseUrl}${endpoint}`, {
        method: "POST",
        headers: {
          ...authHeaders, // ✅ REQUIRED
        },
        body: fd,
      });
      const j = await r.json();
      if (j?.success) {
        toast.success("Offer converted to project");
        onConverted?.(j.project_id);
        onOpenChange?.(false);
      } else {
        toast.error(j?.message || "Conversion failed.");
      }
    } catch (err) {
      toast.error("Network error while converting.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange?.(v)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Convert Offer to Project</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Basic fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="proj-name">Project Name *</Label>
              <Input id="proj-name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>

            <div className="grid gap-2">
              <Label>Customer</Label>
              <CustomerCombobox
                customers={customers}
                value={customerId}
                onChange={setCustomerId}
                disabled={loadingCustomers}
                placeholder={loadingCustomers ? "Loading customers…" : "Select Customer (optional)"}
                fallbackLabel={offer?.customer_name || (offer?.customer_id ? `Customer #${offer.customer_id}` : "")}
              />
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="proj-desc">Description</Label>
            <Input id="proj-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          {/* Dates & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="proj-start">Start Date</Label>
              <Input id="proj-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="proj-end">End Date</Label>
              <Input id="proj-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="proj-status">Status</Label>
              <select
                id="proj-status"
                className="border rounded-md px-3 py-2"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option>Pending</option>
                <option>Negotiations</option>
                <option>Won</option>
                <option>Completed</option>
                <option>Lost</option>
              </select>
            </div>
          </div>

          {/* Location & coords */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="grid gap-2 sm:col-span-1">
              <Label htmlFor="proj-location">Location</Label>
              <Input id="proj-location" value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="proj-lat">Latitude</Label>
              <Input id="proj-lat" type="number" step="0.0000001" value={latitude} onChange={(e) => setLatitude(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="proj-lng">Longitude</Label>
              <Input id="proj-lng" type="number" step="0.0000001" value={longitude} onChange={(e) => setLongitude(e.target.value)} />
            </div>
          </div>

          {/* isActive */}
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            <span className="text-sm">Active project</span>
          </label>

          {/* Optional: Teams */}
          {enableTeamPicker && (
            <div className="grid gap-2">
              <Label>Assign Teams</Label>

              {/* Select all row */}
              <div className="flex items-center gap-2">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={allSelected}
                  onChange={handleToggleAll}
                />
                <span className="text-sm">Select all teams</span>
              </div>

              <div className="rounded-md border p-2 max-h-44 overflow-auto">
                {teamsLoading && <div className="text-sm text-zinc-600 px-1 py-1">Loading teams…</div>}
                {teamsError && <div className="text-sm text-red-600 px-1 py-1">{teamsError}</div>}

                {!teamsLoading && !teamsError && (
                  <>
                    {teams?.length ? (
                      teams.map((t) => (
                        <label key={t.id} className="flex items-center gap-2 py-1">
                          <input
                            type="checkbox"
                            checked={teamIds.includes(String(t.id))}
                            onChange={() => toggleTeam(t.id)}
                          />
                          <span className="text-sm">{t.name || `Team #${t.id}`}</span>
                        </label>
                      ))
                    ) : (
                      <div className="text-sm text-zinc-500">No teams found.</div>
                    )}
                  </>
                )}
              </div>


            </div>
          )}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange?.(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Converting…" : "Convert"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
