import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../shadcn_components/dialog";
import { Button } from "../shadcn_components/button";
import { Input } from "../shadcn_components/input";
import { Label } from "../shadcn_components/label";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "../shadcn_components/select";
import ExcelDescriptionEditor from "../ExcelEditor";
import { 
  Upload, 
  X, 
  FileText, 
  MapPin, 
  Calendar, 
  User, 
  FileType,
  RefreshCcw,
  Check,
  CheckCircle2
} from "lucide-react";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;
const STATUS_OPTIONS = ["Pending", "Negotiations", "Won", "Completed", "Lost"];

export default function EditProjectModal({ project, onClose, onSaved }) {
  const [form, setForm] = useState({
    ...project,
    id: project?.id,
    customer_name: project?.customer_name || "",
    general_plan_attachment: project?.general_plan_attachment || "",
    status: project?.status || "Pending",
    isActive: project?.isActive ?? 1,
    Latitude: project?.Latitude || "",
    Longitude: project?.Longitude || "",
  });
  const [customers, setCustomers] = useState([]);
  const [saving, setSaving] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const [file, setFile] = useState(null);
  
  // NEW: Google Maps URL and extraction state
  const [mapsUrl, setMapsUrl] = useState("");
  const [coordinatesExtracted, setCoordinatesExtracted] = useState(false);

  useEffect(() => {
    fetch(`${BASE_URL}/get_customers.php`)
      .then((res) => res.json())
      .then(setCustomers)
      .catch(() => toast.error("Failed to load customers"));
  }, []);

  const handleChange = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0] || null;
    setFile(selectedFile);
    setForm((prev) => ({
      ...prev,
      general_plan_attachment: selectedFile ? selectedFile.name : prev.general_plan_attachment || "",
    }));
  };

  const removeFile = () => {
    setFile(null);
    setForm((prev) => ({ ...prev, general_plan_attachment: "" }));
  };

const extractCoordinatesFromUrl = async (url) => {
  if (!url || url.trim() === "") {
    setForm((prev) => ({ ...prev, Latitude: "", Longitude: "" }));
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
        setForm((prev) => ({ ...prev, Latitude: "", Longitude: "" }));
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
      setForm((prev) => ({ 
        ...prev, 
        Latitude: lat.toString(), 
        Longitude: lng.toString() 
      }));
      setCoordinatesExtracted(true);
      toast.success(`Coordinates extracted: ${lat}, ${lng}`);
      return;
    }
    
    // If we get here, extraction failed
    console.log("❌ Extraction failed - no valid coordinates found");
    setForm((prev) => ({ ...prev, Latitude: "", Longitude: "" }));
    setCoordinatesExtracted(false);
    toast.error("Could not extract coordinates from URL. Please check the link.");
  } catch (error) {
    console.error("Extraction error:", error);
    setForm((prev) => ({ ...prev, Latitude: "", Longitude: "" }));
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

  const handleSave = async () => {
    if (saving) return;

    setSaving(true);
    try {
      const formData = new FormData();

      Object.keys(form).forEach((key) => {
        if (key !== "general_plan_attachment") {
          formData.append(key, form[key] ?? "");
        }
      });

      if (!form.id && project?.id) formData.append("id", project.id);
      if (file) formData.append("general_plan_attachment", file);

      const res = await fetch(`${BASE_URL}/edit_project.php`, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (data?.success) {
        toast.success("Project updated successfully");
        onSaved?.();
        onClose();
      } else {
        toast.error(data?.message || "Failed to update project");
      }
    } catch {
      toast.error("Network error while saving project");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl w-full p-0 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <DialogHeader className="border-b px-6 py-4 flex-shrink-0">
          <DialogTitle className="text-xl font-semibold">Edit Project</DialogTitle>
          <p className="text-sm text-muted-foreground mt-1">
            Update project details and information
          </p>
        </DialogHeader>

        {/* Scrollable Content */}
        <div className="overflow-y-auto flex-1 px-6 py-6">
          <div className="space-y-6 max-w-2xl">
            {/* Project Name */}
            <div className="space-y-2">
              <Label className="text-sm font-medium flex items-center gap-2">
                <FileType className="w-4 h-4 text-muted-foreground" />
                Project Name
              </Label>
              <Input 
                value={form.name || ""} 
                onChange={(e) => handleChange("name", e.target.value)}
                placeholder="Enter project name"
                className="text-base"
              />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">
                Description
                <span className="text-xs text-muted-foreground ml-2">(Supports Excel tables)</span>
              </Label>
              <div className="border rounded-lg overflow-hidden h-64">
                <ExcelDescriptionEditor
                  value={form.description || ""}
                  onChange={(val) => handleChange("description", val)}
                />
              </div>
            </div>

            {/* Location */}
            <div className="space-y-2">
              <Label className="text-sm font-medium flex items-center gap-2">
                <MapPin className="w-4 h-4 text-muted-foreground" />
                Location
              </Label>
              <Input 
                value={form.location || ""} 
                onChange={(e) => handleChange("location", e.target.value)}
                placeholder="Enter project location"
              />
            </div>

            {/* Location Coordinates Section - NEW DESIGN */}
            <div className="space-y-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
              <Label className="text-sm font-medium flex items-center gap-2">
                <MapPin className="w-4 h-4 text-muted-foreground" />
                Location Coordinates
              </Label>
              
              {/* Google Maps URL Input */}
              <div>
                <Label htmlFor="mapsUrl" className="text-xs text-muted-foreground mb-1.5 block">
                  Google Maps Link
                </Label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <MapPin className="h-4 w-4 text-gray-400" />
                  </div>
                  <Input
                    id="mapsUrl"
                    type="url"
                    value={mapsUrl}
                    onChange={handleMapsUrlChange}
                    placeholder="Paste Google Maps URL here..."
                    className="pl-9 text-sm"
                  />
                  {coordinatesExtracted && (
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                      <CheckCircle2 className="h-4 w-4 text-green-500" />
                    </div>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Paste a Google Maps URL to automatically extract coordinates
                </p>
              </div>

              {/* Extracted Coordinates Display */}
              {coordinatesExtracted && form.Latitude && form.Longitude && (
                <div className="bg-green-50 border border-green-200 rounded-md p-3">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="text-xs font-medium text-green-900 mb-1.5">
                        Coordinates extracted successfully!
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label className="text-xs text-green-700">Latitude</Label>
                          <p className="text-xs font-mono text-green-900 mt-0.5">{form.Latitude}</p>
                        </div>
                        <div>
                          <Label className="text-xs text-green-700">Longitude</Label>
                          <p className="text-xs font-mono text-green-900 mt-0.5">{form.Longitude}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Manual Coordinates Entry */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Latitude {!mapsUrl && <span className="text-red-500">*</span>}
                  </Label>
                  <Input
                    type="number"
                    step="0.0000001"
                    value={form.Latitude ?? ""}
                    onChange={(e) => {
                      handleChange("Latitude", e.target.value);
                      if (e.target.value && form.Longitude) {
                        setCoordinatesExtracted(true);
                      }
                    }}
                    placeholder="33.854721"
                    className="text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Longitude {!mapsUrl && <span className="text-red-500">*</span>}
                  </Label>
                  <Input
                    type="number"
                    step="0.0000001"
                    value={form.Longitude ?? ""}
                    onChange={(e) => {
                      handleChange("Longitude", e.target.value);
                      if (form.Latitude && e.target.value) {
                        setCoordinatesExtracted(true);
                      }
                    }}
                    placeholder="35.862285"
                    className="text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Start Date */}
            <div className="space-y-2">
              <Label className="text-sm font-medium flex items-center gap-2">
                <Calendar className="w-4 h-4 text-muted-foreground" />
                Start Date
              </Label>
              <Input 
                type="date" 
                value={form.start_date || ""} 
                onChange={(e) => handleChange("start_date", e.target.value)}
              />
            </div>

            {/* End Date */}
            <div className="space-y-2">
              <Label className="text-sm font-medium flex items-center gap-2">
                <Calendar className="w-4 h-4 text-muted-foreground" />
                End Date
              </Label>
              <Input 
                type="date" 
                value={form.end_date || ""} 
                onChange={(e) => handleChange("end_date", e.target.value)}
              />
            </div>

            {/* Project Active Status */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Project Visibility</Label>
              <Select
                value={String(form.isActive)}
                onValueChange={(val) => handleChange("isActive", Number(val))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select state" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Active</SelectItem>
                  <SelectItem value="0">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Project Status */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Project Status</Label>
              <Select value={form.status} onValueChange={(val) => handleChange("status", val)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select Status" />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt} value={opt}>
                      {opt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Customer Selector */}
            <div className="space-y-2">
              <Label className="text-sm font-medium flex items-center gap-2">
                <User className="w-4 h-4 text-muted-foreground" />
                Customer
              </Label>
              <Select value={form.customer_name} onValueChange={(val) => handleChange("customer_name", val)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select Customer" />
                </SelectTrigger>
                <SelectContent>
                  <div className="p-2 border-b">
                    <Input
                      type="text"
                      placeholder="Search customers..."
                      className="h-8"
                      onChange={(e) => setCustomerSearch(e.target.value.toLowerCase())}
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                  <div className="max-h-[200px] overflow-y-auto">
                    {customers
                      .filter((c) => c.name.toLowerCase().includes(customerSearch))
                      .map((c) => (
                        <SelectItem key={c.id} value={c.name}>
                          {c.name}
                        </SelectItem>
                      ))}
                  </div>
                </SelectContent>
              </Select>
            </div>

            {/* General Plan Attachment Upload */}
            <div className="space-y-3">
              <Label className="text-sm font-medium flex items-center gap-2">
                <FileText className="w-4 h-4 text-muted-foreground" />
                General Plan Attachment
              </Label>

              {/* Current File Display */}
              {form.general_plan_attachment && !file && (
                <div className="flex items-center gap-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="flex items-center justify-center w-10 h-10 bg-blue-100 rounded-lg flex-shrink-0">
                    <FileText className="w-5 h-5 text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-muted-foreground mb-0.5">Current file</p>
                    <a
                      href={`${BASE_URL}/${form.general_plan_attachment}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-blue-600 hover:underline font-medium truncate block"
                    >
                      {form.general_plan_attachment.split('/').pop()}
                    </a>
                  </div>
                </div>
              )}

              {/* File Upload Area */}
              <div className="relative">
                <input 
                  type="file" 
                  onChange={handleFileChange} 
                  className="hidden" 
                  id="file-input"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.dwg"
                />
                <label
                  htmlFor="file-input"
                  className="flex flex-col items-center justify-center gap-2 p-8 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary hover:bg-accent/50 transition-colors"
                >
                  <div className="flex items-center justify-center w-12 h-12 bg-primary/10 rounded-full">
                    <Upload className="w-6 h-6 text-primary" />
                  </div>
                  <div className="text-center">
                    <span className="text-sm font-medium">Click to upload</span>
                    <p className="text-xs text-muted-foreground mt-1">
                      PDF, DOC, XLS, DWG files supported
                    </p>
                  </div>
                </label>
              </div>

              {/* Selected File Preview */}
              {file && (
                <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                  <div className="flex items-center justify-center w-10 h-10 bg-green-100 rounded-lg flex-shrink-0">
                    <Check className="w-5 h-5 text-green-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-muted-foreground mb-0.5">New file selected</p>
                    <span className="text-sm text-green-800 font-medium truncate block">{file.name}</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={removeFile}
                    className="h-8 w-8 hover:bg-green-200 flex-shrink-0"
                  >
                    <X className="w-4 h-4 text-green-700" />
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t px-6 py-4 flex justify-end gap-3 flex-shrink-0 bg-muted/30">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving} className="gap-2 min-w-[120px]">
            {saving ? (
              <>
                <RefreshCcw className="w-4 h-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Changes"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}