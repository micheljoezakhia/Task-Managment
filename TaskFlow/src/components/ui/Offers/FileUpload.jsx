import React, { useRef, useState, useMemo } from "react";
import { Upload, FileText, Image, X, FileSpreadsheet, FileType2, FileArchive } from "lucide-react";
import { Button } from "@/components/ui/shadcn_components/button";

const DEFAULT_ACCEPT = [
  ".pdf",".png",".jpg",".jpeg",".webp",
  ".doc",".docx",".xls",".xlsx",".csv",
].join(",");

function formatBytes(bytes = 0) {
  if (bytes === 0) return "0 B";
  const k = 1024, dm = 1, sizes = ["B","KB","MB","GB","TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
}

function iconFor(file) {
  const name = (file?.name || "").toLowerCase();
  if (/\.(png|jpe?g|webp)$/.test(name)) return <Image className="h-5 w-5" />;
  if (/\.(xls|xlsx|csv)$/.test(name)) return <FileSpreadsheet className="h-5 w-5" />;
  if (/\.(zip|rar|7z)$/.test(name)) return <FileArchive className="h-5 w-5" />;
  if (/\.(pdf|docx?|txt)$/.test(name)) return <FileText className="h-5 w-5" />;
  return <FileType2 className="h-5 w-5" />;
}

export default function FileUpload({
  value,                 // File | null
  onChange,              // (file|null) => void
  label = "Attachment",
  hint = "PDF, images, or office docs",
  accept = DEFAULT_ACCEPT,
  maxSizeMB = 25,
  required = false,
  className = "",
}) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState("");

  const maxBytes = useMemo(() => maxSizeMB * 1024 * 1024, [maxSizeMB]);

  function validate(file) {
    setError("");
    if (!file) return false;
    if (file.size > maxBytes) {
      setError(`File is too large. Max ${maxSizeMB} MB.`);
      return false;
    }
    if (accept) {
      // simple extension check; server will still validate
      const allowed = accept.split(",").map(s => s.trim().toLowerCase());
      const ext = "." + (file.name.split(".").pop() || "").toLowerCase();
      if (!allowed.includes(ext)) {
        setError(`Unsupported type. Allowed: ${accept}`);
        return false;
      }
    }
    return true;
  }

  function pickFile() {
    inputRef.current?.click();
  }

  function handleFiles(files) {
    const f = files?.[0];
    if (!f) return;
    if (validate(f)) onChange?.(f);
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  }

  return (
    <div className={className}>
      <div className="mb-1 flex items-center justify-between">
        <label className="text-sm font-medium text-zinc-900">{label}{required && <span className="text-red-600"> *</span>}</label>
        {value && (
          <button
            type="button"
            className="text-xs text-red-600 hover:underline flex items-center gap-1"
            onClick={() => onChange?.(null)}
            title="Remove file"
          >
            <X className="h-4 w-4" /> Remove
          </button>
        )}
      </div>

      {!value ? (
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={[
            "rounded-xl border-2 border-dashed p-5 sm:p-6 text-center transition",
            dragOver ? "border-zinc-900 bg-zinc-50" : "border-zinc-300 hover:bg-zinc-50"
          ].join(" ")}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") pickFile(); }}
          aria-label="Upload file by dragging or browsing"
        >
          <Upload className="h-8 w-8 mx-auto mb-2 opacity-70" />
          <div className="text-sm text-zinc-800">
            <strong>Drag & drop</strong> your file here, or
          </div>
          <div className="mt-2">
            <Button type="button" variant="outline" onClick={pickFile}>
              Browse files
            </Button>
          </div>
          <div className="mt-2 text-xs text-zinc-500">{hint} </div>
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            className="hidden"
            required={required}
            onChange={(e) => handleFiles(e.target.files)}
          />
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-xl border p-4">
          <div className="shrink-0 mt-0.5">{iconFor(value)}</div>
          <div className="min-w-0">
            <div className="font-medium text-zinc-900 truncate">{value.name}</div>
            <div className="text-xs text-zinc-500">{formatBytes(value.size)}</div>
            <div className="mt-2">
              <Button type="button" variant="outline" onClick={pickFile}>Replace file</Button>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept={accept}
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
          </div>
        </div>
      )}

      {error && <div className="mt-2 text-sm text-red-600">{error}</div>}
    </div>
  );
}
