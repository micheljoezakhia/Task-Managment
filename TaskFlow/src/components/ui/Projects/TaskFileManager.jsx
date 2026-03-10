import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Paperclip, Edit3, Trash2, Download, FileText, FileSpreadsheet,
  FileImage, File, X, Check, Eye, Link as LinkIcon, Plus, Loader2,
  User, Calendar,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

/* ======================================================
   Helpers
====================================================== */

const getFileIcon = (filename, isLink = false) => {
  if (isLink) return <LinkIcon size={15} className="text-purple-500 shrink-0" />;

  const ext = (filename ?? "").split(".").pop().toLowerCase();
  const p = { size: 15, className: "" };

  if (["png","jpg","jpeg","gif","webp","svg"].includes(ext))
    return <FileImage       {...p} className="text-purple-500 shrink-0" />;
  if (["pdf"].includes(ext))
    return <FileText        {...p} className="text-red-500 shrink-0" />;
  if (["doc","docx","txt"].includes(ext))
    return <FileText        {...p} className="text-blue-500 shrink-0" />;
  if (["xls","xlsx","csv"].includes(ext))
    return <FileSpreadsheet {...p} className="text-green-500 shrink-0" />;
  return <File              {...p} className="text-slate-400 shrink-0" />;
};

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : "";

const isLinkEntry = (file) => !!file.link && !file.filepath;

/* ======================================================
   Component
====================================================== */

export default function TaskFileManager({ taskId }) {
  const { authHeaders } = useAuth();

  const [files,         setFiles]         = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [uploading,     setUploading]     = useState(false);
  const [modalOpen,     setModalOpen]     = useState(false);
  const [previewFile,   setPreviewFile]   = useState(null);
  const [editingId,     setEditingId]     = useState(null);
  const [newFilename,   setNewFilename]   = useState("");
  const [deletingId,    setDeletingId]    = useState(null);
  const [link,          setLink]          = useState("");
  const [showLinkInput, setShowLinkInput] = useState(false);

  const fileInputRef = useRef(null);

  /* ──────────────────────────────────────────────────
     Fetch helper
  ────────────────────────────────────────────────── */
  const apiFetch = useCallback(async (url, opts = {}) => {
    const res = await fetch(url, {
      credentials: "include",
      headers: { ...authHeaders, ...(opts.headers ?? {}) },
      ...opts,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.success === false) throw new Error(data?.message ?? "Request failed");
    return data;
  }, [authHeaders]);

  /* ──────────────────────────────────────────────────
     Load files
  ────────────────────────────────────────────────── */
  const loadFiles = useCallback(async () => {
    if (!taskId) return;
    setLoading(true);
    try {
      const data = await apiFetch(`${BASE_URL}/list_task_files.php?task_id=${taskId}`);
      setFiles(data.files ?? []);
    } catch (err) {
      toast.error("Failed to load attachments: " + err.message);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, taskId]);

  useEffect(() => { loadFiles(); }, [loadFiles]);

  /* ──────────────────────────────────────────────────
     Upload files (multi)
  ────────────────────────────────────────────────── */
  const handleFileChange = async (e) => {
    const selected = e.target.files;
    if (!selected?.length || !taskId) return;

    const formData = new FormData();
    formData.append("task_id", taskId);
    for (const f of selected) formData.append("files[]", f);

    setUploading(true);
    try {
      const data = await apiFetch(`${BASE_URL}/upload_task_file.php`, {
        method: "POST",
        body: formData,
      });

      if (data.uploaded?.length) {
        // Prepend new rows returned by the server
        setFiles((prev) => [...data.uploaded, ...prev]);
        toast.success(`${data.uploaded.length} file${data.uploaded.length > 1 ? "s" : ""} uploaded`);
      }
      if (data.errors?.length) {
        data.errors.forEach((err) => toast.error(err));
      }
    } catch (err) {
      toast.error("Upload failed: " + err.message);
    } finally {
      setUploading(false);
      e.target.value = null;
    }
  };

  /* ──────────────────────────────────────────────────
     Add link
  ────────────────────────────────────────────────── */
  const handleAddLink = async () => {
    if (!link.trim() || uploading) return;

    const formData = new FormData();
    formData.append("task_id", taskId);
    formData.append("link", link.trim());

    setUploading(true);
    try {
      const data = await apiFetch(`${BASE_URL}/upload_task_file.php`, {
        method: "POST",
        body: formData,
      });
      setFiles((prev) => [data.file, ...prev]);
      setLink("");
      setShowLinkInput(false);
      toast.success("Link added");
    } catch (err) {
      toast.error("Failed to add link: " + err.message);
    } finally {
      setUploading(false);
    }
  };

  /* ──────────────────────────────────────────────────
     Delete
  ────────────────────────────────────────────────── */
  const handleDelete = async (fileId) => {
    if (deletingId || !window.confirm("Delete this attachment?")) return;

    setDeletingId(fileId);
    try {
      await apiFetch(`${BASE_URL}/edit_task_file.php?id=${fileId}`, { method: "DELETE" });
      setFiles((prev) => prev.filter((f) => f.id !== fileId));
      if (previewFile?.id === fileId) setPreviewFile(null);
      toast.success("Attachment deleted");
    } catch (err) {
      toast.error("Delete failed: " + err.message);
    } finally {
      setDeletingId(null);
    }
  };

  /* ──────────────────────────────────────────────────
     Rename
  ────────────────────────────────────────────────── */
  const handleRename = async (fileId) => {
    if (!newFilename.trim()) return;

    try {
      await apiFetch(`${BASE_URL}/edit_task_file.php`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: fileId, filename: newFilename.trim() }),
      });
      setFiles((prev) =>
        prev.map((f) => f.id === fileId ? { ...f, filename: newFilename.trim() } : f)
      );
      if (previewFile?.id === fileId)
        setPreviewFile((prev) => ({ ...prev, filename: newFilename.trim() }));
      setEditingId(null);
      setNewFilename("");
      toast.success("Renamed successfully");
    } catch (err) {
      toast.error("Rename failed: " + err.message);
    }
  };

  /* ──────────────────────────────────────────────────
     Download (programmatic — passes no auth headers,
     which is fine since download endpoint has no auth)
  ────────────────────────────────────────────────── */
  const handleDownload = (file) => {
    const url = `${BASE_URL}/download_task_file.php?id=${file.id}`;
    const a   = document.createElement("a");
    a.href     = url;
    a.download = file.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  /* ──────────────────────────────────────────────────
     Preview renderer
  ────────────────────────────────────────────────── */
  const renderPreview = (file) => {
    if (isLinkEntry(file)) {
      return (
        <div className="flex flex-col items-center justify-center h-full gap-4 text-slate-500">
          <LinkIcon size={40} className="text-purple-300" />
          <p className="text-sm font-medium break-all text-center px-4">{file.link}</p>
          <a
            href={file.link}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700 transition"
          >
            Open link
          </a>
        </div>
      );
    }

    const previewUrl = `${BASE_URL}/download_task_file.php?id=${file.id}`;
    const ext        = (file.filename ?? "").split(".").pop().toLowerCase();

    if (["png","jpg","jpeg","gif","webp"].includes(ext)) {
      return (
        <img
          src={previewUrl}
          alt={file.filename}
          className="max-h-[500px] mx-auto rounded-lg shadow"
        />
      );
    }
    if (ext === "pdf") {
      return (
        <iframe
          src={previewUrl}
          title={file.filename}
          className="w-full h-[500px] rounded-lg border"
        />
      );
    }
    if (["doc","docx","ppt","pptx","xls","xlsx"].includes(ext)) {
      return (
        <iframe
          src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(previewUrl)}`}
          title={file.filename}
          className="w-full h-[500px] rounded-lg border"
        />
      );
    }

    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-slate-500">
        <File size={48} className="text-slate-300" />
        <p className="text-sm">No preview available for this file type</p>
        <button
          onClick={() => handleDownload(file)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-sm"
        >
          <Download size={14} /> Download
        </button>
      </div>
    );
  };

  /* ──────────────────────────────────────────────────
     Trigger button (outside modal)
  ────────────────────────────────────────────────── */
  return (
    <div className="inline-flex items-center gap-2">
      <input
        type="file"
        multiple
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Attach file */}
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={uploading}
        title="Attach files"
        className="p-2 rounded-full border border-slate-300 text-slate-600 hover:text-blue-600 hover:border-blue-500 transition disabled:opacity-50"
      >
        {uploading
          ? <Loader2 size={16} className="animate-spin" />
          : <Paperclip size={16} />}
      </button>

      {/* View files button */}
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className="px-3 py-1.5 rounded bg-slate-600 text-white text-sm font-medium hover:bg-slate-700 transition"
      >
        Files {loading ? "…" : `(${files.length})`}
      </button>

      {/* ════════════════════════════════════════
          MODAL
      ════════════════════════════════════════ */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">

            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 border-b shrink-0">
              <h2 className="text-lg font-semibold text-slate-900">
                Attachments ({files.length})
              </h2>

              {/* Actions */}
              <div className="flex items-center gap-2">
                {/* Link input */}
                {showLinkInput && (
                  <div className="flex items-center gap-1.5">
                    <input
                      autoFocus
                      value={link}
                      onChange={(e) => setLink(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") handleAddLink(); if (e.key === "Escape") { setShowLinkInput(false); setLink(""); } }}
                      placeholder="Paste URL…"
                      className="border border-slate-300 rounded px-2 py-1 text-sm w-56 focus:outline-none focus:ring-1 focus:ring-blue-400"
                    />
                    <button
                      onClick={handleAddLink}
                      disabled={!link.trim() || uploading}
                      className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 disabled:opacity-50 transition"
                    >
                      Add
                    </button>
                    <button
                      onClick={() => { setShowLinkInput(false); setLink(""); }}
                      className="p-1 text-slate-400 hover:text-slate-700"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  title="Add link"
                  onClick={() => setShowLinkInput((v) => !v)}
                  className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 transition"
                >
                  <LinkIcon size={16} />
                </button>

                <button
                  type="button"
                  title="Upload files"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 transition disabled:opacity-50"
                >
                  {uploading ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                </button>

                <button
                  type="button"
                  onClick={() => { setModalOpen(false); setPreviewFile(null); setEditingId(null); setNewFilename(""); setShowLinkInput(false); setLink(""); }}
                  className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 transition"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Modal body */}
            <div className="flex flex-1 min-h-0">

              {/* ── File list ── */}
              <div className="w-full lg:w-2/5 border-r overflow-y-auto">
                {loading ? (
                  <div className="space-y-2 p-4">
                    {[1,2,3].map((i) => (
                      <div key={i} className="h-14 bg-slate-100 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : files.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-400 py-16">
                    <Paperclip size={36} className="opacity-30" />
                    <p className="text-sm">No attachments yet</p>
                    <p className="text-xs text-slate-300">Upload a file or paste a link above</p>
                  </div>
                ) : (
                  <div className="divide-y">
                    {files.map((file) => {
                      const isLink = isLinkEntry(file);

                      return (
                        <div
                          key={file.id}
                          className={`p-4 transition ${previewFile?.id === file.id ? "bg-blue-50 border-l-2 border-blue-500" : "hover:bg-slate-50"}`}
                        >
                          {editingId === file.id ? (
                            /* ── Rename form ── */
                            <div className="space-y-2">
                              <input
                                autoFocus
                                value={newFilename}
                                onChange={(e) => setNewFilename(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter")  handleRename(file.id);
                                  if (e.key === "Escape") { setEditingId(null); setNewFilename(""); }
                                }}
                                className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-400"
                              />
                              <div className="flex gap-2">
                                <button
                                  onClick={() => handleRename(file.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-700 transition"
                                >
                                  <Check size={11} /> Save
                                </button>
                                <button
                                  onClick={() => { setEditingId(null); setNewFilename(""); }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-400 text-white rounded text-xs hover:bg-slate-500 transition"
                                >
                                  <X size={11} /> Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            /* ── File row ── */
                            <div className="space-y-2">
                              <div className="flex items-start gap-2">
                                <div className="mt-0.5">{getFileIcon(file.filename, isLink)}</div>
                                <div className="flex-1 min-w-0">
                                  <button
                                    onClick={() => setPreviewFile(file)}
                                    className="block text-left text-sm font-medium text-slate-800 truncate hover:text-blue-600 w-full"
                                    title={file.filename}
                                  >
                                    {file.filename}
                                  </button>
                                  <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                                    {file.uploaded_by_name && (
                                      <span className="flex items-center gap-0.5">
                                        <User size={9} /> {file.uploaded_by_name}
                                      </span>
                                    )}
                                    <span className="flex items-center gap-0.5">
                                      <Calendar size={9} /> {formatDate(file.upload_date)}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Row actions */}
                              <div className="flex gap-1.5 flex-wrap">
                                <button
                                  onClick={() => setPreviewFile(file)}
                                  className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 rounded text-[11px] hover:bg-blue-100 transition"
                                >
                                  <Eye size={10} /> Preview
                                </button>

                                {!isLink && (
                                  <button
                                    onClick={() => handleDownload(file)}
                                    className="inline-flex items-center gap-1 px-2 py-1 bg-green-50 text-green-700 rounded text-[11px] hover:bg-green-100 transition"
                                  >
                                    <Download size={10} /> Download
                                  </button>
                                )}

                                {!isLink && (
                                  <button
                                    onClick={() => { setEditingId(file.id); setNewFilename(file.filename); }}
                                    className="inline-flex items-center gap-1 px-2 py-1 bg-amber-50 text-amber-700 rounded text-[11px] hover:bg-amber-100 transition"
                                  >
                                    <Edit3 size={10} /> Rename
                                  </button>
                                )}

                                <button
                                  disabled={deletingId === file.id}
                                  onClick={() => handleDelete(file.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 bg-red-50 text-red-600 rounded text-[11px] hover:bg-red-100 disabled:opacity-40 transition"
                                >
                                  {deletingId === file.id
                                    ? <><Loader2 size={10} className="animate-spin" /> Deleting…</>
                                    : <><Trash2 size={10} /> Delete</>}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* ── Preview panel ── */}
              <div className="hidden lg:flex flex-col flex-1 bg-slate-50 min-h-0">
                {previewFile ? (
                  <>
                    <div className="flex items-center justify-between px-4 py-3 border-b bg-white shrink-0">
                      <span className="text-sm font-medium text-slate-800 truncate max-w-xs" title={previewFile.filename}>
                        {previewFile.filename}
                      </span>
                      <div className="flex items-center gap-2">
                        {!isLinkEntry(previewFile) && (
                          <button
                            onClick={() => handleDownload(previewFile)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white rounded text-xs hover:bg-blue-700 transition"
                          >
                            <Download size={12} /> Download
                          </button>
                        )}
                        <button
                          onClick={() => setPreviewFile(null)}
                          className="p-1.5 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-100 transition"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                    <div className="flex-1 overflow-auto p-4">
                      {renderPreview(previewFile)}
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full gap-2 text-slate-400">
                    <Eye size={40} className="opacity-20" />
                    <p className="text-sm">Select a file to preview</p>
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>
      )}
    </div>
  );
}