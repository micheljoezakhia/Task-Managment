import { useEffect, useState } from "react";
import { QrCode, Plus, Download, Trash2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/shadcn_components/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/shadcn_components/dialog";
import { Input } from "@/components/ui/shadcn_components/input";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import QRCodeStyling from "qr-code-styling";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
const APP_URL = window.location.origin + (import.meta.env.PROD ? "/TaskFlow" : "");

// ─────────────────────────────────────────────
// Utility helper
// ─────────────────────────────────────────────
function fmtDate(dStr) {
  if (!dStr) return "-";
  const d = new Date(dStr);
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// ─────────────────────────────────────────────
// QR Location Card
// ─────────────────────────────────────────────
function QRLocationCard({ location, onDownload, onDelete }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="font-semibold text-gray-900 text-lg">{location.location_name}</h3>
        </div>
        <div className="rounded-full bg-blue-100 p-3">
          <QrCode className="h-6 w-6 text-blue-600" />
        </div>
      </div>
      
      {location.latitude && location.longitude && (
        <div className="flex items-center gap-2 text-sm text-gray-600 mb-4 bg-gray-50 p-2 rounded">
          <MapPin className="h-4 w-4 flex-shrink-0" />
          <span className="text-xs font-mono truncate">
            {Number(location.latitude).toFixed(5)}, {Number(location.longitude).toFixed(5)}
          </span>
        </div>
      )}
      
      <div className="space-y-2">
        <Button
          onClick={() => onDownload(location)}
          variant="default"
          size="sm"
          className="w-full"
        >
          <Download className="h-4 w-4 mr-2" />
          Download QR Code
        </Button>
        
        <Button
          onClick={() => onDelete(location)}
          variant="outline"
          size="sm"
          className="w-full text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
        >
          <Trash2 className="h-4 w-4 mr-2" />
          Deactivate Location
        </Button>
        
        <div className="text-xs text-gray-500 text-center pt-2">
          Created {fmtDate(location.created_at)}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────
export default function QRLocationsTab() {
  const auth = useAuth();
  const [locations, setLocations] = useState([]);
  const [locationsLoading, setLocationsLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newLocation, setNewLocation] = useState({
    location_name: '',
    latitude: '',
    longitude: ''
  });
  const [creating, setCreating] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [locationToDelete, setLocationToDelete] = useState(null);

  const fetchLocations = async () => {
    setLocationsLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/manage_locations.php`, {
        headers: auth.authHeaders
      });
      const data = await res.json();
      
      if (data.success) {
        setLocations(data.locations || []);
      }
    } catch (err) {
      console.error('Failed to fetch locations:', err);
      toast.error('Failed to load locations');
    } finally {
      setLocationsLoading(false);
    }
  };

  const createLocation = async () => {
  if (!newLocation.location_name) {
    toast.error('Location name is required');
    return;
  }

  setCreating(true);

  try {
    const res = await fetch(`${BASE_URL}/manage_locations.php`, {
      method: 'POST',
      headers: {
        ...auth.authHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(newLocation)
    });

    const data = await res.json();

    if (data.success) {
      toast.success('Location created successfully');
      setDialogOpen(false);
      setNewLocation({
        location_name: '',
        latitude: '',
        longitude: ''
      });
      fetchLocations();
    } else {
      toast.error(data.message || 'Failed to create location');
    }
  } catch (err) {
    console.error('Failed to create location:', err);
    toast.error('Failed to create location');
  } finally {
    setCreating(false);
  }
};

const downloadQRCode = (location) => {
  const qrCode = new QRCodeStyling({
    width: 512,
    height: 512,
    data: `${APP_URL}/qr-clock?loc=${location.qr_code_hash}`,
    dotsOptions: {
      color: "#1e40af",
      type: "rounded"
    },
    backgroundOptions: {
      color: "#ffffff",
    },
    imageOptions: {
      crossOrigin: "anonymous",
      margin: 10
    }
  });

  // Get the raw QR blob, then composite it onto a canvas with a title
  qrCode.getRawData("png").then((blob) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);

    img.onload = () => {
      const padding = 24;
      const titleHeight = 120; // space reserved above QR for the label
      const canvas = document.createElement("canvas");
      canvas.width = 512 + padding * 2;
      canvas.height = 512 + titleHeight + padding;

      const ctx = canvas.getContext("2d");

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = "#2a2b2e"; // blue-900
      ctx.font = "bold 40px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        location.location_name,
        canvas.width / 2,
        titleHeight / 2 + padding / 2
      );

      ctx.strokeStyle = "#e5e7eb";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padding, titleHeight);
      ctx.lineTo(canvas.width - padding, titleHeight);
      ctx.stroke();

      ctx.drawImage(img, padding, titleHeight, 512, 512);

      URL.revokeObjectURL(url);

      canvas.toBlob((finalBlob) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(finalBlob);
        a.download = `qr-${location.location_name.replace(/\s+/g, "-")}.png`;
        a.click();
      });
    };

    img.src = url;
  });

  toast.success(`QR code for ${location.location_name} downloaded`);
};

  const handleDeleteClick = (location) => {
    setLocationToDelete(location);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!locationToDelete) return;
    
    try {
      const res = await fetch(`${BASE_URL}/manage_locations.php`, {
        method: 'DELETE',
        headers: {
          ...auth.authHeaders,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          location_id: locationToDelete.id
        })
      });
      
      const data = await res.json();
      
      if (data.success) {
        toast.success(`${locationToDelete.location_name} deleted`);
        setDeleteDialogOpen(false);
        setLocationToDelete(null);
        fetchLocations();
      } else {
        toast.error(data.message || 'Failed to delete location');
      }
    } catch (err) {
      console.error('Failed to delete location:', err);
      toast.error('Failed to delete location');
    }
  };

  useEffect(() => {
    fetchLocations();
  }, []);

  return (
    <>
      {/* Delete Confirmation Dialog */}
      {deleteDialogOpen && (
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>DeActivate Location</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-gray-600">
                Are you sure you want to Deactivate <strong>{locationToDelete?.location_name}</strong>?
              </p>
              <p className="text-sm text-gray-500">
                This will deactivate the QR code. Historical attendance records will be preserved.
              </p>
              <div className="flex gap-3 justify-end">
                <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  variant="destructive" 
                  onClick={confirmDelete}
                  className="bg-red-600 hover:bg-red-700"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  DeActivate
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Header with Add Button */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">QR Check-in Locations</h2>
          <p className="text-sm text-gray-600 mt-1">Create and manage QR codes for attendance tracking</p>
        </div>
        
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Location
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create New QR Location</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div>
                <label className="block text-sm font-medium mb-2">Location Name *</label>
                <Input
                  placeholder="e.g., Warehouse Door 1"
                  value={newLocation.location_name}
                  onChange={(e) => setNewLocation({ ...newLocation, location_name: e.target.value })}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Latitude</label>
                  <Input
                    type="number"
                    step="any"
                    placeholder="33.888630"
                    value={newLocation.latitude}
                    onChange={(e) => setNewLocation({ ...newLocation, latitude: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Longitude</label>
                  <Input
                    type="number"
                    step="any"
                    placeholder="35.495480"
                    value={newLocation.longitude}
                    onChange={(e) => setNewLocation({ ...newLocation, longitude: e.target.value })}
                  />
                </div>
              </div>
                <Button
                onClick={createLocation}
                className="w-full"
                disabled={creating}
                >
                {creating ? (
                    <>
                    <span className="h-4 w-4 mr-2 rounded-full border-2 border-white border-r-transparent animate-spin" />
                    Creating...
                    </>
                ) : (
                    <>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Location
                    </>
                )}
                </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* QR Locations Grid */}
      {locationsLoading ? (
        <div className="p-12 text-center text-gray-600">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-slate-700 border-r-transparent mb-4" />
          <p>Loading locations...</p>
        </div>
      ) : locations.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
          <QrCode className="h-16 w-16 mx-auto mb-4 text-gray-300" />
          <p className="text-gray-600 text-lg font-medium">No QR locations yet</p>
          <p className="text-gray-500 text-sm mt-2 mb-4">Create your first check-in location to get started</p>
          <Button onClick={() => setDialogOpen(true)} variant="outline">
            <Plus className="h-4 w-4 mr-2" />
            Add Location
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {locations.map((loc) => (
            <QRLocationCard
              key={loc.id}
              location={loc}
              onDownload={downloadQRCode}
              onDelete={handleDeleteClick}
            />
          ))}
        </div>
      )}
    </>
  );
}