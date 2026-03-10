import React, { useState, useRef, useEffect } from "react";
import { Input } from "./shadcn_components/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "./shadcn_components/select";

export default function Autocomplete({
  options = [],             // Array of objects
  selected,                 // Currently selected value (id or value)
  setSelected,              // Function to update selected
  placeholder = "Select...", 
  displayKey = "name"       // Key to display in dropdown
}) {
  const [search, setSearch] = useState("");
  const inputRef = useRef(null);
  const selectRef = useRef(null);

  const filteredOptions = options.filter(
    (o) => o[displayKey].toLowerCase().includes(search.toLowerCase())
  );

  // Focus input when dropdown opens
  const handleOpenChange = (open) => {
    if (open) inputRef.current?.focus();
  };

  // Keyboard: enter selects first option
  const handleKeyDown = (e) => {
    if (e.key === "Enter" && filteredOptions.length > 0) {
      setSelected(filteredOptions[0].id.toString());
      e.preventDefault();
    }
  };

  return (
    <Select
      value={selected}
      onValueChange={setSelected}
      onOpenChange={handleOpenChange}
      ref={selectRef}
    >
      <SelectTrigger>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <div className="p-2">
          <Input
            ref={inputRef}
            type="text"
            placeholder={`Search ${placeholder.toLowerCase()}...`}
            className="w-full border rounded px-2 py-1 mb-2"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleKeyDown}
          />
        </div>
        {filteredOptions.map((option) => (
          <SelectItem key={option.id} value={String(option.id)}>
            {option[displayKey]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
