import React, { useRef, useState } from "react";
import {
  Card,
  CardContent,
} from "../shadcn_components/card";
import { Button } from "../shadcn_components/button";
import { Input } from "../shadcn_components/input";
import { Textarea } from "../shadcn_components/textarea";
import { Label } from "../shadcn_components/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Mail,
  Phone,
  MapPin,
  User,
  Pencil,
  Trash2,
  Star,
} from "lucide-react";
import axios from "axios";
import { toast } from "sonner";
import { triggerNotificationRefresh } from "@/utils/notificationTrigger";
import { useAuth } from "@/hooks/useAuth";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function CustomerCard({ customer, onClick, onUpdated, onDeleted }) {
  const { userId } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showSurveyConfirm, setShowSurveyConfirm] = useState(false);
  const [sendingSurvey, setSendingSurvey] = useState(false);
  const [loadingLastSurvey, setLoadingLastSurvey] = useState(false);
  const [lastSurvey, setLastSurvey] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    name: customer.name || "",
    email: customer.email || "",
    phone: customer.phone || "",
    address: customer.address || "",
  });

  const snapshotRef = useRef(form);

  /* -------------------- EDIT -------------------- */
  const startEdit = (e) => {
    e.stopPropagation();
    snapshotRef.current = form;
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setForm(snapshotRef.current);
    setIsEditing(false);
  };

  const saveEdit = async () => {
    if (!form.name.trim()) {
      return toast.error("Customer name is required.");
    }

    setSaving(true);
    try {
      const res = await axios.post(`${BASE_URL}/update_customer.php`, {
        id: customer.id,
        ...form,
      });

      if (res.data?.success) {
        setIsEditing(false);
        onUpdated?.();
      } else {
        toast.error(res.data?.error || "Failed to update customer.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error updating customer.");
    } finally {
      setSaving(false);
    }
  };

  /* -------------------- DELETE -------------------- */
  const handleDeleteClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setShowDeleteConfirm(true);
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      const res = await axios.post(`${BASE_URL}/delete_customer.php`, {
        id: customer.id,
      });

      if (res.data?.success) {
        onDeleted?.();
      } else {
        toast.error(res.data?.error || "Failed to delete customer.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error deleting customer.");
    } finally {
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  /* -------------------- SEND SURVEY -------------------- */
  const fetchLastSurvey = async () => {
    setLoadingLastSurvey(true);
    try {
      const res = await axios.get(
        `${BASE_URL}/CustomerSurvey/get_customer_last_survey.php?customer_id=${customer.id}`
      );

      if (res.data?.success) {
        setLastSurvey(res.data);
      } else {
        console.error("Failed to fetch last survey:", res.data);
      }
    } catch (err) {
      console.error("Error fetching last survey:", err);
      // Don't show error to user, just skip the info
    } finally {
      setLoadingLastSurvey(false);
    }
  };

  const handleSurveyClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    const email = customer.email?.trim();
    if (!email) {
      toast.error("Customer has no email address.");
      return;
    }

    // Fetch last survey info before showing dialog
    await fetchLastSurvey();
    setShowSurveyConfirm(true);
  };

  const sendSurvey = async () => {
    setSendingSurvey(true);
    try {
      const res = await axios.post(
        `${BASE_URL}/CustomerSurvey/send_customer_survey_email.php`,
        { customer_id: customer.id },
        {
          headers: {
            "Content-Type": "application/json",
            "X-User-Id": userId,
          },
        }
      );

      if (res.data?.success) {
        toast.success(`Survey sent to ${res.data.sent_to}`);
        triggerNotificationRefresh();
      } else {
        toast.error(res.data?.message || "Failed to send survey");
      }
    } catch (err) {
      console.error("Send survey error:", err);
      toast.error(err.response?.data?.message || "Error sending survey");
    } finally {
      setSendingSurvey(false);
      setShowSurveyConfirm(false);
    }
  };

  /* -------------------- RENDER -------------------- */
  return (
    <>
      <Card
        onClick={!isEditing ? onClick : undefined}
        className={`relative transition-all duration-200 border h-full flex flex-col
          ${isEditing ? "cursor-default" : "cursor-pointer hover:shadow-lg hover:border-primary/50"}
          bg-accent/30 hover:bg-accent/50`}
      >
        <CardContent className="p-6 flex flex-col h-full">
          {/* Header with fixed height to prevent layout shift */}
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="flex-shrink-0 flex items-center justify-center w-12 h-12 rounded-lg bg-blue-100 text-blue-600">
                <User className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1">
                {!isEditing ? (
                  <h2 
                    className="text-lg font-bold leading-tight break-words line-clamp-2" 
                    title={customer.name}
                  >
                    {customer.name}
                  </h2>
                ) : (
                  <div className="space-y-1.5">
                    <Label className="text-xs">Name</Label>
                    <Input
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="h-9"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Actions - Fixed width to prevent overflow */}
            <div className="flex gap-1 flex-shrink-0">
              {!isEditing && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9"
                  onClick={startEdit}
                  title="Edit customer"
                >
                  <Pencil size={16} />
                </Button>
              )}

              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                title="Send satisfaction survey"
                onClick={handleSurveyClick}
              >
                <Star size={16} />
              </Button>

              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={handleDeleteClick}
                title="Delete customer"
              >
                <Trash2 size={16} />
              </Button>
            </div>
          </div>

          {/* Fields - Flex grow to fill space */}
          <div className="space-y-3 flex-1">
            {/* Email */}
            <Field
              icon={<Mail className="w-4 h-4" />}
              label="Email"
              editing={isEditing}
              value={form.email}
              onChange={(v) => setForm({ ...form, email: v })}
            />

            {/* Phone */}
            <Field
              icon={<Phone className="w-4 h-4" />}
              label="Phone"
              editing={isEditing}
              value={form.phone}
              onChange={(v) => setForm({ ...form, phone: v })}
            />

            {/* Address */}
            <Field
              icon={<MapPin className="w-4 h-4" />}
              label="Address"
              editing={isEditing}
              textarea
              value={form.address}
              onChange={(v) => setForm({ ...form, address: v })}
            />
          </div>

          {/* Edit actions */}
          {isEditing && (
            <div className="flex gap-2 pt-4 mt-auto border-t">
              <Button 
                onClick={saveEdit} 
                disabled={saving}
                className="flex-1"
                size="sm"
              >
                {saving ? "Saving..." : "Save"}
              </Button>
              <Button 
                variant="outline" 
                onClick={cancelEdit} 
                disabled={saving}
                className="flex-1"
                size="sm"
              >
                Cancel
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this customer?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{customer.name}</strong>? 
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDelete} 
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Survey Confirmation Dialog */}
      <AlertDialog open={showSurveyConfirm} onOpenChange={setShowSurveyConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send Customer Satisfaction Survey?</AlertDialogTitle>
            <AlertDialogDescription className="space-y-3">
              <div>
                This will send a survey email to <strong>{customer.email}</strong>.
                The customer will receive a link to rate their experience with your service.
              </div>

              {/* Last Survey Info */}
              {loadingLastSurvey ? (
                <div className="flex items-center gap-2 text-sm text-gray-500 pt-2 border-t">
                  <div className="h-3 w-3 animate-spin rounded-full border-2 border-gray-400 border-t-transparent"></div>
                  <span>Checking previous surveys...</span>
                </div>
              ) : lastSurvey?.has_survey ? (
                <div className="pt-2 border-t">
                  <p className="text-sm font-medium text-gray-700 mb-1">
                    📊 Previous Survey History:
                  </p>
                  <div className="text-sm text-gray-600 space-y-1">
                    <p>
                      Last sent: <strong>{new Date(lastSurvey.last_sent).toLocaleDateString('en-US', { 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}</strong>
                    </p>
                    <p>
                      Status: {' '}
                      {lastSurvey.status === 'completed' ? (
                        <span className="text-green-600 font-medium">
                          ✓ Completed on {new Date(lastSurvey.completed_at).toLocaleDateString('en-US', { 
                            month: 'short', 
                            day: 'numeric' 
                          })}
                        </span>
                      ) : lastSurvey.status === 'pending' ? (
                        <span className="text-amber-600 font-medium">⏳ Pending</span>
                      ) : (
                        <span className="text-gray-500 font-medium">⊘ Expired</span>
                      )}
                    </p>
                  </div>
                </div>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sendingSurvey}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={sendSurvey} disabled={sendingSurvey}>
              {sendingSurvey ? "Sending..." : "Send Survey"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/* -------------------- Reusable Field -------------------- */
function Field({ icon, label, value, onChange, editing, textarea }) {
  if (!editing && !value) return null;

  return (
    <div className="flex items-start gap-2.5">
      <div className="flex-shrink-0 flex items-center justify-center w-9 h-9 rounded-lg bg-muted">
        {icon}
      </div>
      <div className="flex-1 min-w-0 space-y-1">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
        {editing ? (
          textarea ? (
            <Textarea 
              value={value} 
              onChange={(e) => onChange(e.target.value)}
              className="min-h-[80px] resize-none"
            />
          ) : (
            <Input 
              value={value} 
              onChange={(e) => onChange(e.target.value)}
              className="h-9"
            />
          )
        ) : (
          <p 
            className="text-sm font-medium break-words line-clamp-2" 
            title={value}
          >
            {value}
          </p>
        )}
      </div>
    </div>
  );
}