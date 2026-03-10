import { useEffect, useRef, useState } from "react";
import { Button } from "../shadcn_components/button";
import { Input } from "../shadcn_components/input";
import { ChevronDown, Check, Plus, Info } from "lucide-react";

export default function SupplierSelect({ suppliers, value, onChange, onAddSupplier }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [openUpward, setOpenUpward] = useState(false);
  const [infoOpen, setInfoOpen] = useState(null); // 👈 NEW: info popup state

  const containerRef = useRef(null);
  const triggerRef = useRef(null);

  const selectedSupplier = suppliers.find(
    (s) => String(s.id) === String(value)
  );

  const filtered = suppliers.filter((s) =>
    s.name.toLowerCase().includes(search.toLowerCase())
  );

  // Detect open direction
  useEffect(() => {
    if (open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const menuHeight = 260;
      setOpenUpward(spaceBelow < menuHeight);
    }
  }, [open]);

  // Close dropdown + info popup on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setInfoOpen(null);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleSelect(id) {
    onChange(String(id));
    setOpen(false);
    setInfoOpen(null);
  }

  return (
    <div ref={containerRef} className="relative w-full overflow-visible">
      {/* Trigger */}
      <Button
        ref={triggerRef}
        type="button"
        variant="outline"
        className="w-full justify-between"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="truncate">
          {selectedSupplier ? selectedSupplier.name : "Select supplier (optional)"}
        </span>
        <ChevronDown size={16} className="opacity-60" />
      </Button>

      {/* Dropdown */}
      {open && (
        <div
          className={`
            absolute z-50 w-full rounded-md border bg-white shadow-md
            ${openUpward ? "bottom-full mb-1" : "top-full mt-1"}
          `}
          style={{ maxHeight: "260px" }}
        >
          {/* Search */}
          <div className="p-2 border-b bg-white">
            <Input
              autoFocus
              placeholder="Search suppliers..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 text-sm"
            />
          </div>

          {/* List */}
          <div className="max-h-48 overflow-y-auto py-1 relative">
            {filtered.map((s) => (
              <div key={s.id} className="relative">
                <button
                  type="button"
                  onClick={() => handleSelect(s.id)}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-slate-100"
                >
                  <Check
                    size={14}
                    className={
                      String(s.id) === String(value) ? "opacity-100" : "opacity-0"
                    }
                  />

                  <span className="truncate flex-1">{s.name}</span>

                  {/* INFO ICON */}
                  <Info
                    size={16}
                    className="text-blue-600 hover:text-blue-800 cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation(); // prevent selection
                      setInfoOpen(infoOpen === s.id ? null : s.id);
                    }}
                  />
                </button>

                {/* INFO POPUP */}
                {infoOpen === s.id && (
                  <div className="absolute right-8 top-0 z-50 w-64 rounded-md border bg-white shadow-lg p-3 text-sm">
                    <div className="font-medium mb-1">{s.name}</div>

                    <div><strong>Phone:</strong> {s.phone || "—"}</div>
                    <div><strong>Email:</strong> {s.email || "—"}</div>
                    <div className="mt-1">
                      <strong>Address:</strong> {s.address || "—"}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {filtered.length === 0 && (
              <div className="px-3 py-2 text-sm text-muted-foreground">
                No suppliers found
              </div>
            )}
          </div>

          {/* Add Supplier Button */}
          <div className="border-t bg-white">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onAddSupplier?.();
              }}
              className="
                flex items-center gap-2 w-full px-3 py-2 
                text-sm font-medium text-zinc-600 
                hover:bg-blue-50 transition-colors
              "
            >
              <Plus size={16} />
              Add new supplier
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
