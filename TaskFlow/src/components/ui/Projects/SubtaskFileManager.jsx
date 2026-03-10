import React, { useState, useEffect, useRef } from "react";
import { Paperclip, Edit, Trash2, Download, Eye } from "lucide-react";
import { Button } from "../shadcn_components/button";
import { useAuth } from "@/hooks/useAuth";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function SubtaskFileManager({ subtaskId }) {
  const { authHeaders, isAdmin, userId } = useAuth();

  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [editingFileId, setEditingFileId] = useState(null);
  const [newFilename, setNewFilename] = useState("");

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (subtaskId) fetchFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtaskId]);

  /* ===============================
     FETCH FILES
  =============================== */
  const fetchFiles = async () => {
    try {
      const res = await fetch(
        `${BASE_URL}/list_subtask_files.php?subtask_id=${subtaskId}`,
        {
          headers: { ...authHeaders },
          credentials: "include",
        }
      );
      const data = await res.json();
      if (data.success) {
        setFiles(data.files || []);
      } else {
        setMessage("Failed to load files");
      }
    } catch (err) {
      setMessage("Error: " + err.message);
    }
  };

  /* ===============================
     UPLOAD
  =============================== */
  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFileChange = async (e) => {
    const selectedFiles = e.target.files;
    if (!selectedFiles.length || !subtaskId) return;

    const formData = new FormData();
    formData.append("subtask_id", subtaskId);
    for (let file of selectedFiles) {
      formData.append("files[]", file);
    }

    setUploading(true);
    setMessage("");

    try {
      const res = await fetch(`${BASE_URL}/upload_subtask_file.php`, {
        method: "POST",
        body: formData,
        headers: { ...authHeaders },
        credentials: "include",
      });
      const data = await res.json();

      if (data.success) {
        setMessage("Files uploaded successfully");
        fetchFiles();
      } else {
        setMessage(data.message || "Upload failed");
      }
    } catch (err) {
      setMessage("Upload error: " + err.message);
    } finally {
      setUploading(false);
      e.target.value = null;
    }
  };

  /* ===============================
     DELETE
  =============================== */
  const handleDelete = async (fileId) => {
    if (!window.confirm("Delete this file?")) return;

    try {
      const res = await fetch(
        `${BASE_URL}/edit_subtask_file.php?id=${fileId}`,
        {
          method: "DELETE",
          headers: { ...authHeaders },
          credentials: "include",
        }
      );
      const data = await res.json();

      if (data.success) {
        setFiles((prev) => prev.filter((f) => f.id !== fileId));
        if (previewFile?.id === fileId) setPreviewFile(null);
      } else {
        setMessage(data.message || "Delete failed");
      }
    } catch (err) {
      setMessage("Delete error: " + err.message);
    }
  };

  /* ===============================
     RENAME
  =============================== */
  const handleRename = async (fileId) => {
    if (!newFilename.trim()) return;

    try {
      const res = await fetch(`${BASE_URL}/edit_subtask_file.php`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        credentials: "include",
        body: JSON.stringify({ id: fileId, filename: newFilename.trim() }),
      });

      const data = await res.json();

      if (data.success) {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === fileId ? { ...f, filename: newFilename.trim() } : f
          )
        );
        setEditingFileId(null);
        setNewFilename("");
      } else {
        setMessage(data.message || "Rename failed");
      }
    } catch (err) {
      setMessage("Rename error: " + err.message);
    }
  };

  /* ===============================
     PREVIEW
  =============================== */
  const renderPreview = (file) => {
    const fileUrl = `${BASE_URL}/download_subtask_file.php?id=${file.id}`;
    const ext = file.filename.split(".").pop().toLowerCase();

    if (["png", "jpg", "jpeg", "gif", "webp"].includes(ext)) {
      return (
        <img
          src={fileUrl}
          alt={file.filename}
          className="max-h-96 mx-auto rounded shadow"
        />
      );
    }

    if (ext === "pdf") {
      return (
        <iframe
          src={fileUrl}
          title={file.filename}
          className="w-full h-96 rounded border"
        />
      );
    }

    return (
      <div className="text-center">
        <p className="text-sm text-gray-600 mb-3">Preview not available</p>
        <a
          href={fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 bg-zinc-600 text-white rounded hover:bg-zinc-800"
        >
          <Download className="w-4 h-4" />
          Download
        </a>
      </div>
    );
  };

  /* ===============================
     UI
  =============================== */
  return (
    <div className="inline-block">
      <input
        type="file"
        multiple
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex items-center gap-3">
        <button
          onClick={handleUploadClick}
          disabled={uploading}
          title="Attach files"
          className="p-2 rounded-full border border-gray-300 hover:border-zinc-600 hover:text-zinc-700"
        >
          <Paperclip className="w-4 h-4" />
        </button>

        <button
          onClick={() => setModalOpen(true)}
          disabled={files.length === 0}
          className="px-3 py-1.5 rounded bg-zinc-600 text-white text-sm hover:bg-zinc-800 disabled:bg-gray-300"
        >
          View Files
        </button>

        {files.length > 0 && (
          <span className="text-sm text-zinc-600">({files.length})</span>
        )}
      </div>

      {message && <p className="mt-2 text-xs text-red-600">{message}</p>}

      {/* MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full max-h-[90vh] overflow-hidden">
            <div className="p-5 border-b font-semibold text-lg">
              Subtask Attachments
            </div>

            <div className="flex">
              {/* LIST */}
              <div className="w-1/2 border-r overflow-y-auto max-h-[70vh]">
                {files.map((file) => (
                  <div
                    key={file.id}
                    className="p-4 border-b hover:bg-gray-50"
                  >
                    {editingFileId === file.id ? (
                      <>
                        <input
                          value={newFilename}
                          onChange={(e) => setNewFilename(e.target.value)}
                          className="w-full border rounded px-2 py-1 text-sm"
                        />
                        <div className="flex gap-2 mt-2">
                          <Button size="sm" onClick={() => handleRename(file.id)}>
                            Save
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingFileId(null);
                              setNewFilename("");
                            }}
                          >
                            Cancel
                          </Button>
                        </div>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => setPreviewFile(file)}
                          className="text-left font-medium text-zinc-700 hover:underline block"
                        >
                          {file.filename}
                        </button>
                        <p className="text-xs text-gray-500 mt-1">
                          Uploaded by {file.uploaded_by_name} ·{" "}
                          {new Date(file.upload_date).toLocaleString()}
                        </p>
                        <div className="flex gap-2 mt-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingFileId(file.id);
                              setNewFilename(file.filename);
                            }}
                          >
                            <Edit className="w-3 h-3 mr-1" />
                            Rename
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDelete(file.id)}
                          >
                            <Trash2 className="w-3 h-3 mr-1" />
                            Delete
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>

              {/* PREVIEW */}
              <div className="w-1/2 p-4 bg-gray-50">
                {previewFile ? (
                  renderPreview(previewFile)
                ) : (
                  <div className="h-full flex items-center justify-center text-gray-400">
                    <Eye className="w-10 h-10 mb-2" />
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 border-t text-right">
              <Button
                variant="outline"
                onClick={() => {
                  setModalOpen(false);
                  setPreviewFile(null);
                  setEditingFileId(null);
                  setNewFilename("");
                }}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
