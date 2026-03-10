import * as React from "react";
import { ChevronsUpDown, Check, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/shadcn_components/button";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/shadcn_components/popover";
import {
  Command,
  CommandInput,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/shadcn_components/command";

export default function CustomerCombobox({
  customers = [],
  value,
  onChange,
  onCreateRequest, 
  placeholder = "Select Customer",
  disabled = false,
  className = "",
  fallbackLabel = "",
}) {
  const [open, setOpen] = React.useState(false);

  const selected = React.useMemo(
    () => customers.find((c) => String(c.id) === String(value)) || null,
    [customers, value]
  );

  const labelOf = (c) => c?.name || c?.customer_name || `Customer #${c?.id}`;
 const buttonLabel = selected
    ? labelOf(selected)
    : (value ? (fallbackLabel || `Customer #${value}`) : null);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          role="combobox"
          aria-expanded={open}
          className={cn("w-full justify-between", className)}
        >
          <span className={cn("truncate", !selected && "text-muted-foreground")}>
            {buttonLabel || placeholder}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50" />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        className="w-[--radix-popover-trigger-width] p-0"
        align="start"
      >
        <Command shouldFilter>
          {/* Search input */}
          <CommandInput placeholder="Search customers..." />

          {/* New Customer button right under the search */}
          <div className="px-2 py-2 border-b bg-gray-50">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onCreateRequest?.();
              }}
              className="flex items-center gap-2 text-sm text-zinc-700 hover:text-zinc-900 hover:bg-gray-100 w-full px-2 py-1.5 rounded-md transition"
            >
              <Plus className="w-4 h-4" />
              Create new customer
            </button>
          </div>

          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup>
              <CommandItem
                key="__none"
                value=""
                onSelect={() => {
                  onChange?.("");
                  setOpen(false);
                }}
              >
                <Check
                  className={cn("mr-2 h-4 w-4", !value ? "opacity-100" : "opacity-0")}
                />
                <span className="truncate">No customer</span>
              </CommandItem>

              {customers.slice(0, 500).map((c) => {
                const selectedHere = String(c.id) === String(value);
                return (
                  <CommandItem
                    key={c.id}
                    value={`${c.id} ${labelOf(c)}`}
                    onSelect={() => {
                      onChange?.(c.id);
                      setOpen(false);
                    }}
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        selectedHere ? "opacity-100" : "opacity-0"
                      )}
                    />
                    <div className="flex flex-col">
                      <span className="truncate">{labelOf(c)}</span>
                    </div>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
