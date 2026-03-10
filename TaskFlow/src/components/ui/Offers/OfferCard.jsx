import React, { useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { Button } from "@/components/ui/shadcn_components/button";
import {
  Trash2,
  File as FileIcon,
  Image,
  FileText,
  FileSpreadsheet,
  FileArchive,
  FileCode,
  FileDown,
  Lock,
  Calendar,
  User as UserIcon,
  DollarSign,
  Tag,
  FileType,
  Building2,
} from "lucide-react";
import ConvertToProjectDialog from "./ConvertToProjectDialog";
import { toast } from "sonner";

export default function OfferCard({
  item,
  baseUrl,
  convertEndpoint = "/convert_to_project.php",
  downloadEndpoint = "/download_attachment.php",
  deleteEndpoint = "/delete_lead.php",
  onConverted,
  onDeleted,
  customers = [],
  loadingCustomers = false,
}) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const { userId, isAdmin, teamsLed } = useAuth();

  const isLocked = Number(item?.is_locked) === 1;
  const projectId = item?.converted_project_id ? Number(item.converted_project_id) : null;
  const createdBy = item?.created_by ? Number(item.created_by) : null;

  const creatorName =
    item?.created_by_name ||
    item?.creator_name ||
    item?.username ||
    (createdBy ? `User #${createdBy}` : "—");
  const creatorLabel =
    createdBy && String(createdBy) === String(userId) ? "You" : creatorName;

  const downloadUrl = item?.id ? `${baseUrl}${downloadEndpoint}?offer_id=${item.id}` : null;

  const attachmentMeta = useMemo(() => {
    const path = item?.attachment_path || "";
    const safe = path.split("/").pop() || "attachment";
    let filename = safe;
    try {
      filename = decodeURIComponent(safe);
    } catch (_) {}
    const dot = filename.lastIndexOf(".");
    const ext = dot > -1 ? filename.slice(dot + 1).toLowerCase() : "";
    return { filename, ext };
  }, [item?.attachment_path]);

  function iconForExt(ext) {
    if (["png","jpg","jpeg","gif","webp","bmp","tiff","svg"].includes(ext)) return Image;
    if (["pdf"].includes(ext)) return FileText;
    if (["doc","docx","rtf","odt","txt","md"].includes(ext)) return FileText;
    if (["xls","xlsx","csv","ods"].includes(ext)) return FileSpreadsheet;
    if (["zip","rar","7z","gz","tar"].includes(ext)) return FileArchive;
    if (["js","ts","tsx","json","yml","yaml","xml","html","css","scss","py","rb","go","php","sh"].includes(ext)) return FileCode;
    return FileIcon;
  }

  const AttachmentIcon = iconForExt(attachmentMeta.ext);

  async function handleDelete() {
  if (isLocked && !isAdmin) {
    toast.error("This offer is already converted and cannot be deleted.");
    return;
  }

  const summaryBits = [
    item.title ? `"${item.title}"` : null,
    item.offer_type || null,
    item.price != null ? formatPrice(item.price) : null,
  ].filter(Boolean).join(" • ");

  const msg = isLocked
    ? `This offer is converted. Admins can force delete it.\n\n${summaryBits}\n\nContinue?`
    : `Are you sure you want to delete this offer?\n\n${summaryBits}`;

  if (!confirm(msg)) return;

  const fd = new FormData();
  fd.append("offer_id", item.id);
  if (isLocked && isAdmin) fd.append("force", "1");

  try {
    setBusy(true);
    const res = await fetch(`${baseUrl}${deleteEndpoint}`, {
      method: "POST",
      body: fd,
      headers: {
        "X-User-Id": userId ?? "",
        "X-User-Role": isAdmin
          ? "admin"
          : teamsLed?.length
          ? "team_leader"
          : "user",
      },
    });

    const j = await res.json();
    if (!j?.success) {
      toast.error(j?.message || "Delete failed.");
      return;
    }

    toast.success("Offer deleted");
    onDeleted?.(item.id);
  } catch {
    toast.error("Network error while deleting.");
  } finally {
    setBusy(false);
  }
}

  function formatPrice(val) {
    if (val === null || val === undefined || val === "") return "—";
    const n = Number(val);
    if (Number.isNaN(n)) return "—";
    return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  return (
    <article className="relative h-full border rounded-lg bg-accent/30 hover:bg-accent/50 hover:shadow-lg transition-all duration-200 flex flex-col">
      {/* Header */}
      <div className="p-5 pb-4">
        <div className="flex items-start justify-between gap-3 mb-3">
          <h3 className="text-lg font-bold leading-tight flex-1">
            {item.title}
          </h3>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleDelete}
            disabled={busy}
            className="h-8 w-8 hover:bg-destructive hover:text-destructive-foreground flex-shrink-0"
            title="Delete Offer"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>

        {/* Status Badge */}
        {isLocked && (
          <Badge variant="secondary" className="gap-1.5">
            <Lock className="w-3 h-3" />
            Converted {projectId ? `(#${projectId})` : ""}
          </Badge>
        )}
      </div>

      {/* Info Section */}
      <div className="px-5 pb-4 space-y-3 flex-1">
        {/* Customer */}
        {item.customer_name && (
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex-shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-muted-foreground mb-0.5">Customer</p>
              <p className="text-sm font-medium truncate">{item.customer_name}</p>
            </div>
          </div>
        )}

        {/* Type & Price Row */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-purple-100 text-purple-600 flex-shrink-0">
              <Tag className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-muted-foreground mb-0.5">Type</p>
              <p className="text-sm font-medium truncate">{item.offer_type || "—"}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-green-100 text-green-600 flex-shrink-0">
              <DollarSign className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-muted-foreground mb-0.5">Price</p>
              <p className="text-sm font-semibold truncate">{formatPrice(item.price)}</p>
            </div>
          </div>
        </div>

        {/* Created Info */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex-shrink-0">
            <Calendar className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-muted-foreground mb-0.5">Created</p>
            <p className="text-sm font-medium">
              {item.created_at ? new Date(item.created_at).toLocaleDateString() : "—"}
            </p>
          </div>
        </div>

        {/* Creator */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex-shrink-0">
            <UserIcon className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-muted-foreground mb-0.5">Created By</p>
            <p className="text-sm font-medium truncate">{creatorLabel}</p>
          </div>
        </div>

        {/* Notes */}
        {item.notes && (
          <div className="pt-2 border-t">
            <p className="text-xs text-muted-foreground mb-1">Notes</p>
            <p className="text-sm text-foreground leading-relaxed line-clamp-3">
              {item.notes}
            </p>
          </div>
        )}
      </div>

      {/* Attachment Section */}
      {downloadUrl && (
        <div className="px-5 pb-4">
          <div className="border rounded-lg bg-background p-3 flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-accent flex-shrink-0">
              <AttachmentIcon className="w-5 h-5" />
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{attachmentMeta.filename}</p>
              <div className="flex items-center gap-2 mt-0.5">
                {attachmentMeta.ext && (
                  <Badge variant="secondary" className="text-[10px] uppercase px-1.5 py-0">
                    {attachmentMeta.ext}
                  </Badge>
                )}
              </div>
            </div>

            <a
              href={downloadUrl}
              download
              target="_blank"
              rel="noreferrer"
            >
              <Button variant="ghost" size="icon" className="h-9 w-9 flex-shrink-0" title="Download">
                <FileDown className="h-4 w-4" />
              </Button>
            </a>
          </div>
        </div>
      )}

      {/* Convert Button */}
      <div className="px-5 pb-5 pt-2 border-t mt-auto">
        <Button
          onClick={() => setOpen(true)}
          disabled={busy || isLocked}
          className="w-full"
          variant={isLocked ? "secondary" : "default"}
        >
          {isLocked ? "Already Converted" : "Convert to Project"}
        </Button>
      </div>

      {/* Dialog */}
      <ConvertToProjectDialog
        open={open}
        onOpenChange={setOpen}
        baseUrl={baseUrl}
        endpoint={convertEndpoint}
        offer={item}
        customers={customers}
        loadingCustomers={loadingCustomers}
        onConverted={(pid) => {
          setOpen(false);
          onConverted?.(pid);
        }}
        enableTeamPicker
      />
    </article>
  );
}