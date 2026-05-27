import { useMemo, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ChevronDown, Search, X } from "lucide-react";

export interface MultiOption { id: string; label: string }

interface Props {
  options: MultiOption[];
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  emptyText?: string;
  triggerClassName?: string;
}

export default function MultiAssignSelect({
  options, value, onChange, placeholder = "Select…", emptyText = "No options", triggerClassName,
}: Props) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const optsById = useMemo(() => Object.fromEntries(options.map((o) => [o.id, o])), [options]);
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? options.filter((o) => o.label.toLowerCase().includes(s)) : options;
  }, [options, q]);
  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  const selectAllVisible = () =>
    onChange(Array.from(new Set([...value, ...filtered.map((o) => o.id)])));
  const clearAll = () => onChange([]);

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" size="sm"
            className={`justify-between font-normal ${triggerClassName ?? "w-full"}`}>
            <span className="truncate text-left">
              {value.length === 0 ? placeholder : `${value.length} selected`}
            </span>
            <ChevronDown className="h-4 w-4 opacity-50 shrink-0 ml-2" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
          <div className="p-2 border-b">
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8 h-9" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <div className="flex items-center justify-between mt-2 text-xs">
              <Button type="button" variant="ghost" size="sm" className="h-7 px-2" onClick={selectAllVisible}>
                Select all
              </Button>
              <Button type="button" variant="ghost" size="sm" className="h-7 px-2" onClick={clearAll}>
                Clear
              </Button>
            </div>
          </div>
          <ScrollArea className="h-56">
            <div className="p-1">
              {filtered.length === 0 && (
                <div className="p-3 text-sm text-muted-foreground text-center">{emptyText}</div>
              )}
              {filtered.map((o) => {
                const checked = value.includes(o.id);
                return (
                  <label key={o.id}
                    className="flex items-center gap-2 px-2 py-2 rounded-sm hover:bg-accent cursor-pointer">
                    <Checkbox checked={checked} onCheckedChange={() => toggle(o.id)} />
                    <span className="text-sm truncate">{o.label}</span>
                  </label>
                );
              })}
            </div>
          </ScrollArea>
        </PopoverContent>
      </Popover>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {value.map((id) => (
            <Badge key={id} variant="secondary" className="gap-1 pr-1">
              <span>{optsById[id]?.label ?? id}</span>
              <button type="button" onClick={() => toggle(id)}
                className="ml-1 rounded-sm hover:bg-background/60 p-0.5"
                aria-label="Remove">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}