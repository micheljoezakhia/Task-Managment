import { useState, useEffect, useRef } from "react";
import { Button } from "../shadcn_components/button";
import { Input } from "../shadcn_components/input";
import { ChevronDown, Check } from "lucide-react";

export default function SubcategorySelect({ products, brand, category, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [openUpward, setOpenUpward] = useState(false);

  const containerRef = useRef(null);
  const triggerRef = useRef(null);

  const subcategories = brand && category
    ? [...new Set(
        products
          .filter((p) => p.brand === brand && p.category === category)
          .map((p) => p.subcategory)
          .filter(Boolean)
      )].sort()
    : [];

  const filtered = subcategories.filter((s) =>
    s.toLowerCase().includes(search.toLowerCase())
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

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleSelect(subcategory) {
    onChange(subcategory);
    setOpen(false);
    setSearch("");
  }

  const isDisabled = !brand || !category;

  return (
    <div className="space-y-1">
      <label className="text-sm font-medium">Subcategory</label>
      
      <div ref={containerRef} className="relative w-full">
        {/* Trigger */}
        <Button
          ref={triggerRef}
          type="button"
          variant="outline"
          className="w-full justify-between bg-white disabled:opacity-50 disabled:cursor-not-allowed"
          onClick={() => !isDisabled && setOpen((prev) => !prev)}
          disabled={isDisabled}
        >
          <span className="truncate">
            {value || 
              (!brand 
                ? "Select brand first" 
                : !category 
                ? "Select category first" 
                : "Select a subcategory...")}
          </span>
          <ChevronDown size={16} className="opacity-60 shrink-0" />
        </Button>

        {/* Dropdown */}
        {open && !isDisabled && (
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
                placeholder="Search subcategories..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 text-sm"
              />
            </div>

            {/* List */}
            <div className="max-h-48 overflow-y-auto py-1">
              {filtered.length === 0 ? (
                <div className="px-3 py-2 text-sm text-gray-500">
                  {subcategories.length === 0 
                    ? "No subcategories for this combination" 
                    : "No subcategories found"}
                </div>
              ) : (
                filtered.map((subcategory) => (
                  <button
                    key={subcategory}
                    type="button"
                    onClick={() => handleSelect(subcategory)}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-slate-100 cursor-pointer"
                  >
                    <Check
                      size={14}
                      className={subcategory === value ? "opacity-100" : "opacity-0"}
                    />
                    <span className="truncate flex-1">{subcategory}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}