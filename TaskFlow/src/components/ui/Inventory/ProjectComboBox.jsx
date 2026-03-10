import React, { useMemo, useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/shadcn_components/dialog";
import { Input } from "@/components/ui/shadcn_components/input";
import { ScrollArea } from "@/components/ui/shadcn_components/scroll-area";
import { Check, ChevronsUpDown, Loader2, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export default function ProjectPicker({
  projects = [],
  value,
  onChange,
  loading = false,
  error = "",
  onRetry,
  placeholder = "Select project",
  disabled = false,
  buttonClassName = "",
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const inputRef = useRef(null);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return projects;
    return projects.filter((p) => (p?.name || "").toLowerCase().includes(s) || String(p?.id ?? "").includes(s));
  }, [projects, q]);

  // auto-focus search when dialog opens
  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 10);
      return () => clearTimeout(t);
    } else {
      setQ("");
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn("w-full justify-between", buttonClassName)}
        >
          <span className={cn("truncate", !value && "text-muted-foreground")}>
            {value || (loading ? "Loading..." : placeholder)}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50" />
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Select project</DialogTitle>
        </DialogHeader>

        <div className="flex items-center gap-2">
          <div className="relative w-full">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 opacity-60" />
            <Input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by name or ID…"
              className="pl-8"
            />
          </div>
          {loading && (
            <div className="px-2">
              <Loader2 className="h-4 w-4 animate-spin opacity-70" />
            </div>
          )}
        </div>

        {error ? (
          <div className="text-sm text-red-600 flex items-center justify-between">
            <span>{error}</span>
            {onRetry && (
              <Button size="sm" variant="outline" onClick={onRetry}>
                Retry
              </Button>
            )}
          </div>
        ) : null}

        <ScrollArea className="max-h-80 mt-2 rounded-md border">
          <div className="p-1">
            {filtered.length === 0 ? (
              <div className="text-sm text-muted-foreground p-3 text-center">
                No results.
              </div>
            ) : (
              filtered.slice(0, 1000).map((p) => {
                const selected = String(p?.name) === String(value);
                return (
                  <button
                    key={p.id ?? p.name}
                    type="button"
                    onClick={() => {
                      onChange?.(p.name);
                      setOpen(false);
                    }}
                    className={cn(
                      "w-full text-left flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground transition",
                      selected && "bg-accent"
                    )}
                  >
                    <Check className={cn("h-4 w-4", selected ? "opacity-100" : "opacity-0")} />
                    <div className="min-w-0">
                      <div className="truncate">{p.name}</div>
                      {/* If you want a subline (e.g., customer/status), add it here */}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </ScrollArea>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
