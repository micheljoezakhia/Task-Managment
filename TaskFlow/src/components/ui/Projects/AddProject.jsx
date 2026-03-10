import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/shadcn_components/button";
import { Card, CardContent } from "@/components/ui/shadcn_components/card";
import { Input } from "@/components/ui/shadcn_components/input";
import ExcelDescriptionEditor from "../ExcelEditor";
import { Checkbox } from "@/components/ui/shadcn_components/checkbox";
import { Label } from "@/components/ui/shadcn_components/label";
import { Plus, X, MapPin, CheckCircle2 } from "lucide-react";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/shadcn_components/select";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/shadcn_components/command";

import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/shadcn_components/popover";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../alert-dialog";

import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { triggerNotificationRefresh } from "@/utils/notificationTrigger"; // 🆕 Import trigger

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function AddProject({ onProjectAdded }) {
  const navigate = useNavigate();
  const [showForm, setShowForm] = useState(false);
  const { authHeaders } = useAuth();
  const todayISO = () => new Date().toISOString().slice(0, 10);

  // 🆕 Alert Dialog State
  const [showTaskDialog, setShowTaskDialog] = useState(false);
  const [newlyCreatedProjectId, setNewlyCreatedProjectId] = useState(null);
  const [newlyCreatedProjectName, setNewlyCreatedProjectName] = useState("");

  // Form state
  const [name, setName] = useState("");
  const [similarProjects, setSimilarProjects] = useState([]);   // [{id,name,similarity}]
  const [nameCheckTimer, setNameCheckTimer]   = useState(null);
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [startDate, setStartDate] = useState(todayISO()); // ✅ today by default
  const [endDate, setEndDate] = useState("");
  const [status, setStatus] = useState("Pending");
  // NEW: Google Maps URL and extracted coordinates
  const [mapsUrl, setMapsUrl] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [coordinatesExtracted, setCoordinatesExtracted] = useState(false);

  // Teams
  const [teams, setTeams] = useState([]);
  const [selectedTeams, setSelectedTeams] = useState({}); // teamId => true/false
  const [loadingTeams, setLoadingTeams] = useState(false);
  const [teamsError, setTeamsError] = useState(null);

  // Customers
  const [customers, setCustomers] = useState([]);
  const [customerId, setCustomerId] = useState("");
  const [customerOpen, setCustomerOpen] = useState(false);

  const selectedCustomer = customers.find((c) => String(c.id) === String(customerId));
  const customerLabel = selectedCustomer?.name || "";
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const handleNameChange = (e) => {
    const value = e.target.value;
    setName(value);
    setSimilarProjects([]); // clear stale results immediately

    if (nameCheckTimer) clearTimeout(nameCheckTimer);

    if (value.trim().length < 2) return; // don't bother for very short input

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `${BASE_URL}/check_project_name.php?name=${encodeURIComponent(value.trim())}`
        );
        const data = await res.json();
        if (data.status === "success" && Array.isArray(data.similar)) {
          setSimilarProjects(data.similar);
        }
      } catch {
      }
    }, 400);

    setNameCheckTimer(timer);
  };

  // Fetch teams
  useEffect(() => {
    setLoadingTeams(true);
    fetch(`${BASE_URL}/get_teams.php`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setTeams(data);
          setTeamsError(null);
        } else {
          setTeams([]);
          setTeamsError(data.error || "Unexpected response format");
        }
        setLoadingTeams(false);
      })
      .catch(() => {
        setTeamsError("Failed to load teams");
        toast.error("Failed to load teams");
        setLoadingTeams(false);
      });
  }, []);

  // Fetch customers
  useEffect(() => {
    fetch(`${BASE_URL}/get_customers.php`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setCustomers(data);
      })
      .catch(() => {
        toast.error("Failed to load customers");
      });
  }, []);

  const toggleTeam = (teamId) => {
    setSelectedTeams((prev) => ({
      ...prev,
      [teamId]: !prev[teamId],
    }));
  };

const extractCoordinatesFromUrl = async (url) => {
  if (!url || url.trim() === "") {
    setLatitude("");
    setLongitude("");
    setCoordinatesExtracted(false);
    return;
  }

  try {
    let urlToProcess = url;

    // Check if it's a shortened URL (goo.gl or maps.app.goo.gl)
    if (url.includes('goo.gl') || url.includes('maps.app.goo.gl')) {
      toast.info("Expanding shortened URL...");
      
      try {
        // Call backend to expand the URL
        const response = await fetch(`${BASE_URL}/expand_google_maps_url.php`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ url: url })
        });
        
        const data = await response.json();
        
        if (data.success && data.expandedUrl) {
          urlToProcess = data.expandedUrl;
          console.log("✅ Expanded URL:", urlToProcess);
          toast.success("URL expanded successfully!");
        } else {
          throw new Error(data.error || "Failed to expand URL");
        }
      } catch (error) {
        console.error("Failed to expand shortened URL:", error);
        toast.error("Could not expand shortened URL. Try opening the link first, then copy the full URL from your browser.");
        setLatitude("");
        setLongitude("");
        setCoordinatesExtracted(false);
        return;
      }
    }

    let lat = null;
    let lng = null;

    // Strategy: Try !3d/!4d first (most accurate for pinned locations)
    // Then fall back to @ pattern if !3d/!4d not found
    
    // Check for !3d (latitude) and !4d (longitude) parameters
    const latMatch = urlToProcess.match(/!3d(-?\d+\.?\d*)/);
    const lngMatch = urlToProcess.match(/!4d(-?\d+\.?\d*)/);
    
    console.log("Processing URL:", urlToProcess);
    console.log("latMatch:", latMatch);
    console.log("lngMatch:", lngMatch);
    
    if (latMatch && lngMatch && latMatch[1] && lngMatch[1]) {
      // Found !3d and !4d - use these (most accurate)
      lat = parseFloat(latMatch[1]);
      lng = parseFloat(lngMatch[1]);
      console.log("✅ Extracted from !3d/!4d:", lat, lng);
    } else {
      console.log("⚠️ !3d/!4d not found, trying @ pattern");
      // Fallback to @ pattern - must be followed by digits and comma
      const atMatch = urlToProcess.match(/@(-?\d+\.?\d*),(-?\d+\.?\d*)(?:,|\/)/) ;
      if (atMatch && atMatch[1] && atMatch[2]) {
        lat = parseFloat(atMatch[1]);
        lng = parseFloat(atMatch[2]);
        console.log("✅ Extracted from @ pattern:", lat, lng);
      } else {
        // Last resort: ?q= pattern
        const qMatch = urlToProcess.match(/[?&]q=(-?\d+\.?\d*),(-?\d+\.?\d*)/);
        if (qMatch && qMatch[1] && qMatch[2]) {
          lat = parseFloat(qMatch[1]);
          lng = parseFloat(qMatch[2]);
          console.log("✅ Extracted from ?q= pattern:", lat, lng);
        }
      }
    }

    // Validate coordinates are in valid range
    if (lat !== null && lng !== null && 
        !isNaN(lat) && !isNaN(lng) &&
        lat >= -90 && lat <= 90 && 
        lng >= -180 && lng <= 180) {
      setLatitude(lat.toString());
      setLongitude(lng.toString());
      setCoordinatesExtracted(true);
      toast.success(`Coordinates extracted: ${lat}, ${lng}`);
      return;
    }
    
    // If we get here, extraction failed
    console.log("❌ Extraction failed - no valid coordinates found");
    setLatitude("");
    setLongitude("");
    setCoordinatesExtracted(false);
    toast.error("Could not extract coordinates from URL. Please check the link.");
  } catch (error) {
    console.error("Extraction error:", error);
    setLatitude("");
    setLongitude("");
    setCoordinatesExtracted(false);
    toast.error("Invalid Google Maps URL format");
  }
};

// Handle Maps URL change - MAKE SURE THIS IS ASYNC NOW
const handleMapsUrlChange = async (e) => {
  const url = e.target.value;
  setMapsUrl(url);
  await extractCoordinatesFromUrl(url);
};

  // 🆕 Handler to navigate to task creation
  const handleCreateTask = () => {
    setShowTaskDialog(false);
    navigate("/daily-log", {
      state: {
        projectId: newlyCreatedProjectId,
        autoExpand: true,
      },
    });
  };

  // 🆕 Handler to stay on projects page
  const handleStayHere = () => {
    setShowTaskDialog(false);
    if (onProjectAdded) onProjectAdded();
  };

  async function handleSubmit(e) {
    e.preventDefault();

    if (!name.trim()) {
      toast.error("Project name cannot be empty.");
      return;
    }

    const assignedTeams = Object.entries(selectedTeams)
      .filter(([, selected]) => selected)
      .map(([teamId]) => parseInt(teamId));

    if (assignedTeams.length === 0) {
      toast.error("Please assign at least one team to the project.");
      return;
    }

    const projectData = {
      name,
      description,
      location,
      start_date: startDate,
      end_date: endDate,
      isActive,
      status,
      latitude: latitude || null,
      longitude: longitude || null,
      teams: assignedTeams,
      customer_id: customerId || null,
    };

    try {
      setIsSubmitting(true);

      const response = await fetch(`${BASE_URL}/add_projects.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify(projectData),
      });

      const result = await response.json();

      if (result.status === "success") {
        toast.success("Project added successfully!");

        // 🔔 Trigger immediate notification refresh
        triggerNotificationRefresh();

        // 🆕 Store project info and show dialog
        setNewlyCreatedProjectId(result.project_id);
        setNewlyCreatedProjectName(name);
        setShowTaskDialog(true);

        // Reset form
        setName("");
        setDescription("");
        setLocation("");
        setStartDate(todayISO()); 
        setEndDate("");
        setIsActive(true);
        setStatus("Pending");
        setSelectedTeams({});
        setCustomerId("");
        setMapsUrl("");
        setLatitude("");
        setLongitude("");
        setCoordinatesExtracted(false);
        setShowForm(false);

        // 🆕 Don't call onProjectAdded here - it's now handled in dialog buttons
      } else {
        toast.error(result.message || "Failed to add project");
      }
    } catch (error) {
      toast.error("Network error while adding project");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <div className="mb-8">
        {/* Header Section */}
        <div className="flex items-center gap-3 mb-6">
          <h2 className="text-xl font-semibold text-gray-900">Add Project</h2>
          <Button
            className="bg-stone-300 hover:bg-stone-400 transition-colors"
            variant="outline"
            size="sm"
            onClick={() => setShowForm(!showForm)}
            aria-label={showForm ? "Hide add project form" : "Show add project form"}
          >
            {showForm ? <X size={18} /> : <Plus size={18} />}
          </Button>
        </div>

        {/* Form Section */}
        {showForm && (
          <Card className="shadow-sm border border-gray-200">
            <CardContent className="p-4">
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Basic Information Section */}
                <div className="space-y-6">
                  <h3 className="text-lg font-medium text-gray-900 border-b border-gray-200 pb-2">
                    Basic Information
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* Project Name */}
                    <div className="md:col-span-2">
                      <Label htmlFor="name" className="text-sm font-medium text-gray-700">
                        Project Name *
                      </Label>
                      <Input
                        id="name"
                        value={name}
                        onChange={handleNameChange}
                        placeholder="Enter project name"
                        required
                        className="mt-1.5"
                      />

                      {similarProjects.length > 0 && (
                        <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
                          <p className="text-xs font-medium text-amber-800 mb-1">
                            Similar project name{similarProjects.length > 1 ? "s" : ""} already exist:
                          </p>
                          <ul className="space-y-0.5">
                            {similarProjects.map((p) => (
                              <li key={p.id} className="flex items-center justify-between gap-2">
                                <span className="text-xs text-amber-700 truncate">{p.name}</span>
                                <span className={`shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                                  p.similarity >= 80 ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"
                                }`}>
                                  {p.similarity}% match
                                </span>
                              </li>
                            ))}
                          </ul>
                          <p className="text-[10px] text-amber-600 mt-1.5">
                            You can still proceed — this is just a heads-up.
                          </p>
                        </div>
                      )}
                    </div>
                    {/* Description */}
                    <div className="md:col-span-2">
                      <Label htmlFor="description" className="text-sm font-medium text-gray-700">
                        Description
                      </Label>
                      <div className="mt-0.5">
                        <ExcelDescriptionEditor value={description} onChange={setDescription} />
                      </div>
                    </div>

                    {/* Location */}
                    <div>
                      <Label htmlFor="location" className="text-sm font-medium text-gray-700">
                        Location
                      </Label>
                      <Input
                        id="location"
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="Enter project location"
                        className="mt-1.5"
                      />
                    </div>
                    
                    {/* Customer */}
                    <div>
                      <Label htmlFor="customer" className="text-sm font-medium text-gray-700">
                        Assign Customer
                      </Label>

                      <div className="mt-1.5 flex gap-2">
                        <Popover open={customerOpen} onOpenChange={setCustomerOpen}>
                          <PopoverTrigger asChild>
                            <Button
                              type="button"
                              variant="outline"
                              className="flex-1 justify-between"
                            >
                              {customerLabel || "Select a customer"}
                            </Button>
                          </PopoverTrigger>

                          <PopoverContent className="w-[320px] p-0" align="start">
                            <Command>
                              <CommandInput placeholder="Search customer..." />
                              <CommandList>
                                <CommandEmpty>
                                  {customers.length === 0 ? "Loading customers..." : "No customer found."}
                                </CommandEmpty>

                                <CommandGroup>
                                  {customers.map((c) => (
                                    <CommandItem
                                      key={c.id}
                                      value={c.name}
                                      onSelect={() => {
                                        setCustomerId(String(c.id));
                                        setCustomerOpen(false);
                                      }}
                                    >
                                      {c.name}
                                    </CommandItem>
                                  ))}
                                </CommandGroup>
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>

                        {!!customerId && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setCustomerId("")}
                            title="Clear customer"
                          >
                            <X size={16} />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Project Details Section */}
                <div className="space-y-6">
                  <h3 className="text-lg font-medium text-gray-900 border-b border-gray-200 pb-2">
                    Project Details
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* Status */}
                    <div>
                      <Label htmlFor="status" className="text-sm font-medium text-gray-700">
                        Project Status
                      </Label>
                      <Select value={status} onValueChange={setStatus}>
                        <SelectTrigger id="status" className="mt-1.5">
                          <SelectValue placeholder="Select project status" />
                        </SelectTrigger>
                        <SelectContent>
                          {[
                            { label: "Pending", value: "Pending" },
                            { label: "Negotiations", value: "Negotiations" },
                            { label: "Won", value: "Won" },
                            { label: "Completed", value: "Completed" },
                            { label: "Lost", value: "Lost" },
                          ].map(({ label, value }) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Active checkbox */}
                    <div className="flex items-center mt-8">
                      <Checkbox
                        id="isActive"
                        checked={isActive}
                        onCheckedChange={(checked) => setIsActive(checked)}
                      />
                      <Label htmlFor="isActive" className="ml-2 text-sm font-medium text-gray-700">
                        Active Project
                      </Label>
                    </div>

                    {/* Dates */}
                    <div>
                      <Label htmlFor="startDate" className="text-sm font-medium text-gray-700">
                        Start Date
                      </Label>
                      <Input
                        id="startDate"
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="mt-1.5"
                      />
                    </div>
                    
                    <div>
                      <Label htmlFor="endDate" className="text-sm font-medium text-gray-700">
                        End Date
                      </Label>
                      <Input
                        id="endDate"
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="mt-1.5"
                      />
                    </div>
                  </div>
                </div>

                {/* Team Assignment Section */}
                <div className="space-y-6">
                  <h3 className="text-lg font-medium text-gray-900 border-b border-gray-200 pb-2">
                    Team Assignment
                  </h3>

                  <div>
                    <Label className="text-xs font-medium text-gray-700">
                      Assign Teams *
                    </Label>
                    {loadingTeams && (
                      <p className="text-sm text-gray-600 mt-2">Loading teams...</p>
                    )}
                    {teamsError && (
                      <p className="text-sm text-red-600 mt-2">{teamsError}</p>
                    )}
                    {!loadingTeams && !teamsError && (
                      <div className="mt-3">
                        {/* Select All Box */}
                        <div className="mb-4 p-3 border border-blue-300 bg-blue-50 rounded-md">
                          <div className="flex items-center space-x-3">
                            <Checkbox
                              id="select-all-teams"
                              checked={
                                teams.length > 0 &&
                                teams.every((team) => selectedTeams[team.id])
                              }
                              indeterminate={
                                Object.values(selectedTeams).some(Boolean) &&
                                !teams.every((team) => selectedTeams[team.id])
                              }
                              onCheckedChange={(checked) => {
                                const newSelection = {};
                                if (checked) {
                                  teams.forEach((team) => {
                                    newSelection[team.id] = true;
                                  });
                                }
                                setSelectedTeams(newSelection);
                              }}
                            />
                            <Label
                              htmlFor="select-all-teams"
                              className="text-sm font-semibold text-blue-900 cursor-pointer"
                            >
                              Select All Teams
                            </Label>
                          </div>
                        </div>

                        {/* Team List */}
                        <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-md p-4 bg-gray-50">
                          <div className="space-y-3">
                            {teams.map((team) => (
                              <div key={team.id} className="flex items-center space-x-3">
                                <Checkbox
                                  id={`team-${team.id}`}
                                  checked={!!selectedTeams[team.id]}
                                  onCheckedChange={() => toggleTeam(team.id)}
                                />
                                <Label
                                  htmlFor={`team-${team.id}`}
                                  className="text-sm text-gray-700 cursor-pointer"
                                >
                                  {team.name}
                                </Label>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Location Coordinates Section - NEW DESIGN */}
                <div className="space-y-6">
                  <h3 className="text-lg font-medium text-gray-900 border-b border-gray-200 pb-2">
                    Location Coordinates
                  </h3>
                  
                  <div className="space-y-4">
                    {/* Google Maps URL Input */}
                    <div>
                      <Label htmlFor="mapsUrl" className="text-sm font-medium text-gray-700">
                        Google Maps Link
                      </Label>
                      <div className="mt-1.5 relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <MapPin className="h-5 w-5 text-gray-400" />
                        </div>
                        <Input
                          id="mapsUrl"
                          type="url"
                          value={mapsUrl}
                          onChange={handleMapsUrlChange}
                          placeholder="Paste Google Maps URL here (e.g., https://maps.google.com/...)"
                          className="pl-10"
                        />
                        {coordinatesExtracted && (
                          <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                            <CheckCircle2 className="h-5 w-5 text-green-500" />
                          </div>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs text-gray-500">
                        Open Google Maps, click on a location, and copy the URL to get coordinates automatically
                      </p>
                    </div>

                    {/* Extracted Coordinates Display */}
                    {coordinatesExtracted && latitude && longitude && (
                      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                        <div className="flex items-start gap-3">
                          <CheckCircle2 className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
                          <div className="flex-1">
                            <p className="text-sm font-medium text-green-900 mb-2">
                              Coordinates extracted successfully!
                            </p>
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <Label className="text-xs text-green-700">Latitude</Label>
                                <p className="text-sm font-mono text-green-900 mt-1">{latitude}</p>
                              </div>
                              <div>
                                <Label className="text-xs text-green-700">Longitude</Label>
                                <p className="text-sm font-mono text-green-900 mt-1">{longitude}</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Manual Override Option */}
                    <details className="group">
                      <summary className="cursor-pointer text-sm text-gray-600 hover:text-gray-900 flex items-center gap-2">
                        <span>Or enter coordinates manually</span>
                        <svg 
                          className="w-4 h-4 transition-transform group-open:rotate-180" 
                          fill="none" 
                          stroke="currentColor" 
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </summary>
                      
                      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <Label htmlFor="latitude" className="text-sm font-medium text-gray-700">
                            Latitude
                          </Label>
                          <Input
                            id="latitude"
                            type="number"
                            step="any"
                            value={latitude}
                            onChange={(e) => {
                              setLatitude(e.target.value);
                              if (e.target.value && longitude) {
                                setCoordinatesExtracted(true);
                              }
                            }}
                            placeholder="Enter latitude (e.g., 33.8547)"
                            className="mt-1.5"
                          />
                        </div>
                        
                        <div>
                          <Label htmlFor="longitude" className="text-sm font-medium text-gray-700">
                            Longitude
                          </Label>
                          <Input
                            id="longitude"
                            type="number"
                            step="any"
                            value={longitude}
                            onChange={(e) => {
                              setLongitude(e.target.value);
                              if (latitude && e.target.value) {
                                setCoordinatesExtracted(true);
                              }
                            }}
                            placeholder="Enter longitude (e.g., 35.9033)"
                            className="mt-1.5"
                          />
                        </div>
                      </div>
                    </details>
                  </div>
                </div>

                {/* Submit Button */}
                <div className="flex justify-end pt-6 border-t border-gray-200">
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-8 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? (
                      <span className="flex items-center gap-2">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        Adding...
                      </span>
                    ) : (
                      "Create Project"
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
      </div>

      {/* 🆕 Alert Dialog for Task Creation */}
      <AlertDialog open={showTaskDialog} onOpenChange={setShowTaskDialog}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100">
                <CheckCircle2 className="h-6 w-6 text-green-600" />
              </div>
              <AlertDialogTitle className="text-xl">Project Created!</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-base text-gray-600 pt-2">
              <span className="font-semibold text-gray-900">{newlyCreatedProjectName}</span> has been
              created successfully. Would you like to create a task for this project right away?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-2">
            <AlertDialogCancel
              onClick={handleStayHere}
              className="border-gray-300 hover:bg-gray-100"
            >
              Not Now
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCreateTask}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              Create Task
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}