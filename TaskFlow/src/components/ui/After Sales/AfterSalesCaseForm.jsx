import React, { useMemo, useCallback, useState } from "react";
import { Input } from "../shadcn_components/input";
import { Button } from "../shadcn_components/button";
import { Popover, PopoverTrigger, PopoverContent } from "../shadcn_components/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "../shadcn_components/command";
import { Label } from "../shadcn_components/label";
import { User, FileText } from "lucide-react";

const TEAM_OPTIONS = [
  { id: 16, name: "After Sales"          },
  { id: 10, name: "Electrical Workshop"  },
  { id: 9,  name: "Mechanical Workshop"  },
];

export default function AfterSalesCaseForm({
  value,
  onChange,
  users     = [],
  templates = [],
  onRemove,
  showRemove = false,
}) {
  const [templateOpen, setTemplateOpen] = useState(false);
  const [userOpen,     setUserOpen]     = useState(false);

  const todayISO = () => new Date().toISOString().slice(0, 10);

  /* ── Memoised data ── */
  const usersForTeam = useMemo(() => {
    if (!value.team_id) return [];
    return users.filter(
      (u) => Array.isArray(u.teams) &&
             u.teams.some((t) => Number(t.team_id) === Number(value.team_id))
    );
  }, [users, value.team_id]);

  const templatesForTeam = useMemo(() => {
    if (!value.team_id) return [];
    return templates.filter((t) => Number(t.team_id) === Number(value.team_id));
  }, [templates, value.team_id]);

  const selectedTemplate = useMemo(
    () => templatesForTeam.find((t) => String(t.id) === value.template_id),
    [templatesForTeam, value.template_id]
  );

  const selectedUser = useMemo(
    () => usersForTeam.find((u) => String(u.id) === value.assigned_to_user_id),
    [usersForTeam, value.assigned_to_user_id]
  );

  /* ── Callbacks ── */
  const update = useCallback(
    (key, val) => onChange({ ...value, [key]: val }),
    [onChange, value]
  );

  const handleTeamChange = useCallback(
    (team_id) => onChange({ ...value, team_id, template_id: "", assigned_to_user_id: "" }),
    [onChange, value]
  );

  /* ── Popover field helper ── */
  const renderPopoverField = (label, icon, items, selected, keyName, openState, setOpenState) => (
    <div className="space-y-1.5">
      <Label className="text-sm font-medium text-gray-700 flex items-center gap-2">
        {icon} {label}
      </Label>
      <Popover open={openState} onOpenChange={setOpenState}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            className="w-full justify-between"
            disabled={!value.team_id}
          >
            {selected
              ? selected.name || selected.username
              : value.team_id
              ? `Select ${label.toLowerCase()}`
              : "Select team first"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[300px] p-0">
          <Command>
            <CommandInput placeholder={`Search ${label.toLowerCase()}…`} />
            <CommandList>
              {items.length === 0 ? (
                <CommandEmpty>No results found.</CommandEmpty>
              ) : (
                <CommandGroup>
                  {items.map((i) => (
                    <CommandItem
                      key={i.id}
                      onSelect={() => {
                        update(keyName, String(i.id));
                        setOpenState(false);
                      }}
                    >
                      {i.name || i.username}
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );

  /* ── Render ── */
  return (
    <div className="p-3 border rounded space-y-3 bg-gray-50">
      <div className="flex justify-between items-center">
        <h3 className="font-semibold text-sm">Case</h3>
        {showRemove && (
          <button
            onClick={onRemove}
            className="text-red-600 text-sm hover:underline"
          >
            Remove
          </button>
        )}
      </div>

      {/*
        Responsive grid:
          • 1 column on mobile  (< 640 px)
          • 2 columns on tablet+ (≥ 640 px)
        Prevents fields from being cramped at narrow widths inside card or row forms.
      */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Team — full width */}
        <div className="col-span-full space-y-1.5">
          <Label className="text-sm font-medium text-gray-700">Team</Label>
          <select
            value={value.team_id}
            onChange={(e) => handleTeamChange(e.target.value)}
            className="border p-2 rounded w-full bg-white text-sm"
          >
            <option value="">Select team</option>
            {TEAM_OPTIONS.map((t) => (
              <option key={t.id} value={String(t.id)}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        {/* Case (template) */}
        {renderPopoverField(
          "Case",
          <FileText className="w-4 h-4 text-gray-500" />,
          templatesForTeam,
          selectedTemplate,
          "template_id",
          templateOpen,
          setTemplateOpen
        )}

        {/* Assign User */}
        {renderPopoverField(
          "Assign User",
          <User className="w-4 h-4 text-gray-500" />,
          usersForTeam,
          selectedUser,
          "assigned_to_user_id",
          userOpen,
          setUserOpen
        )}

        {/* Start Date */}
        <div className="space-y-1.5">
          <Label className="text-sm font-medium text-gray-700">Start Date</Label>
          <Input
            type="date"
            value={value.start_date || todayISO()}
            onChange={(e) => update("start_date", e.target.value)}
            className="text-sm"
          />
        </div>

        {/* End Date */}
        <div className="space-y-1.5">
          <Label className="text-sm font-medium text-gray-700">End Date</Label>
          <Input
            type="date"
            value={value.end_date || ""}
            onChange={(e) => update("end_date", e.target.value)}
            className="text-sm"
          />
        </div>

        {/* Status — full width */}
        <div className="col-span-full space-y-1.5">
          <Label className="text-sm font-medium text-gray-700">Status</Label>
          <select
            value={value.status}
            onChange={(e) => update("status", e.target.value)}
            className="border p-2 rounded w-full text-sm bg-white"
          >
            <option value="Not Started">Not Started</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>
        </div>
      </div>
    </div>
  );
}
