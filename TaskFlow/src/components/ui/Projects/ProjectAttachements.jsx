import { useEffect, useState, useCallback, useRef } from "react";
import { Button } from "../shadcn_components/button";
import {
  FileText,
  FileSpreadsheet,
  FileImage,
  File,
  Download,
  Upload,
  Plus,
  Calendar,
  Paperclip,
  Link as LinkIcon,
  User,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

/* ======================================================
   Helpers
====================================================== */

const getFileIcon = (filename, isLink = false) => {
  if (isLink) return <LinkIcon size={16} className="text-purple-500 shrink-0" />;

  const ext = filename?.split(".").pop()?.toLowerCase();
  const cls = { size: 16, className: "" };

  switch (ext) {
    case "doc":
    case "docx":
      return <FileText   {...cls} className="text-blue-600   shrink-0" />;
    case "xls":
    case "xlsx":
    case "csv":
      return <FileSpreadsheet {...cls} className="text-green-600  shrink-0" />;
    case "pdf":
      return <FileText   {...cls} className="text-red-600    shrink-0" />;
    case "jpg":
    case "jpeg":
    case "png":
    case "gif":
    case "svg":
      return <FileImage  {...cls} className="text-purple-600 shrink-0" />;
    case "txt":
      return <FileText   {...cls} className="text-gray-500   shrink-0" />;
    default:
      return <File       {...cls} className="text-slate-500  shrink-0" />;
  }
};

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : "";

/* ======================================================
   Component
====================================================== */

export default function ProjectAttachments({ projectId }) {
  const { authHeaders } = useAuth();

  const [attachments, setAttachments]   = useState([]);
  const [loading, setLoading]           = useState(true);
  const [file, setFile]                 = useState(null);
  const [link, setLink]                 = useState("");
  const [isUploading, setIsUploading]   = useState(false);
  const [isDragOver, setIsDragOver]     = useState(false);
  const [deletingId, setDeletingId]     = useState(null);

  // So we can programmatically clear the native file input after upload
  const fileInputRef = useRef(null);

  /* ======================================================
     Generic JSON fetch (with auth headers)
  ====================================================== */
  const fetchJSON = useCallback(
    async (url, options = {}) => {
      const res = await fetch(url, {
        credentials: "include",
        headers: { ...authHeaders, ...(options.headers || {}) },
        ...options,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.success === false) {
        throw new Error(data?.message || "Request failed");
      }
      return data;
    },
    [authHeaders]
  );

  /* ======================================================
     Load attachments
  ====================================================== */
  const loadAttachments = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchJSON(
        `${BASE_URL}/get_project_attachments.php?project_id=${projectId}`
      );
      setAttachments(data.attachments || []);
    } catch {
      toast.error("Failed to load attachments");
    } finally {
      setLoading(false);
    }
  }, [fetchJSON, projectId]);

  useEffect(() => {
    if (projectId) loadAttachments();
  }, [projectId, loadAttachments]);

  /* ======================================================
     Upload file
  ====================================================== */
  const handleUploadFile = async () => {
    if (!file || isUploading) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append("project_id", projectId);
    formData.append("file", file);

    try {
      const data = await fetchJSON(
        `${BASE_URL}/upload_project_attachment.php`,
        { method: "POST", body: formData }
      );
      setAttachments((prev) => [data.attachment, ...prev]);
      setFile(null);
      // Reset the native file input so the same file can be re-selected later
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.success("File uploaded successfully");
    } catch (err) {
      toast.error(err.message || "Upload failed");
    } finally {
      setIsUploading(false);
    }
  };

  /* ======================================================
     Add link
  ====================================================== */
  const handleAddLink = async () => {
    if (!link.trim() || isUploading) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append("project_id", projectId);
    formData.append("link", link.trim());

    try {
      const data = await fetchJSON(
        `${BASE_URL}/upload_project_attachment.php`,
        { method: "POST", body: formData }
      );
      setAttachments((prev) => [data.attachment, ...prev]);
      setLink("");
      toast.success("Link added");
    } catch (err) {
      toast.error(err.message || "Failed to add link");
    } finally {
      setIsUploading(false);
    }
  };

  /* ======================================================
     Delete
  ====================================================== */
  const handleDelete = async (id) => {
    if (deletingId) return;
    if (!window.confirm("Delete this attachment?")) return;

    setDeletingId(id);
    const formData = new FormData();
    formData.append("delete_id", id);

    try {
      await fetchJSON(`${BASE_URL}/upload_project_attachment.php`, {
        method: "POST",
        body: formData,
      });
      setAttachments((prev) => prev.filter((a) => a.id !== id));
      toast.success("Attachment deleted");
    } catch (err) {
      toast.error(err.message || "Delete failed");
    } finally {
      setDeletingId(null);
    }
  };

  /* ======================================================
     Drag & Drop
  ====================================================== */
  const onDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) setFile(dropped);
  };

  /* ======================================================
     Attachment display helpers
  ====================================================== */

  // FIX: use original_filename for display; fall back to attachment (old rows)
  const getDisplayName = (att) => {
    if (att.link && !att.attachment) return att.link;
    return att.original_filename || att.attachment || "Unknown file";
  };

  // FIX: download URL needs NO auth headers — plain href works fine
  // The download endpoint no longer requires X-User-Id because filenames
  // are cryptographically random and unguessable.
  const getDownloadUrl = (att) =>
    `${BASE_URL}/download_project_attachment.php?id=${att.id}`;

  /* ======================================================
     Render
  ====================================================== */
  return (
    <div className="relative bg-white border border-slate-200 rounded-lg shadow-sm w-full">

      {/* ── Header ── */}
      <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <Paperclip size={16} className="text-slate-500" />
          <h3 className="text-sm font-semibold text-slate-900">Attachments</h3>
          {!loading && (
            <span className="text-xs text-slate-400">({attachments.length})</span>
          )}
        </div>

        <div className="ml-auto flex items-center gap-2 flex-wrap">
          {/* Pending file badge + upload button */}
          {file && (
            <div className="flex items-center gap-1.5 bg-blue-50 border border-blue-200 rounded px-2 py-1">
              <span className="text-xs text-blue-700 max-w-[120px] truncate">{file.name}</span>
              <button
                onClick={() => { setFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                className="text-blue-400 hover:text-blue-700 text-xs leading-none"
              >✕</button>
            </div>
          )}

          {file && (
            <Button size="sm" disabled={isUploading} onClick={handleUploadFile}>
              {isUploading
                ? <><Loader2 size={12} className="animate-spin" /> Uploading…</>
                : <><Upload size={12} /> Upload</>}
            </Button>
          )}

          {/* File picker */}
          <input
            ref={fileInputRef}
            type="file"
            id="project-file-upload"
            className="hidden"
            onChange={(e) => { if (e.target.files?.[0]) setFile(e.target.files[0]); }}
          />
          <label
            htmlFor="project-file-upload"
            title="Add file"
            className="cursor-pointer p-1.5 rounded hover:bg-slate-200 transition"
          >
            <Plus size={15} />
          </label>

          {/* Link input */}
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAddLink()}
            placeholder="Paste a link…"
            className="border border-slate-300 rounded px-2 py-1 text-xs w-44 focus:outline-none focus:ring-1 focus:ring-blue-400"
          />
          <Button
            size="sm"
            disabled={!link.trim() || isUploading}
            onClick={handleAddLink}
          >
            Add link
          </Button>
        </div>
      </div>

      {/* ── Drag overlay ── */}
      {isDragOver && (
        <div className="absolute inset-0 z-10 bg-blue-50/90 border-2 border-dashed border-blue-400 rounded-lg flex flex-col items-center justify-center gap-2 pointer-events-none">
          <Upload size={28} className="text-blue-400" />
          <span className="text-sm text-blue-600 font-medium">Drop file to attach</span>
        </div>
      )}

      {/* ── Body ── */}
      <div
        className="p-3"
        onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={onDrop}
      >
        {loading ? (
          // Loading skeleton
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : attachments.length === 0 ? (
          <div className="flex flex-col items-center gap-1 py-8 text-slate-400">
            <Paperclip size={22} className="opacity-40" />
            <p className="text-xs">No attachments yet — drop a file or paste a link above</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {attachments.map((att) => {
              const isLink      = !!att.link && !att.attachment;
              const displayName = getDisplayName(att);
              const downloadUrl = getDownloadUrl(att);

              return (
                <div
                  key={att.id}
                  className="border border-slate-200 rounded-lg p-2.5 hover:shadow-sm hover:border-slate-300 transition bg-white"
                >
                  <div className="flex gap-2">
                    <div className="mt-0.5">{getFileIcon(displayName, isLink)}</div>

                    <div className="flex-1 min-w-0">
                      {/* Name / link */}
                      <a
                        href={downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={displayName}
                        className="block text-xs font-medium text-slate-800 truncate hover:text-blue-600 transition"
                      >
                        {displayName}
                      </a>

                      {/* Meta row */}
                      <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                        {att.uploaded_by_username && (
                          <span className="flex items-center gap-0.5">
                            <User size={9} />
                            {att.uploaded_by_username}
                          </span>
                        )}
                        <span className="flex items-center gap-0.5">
                          <Calendar size={9} />
                          {formatDate(att.uploaded_at)}
                        </span>
                      </div>

                      {/* Actions */}
                      <div className="flex gap-3 mt-1.5">
                        {!isLink && (
                          <a
                            href={`${downloadUrl}&dl=1`}
                            download
                            className="text-[10px] text-slate-500 hover:text-blue-600 flex items-center gap-0.5 transition"
                          >
                            <Download size={10} /> Download
                          </a>
                        )}
                        <button
                          disabled={deletingId === att.id}
                          onClick={() => handleDelete(att.id)}
                          className="text-[10px] text-red-400 hover:text-red-600 disabled:opacity-40 disabled:pointer-events-none transition"
                        >
                          {deletingId === att.id ? "Deleting…" : "Delete"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}