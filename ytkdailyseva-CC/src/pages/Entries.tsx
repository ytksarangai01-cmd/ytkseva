import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { dbDelete, dbInsert, dbSelect, dbUpdate } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useConfirm } from "@/components/ConfirmDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { AnimatePresence, motion } from "framer-motion";
import { 
  Plus, Pencil, Trash2, Search, Download, Upload, 
  ChevronUp, ChevronDown, ChevronRight, Check, ChevronsUpDown, 
  GripVertical, Calendar, Clock, User, Briefcase, 
  HeartHandshake, BookOpen, CheckSquare, Tag, AlertCircle, Sparkles,
  MapPin, Eye
} from "lucide-react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import { EntriesTable } from "@/components/EntriesTable";
import { PreviewEntryDialog } from "@/components/PreviewEntryDialog";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { randomUUID } from "@/lib/uuid";
import { useSyncReload } from "@/context/SyncContext";
interface SearchableSelectProps {
  options: { value: string; label: string }[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  emptyMessage?: string;
  className?: string;
}

function SearchableSelect({
  options,
  value,
  onValueChange,
  placeholder,
  emptyMessage = "No options found.",
  className
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const selectedLabel = options.find((opt) => opt.value === value)?.label || placeholder;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "modern-input w-full justify-between flex items-center text-left font-normal h-[48px] px-4",
            !value && "text-muted-foreground",
            className
          )}
        >
          <span className="truncate">{selectedLabel}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
        <Command className="border rounded-md shadow-md bg-popover">
          <CommandInput placeholder={`Search ${placeholder.toLowerCase()}...`} className="h-9" />
          <CommandList className="max-h-[220px] overflow-y-auto">
            <CommandEmpty className="p-3 text-xs text-muted-foreground text-center">{emptyMessage}</CommandEmpty>
            <CommandGroup className="p-1">
              {options.map((opt) => (
                <CommandItem
                  key={opt.value}
                  value={opt.label}
                  onSelect={() => {
                    onValueChange(opt.value === value ? "" : opt.value);
                    setOpen(false);
                  }}
                  className="flex items-center justify-between text-sm py-1.5 px-2 rounded-sm cursor-pointer hover:bg-accent hover:text-accent-foreground data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground"
                >
                  <span className="truncate">{opt.label}</span>
                  <Check
                    className={cn(
                      "h-4 w-4 text-primary",
                      value === opt.value ? "opacity-100" : "opacity-0"
                    )}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

import { 
  Profile, Project, SevakSeva, Seva, SubtaskItem, TaskItem, Entry, 
  parseTasks, formatTasks 
} from "@/lib/types";

const computeHours = (s: string, e: string) => {
  if (!s || !e) return 0;
  const [sh, sm] = s.split(":").map(Number);
  const [eh, em] = e.split(":").map(Number);
  let mins = (eh * 60 + em) - (sh * 60 + sm);
  if (mins < 0) mins += 24 * 60;
  return Math.round((mins / 60) * 100) / 100;
};

export default function EntriesPage() {
  const { user, profile, roles } = useAuth();
  const confirm = useConfirm();
  const isAdmin = roles.includes("admin");
  const isUser = roles.includes("user");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [sevakSevas, setSevakSevas] = useState<SevakSeva[]>([]);
  const [sevas, setSevas] = useState<Seva[]>([]);
  const [search, setSearch] = useState("");
  const [filterPerson, setFilterPerson] = useState<string>("all");
  const [filterProject, setFilterProject] = useState<string>("all");
  const [filterSevakSeva, setFilterSevakSeva] = useState<string>("all");
  const [filterSeva, setFilterSeva] = useState<string>("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [viewEntryData, setViewEntryData] = useState<Entry | null>(null);

  // Form state
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [assignTo, setAssignTo] = useState<string>("");
  const [projectId, setProjectId] = useState<string>("");
  const [sevakSevaId, setSevakSevaId] = useState<string>("");
  const [sevaId, setSevaId] = useState<string>("");
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [location, setLocation] = useState("");

  // Modern UI states
  const [activeStep, setActiveStep] = useState<'info' | 'tasks' | 'time' | 'review'>('info');
  const [isInfoExpanded, setIsInfoExpanded] = useState(true);
  const [isTimeExpanded, setIsTimeExpanded] = useState(true);
  const [showValidationErrors, setShowValidationErrors] = useState(false);

  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const handleDrop = (targetIdx: number) => {
    if (draggedIdx === null || draggedIdx === targetIdx) return;
    const newTasks = [...tasks];
    const draggedTask = newTasks[draggedIdx];
    newTasks.splice(draggedIdx, 1);
    newTasks.splice(targetIdx, 0, draggedTask);
    setTasks(newTasks);
  };

  const fileRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    try {
      const [e, p, pr, sv, ss] = await Promise.all([
        dbSelect<Entry>("entries", { order: "entry_date", order_dir: "desc", limit: 2000 }),
        dbSelect<Profile>("profiles"),
        dbSelect<Project>("projects", { order: "name" }),
        dbSelect<Seva>("seva_types", { order: "name" }),
        dbSelect<SevakSeva>("sevak_seva", { order: "name" }),
      ]);
      setEntries(e);
      setProfiles(p);
      setProjects(pr);
      setSevas(sv);
      setSevakSevas(ss);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load entries");
    }
  };
  useEffect(() => { load(); }, []);
  useSyncReload(load);

  const profilesById = useMemo(() => Object.fromEntries(profiles.map((p) => [p.id, p])), [profiles]);
  const projectsById = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p])), [projects]);
  const sevakSevasById = useMemo(() => Object.fromEntries(sevakSevas.map((s) => [s.id, s])), [sevakSevas]);
  const sevasById = useMemo(() => Object.fromEntries(sevas.map((s) => [s.id, s])), [sevas]);

  // Who can this user assign entries to?
  const assignableProfiles = useMemo(() => {
    if (isAdmin) return profiles;
    if (isUser) return profiles.filter((p) => p.id === user?.id || p.parent_user_id === user?.id);
    return profiles.filter((p) => p.id === user?.id);
  }, [profiles, isAdmin, isUser, user]);

  const filteredEntries = useMemo(() => {
    const filtered = entries.filter((e) => {
      if (filterPerson !== "all" && e.assigned_to !== filterPerson) return false;
      if (filterProject !== "all" && e.project_id !== filterProject) return false;
      if (filterSevakSeva !== "all" && e.sevak_seva_id !== filterSevakSeva) return false;
      if (filterSeva !== "all" && e.seva_type_id !== filterSeva) return false;
      if (search) {
        const hay = [
          e.task, e.entry_date,
          projectsById[e.project_id ?? ""]?.name,
          sevakSevasById[e.sevak_seva_id ?? ""]?.name,
          sevasById[e.seva_type_id ?? ""]?.name,
          profilesById[e.assigned_to]?.display_name,
        ].filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(search.toLowerCase())) return false;
      }
      return true;
    });

    // Sort pinned entries first, then unpinned, and within both sort by date descending
    return [...filtered].sort((a, b) => {
      if (a.is_pinned && !b.is_pinned) return -1;
      if (!a.is_pinned && b.is_pinned) return 1;
      return b.entry_date.localeCompare(a.entry_date);
    });
  }, [entries, filterPerson, filterProject, filterSevakSeva, filterSeva, search, profilesById, projectsById, sevakSevasById, sevasById]);

  // Steps definitions for progress bar
  const steps = [
    { id: 'info', label: 'Entry Info', isCompleted: !!assignTo },
    { id: 'tasks', label: 'Tasks', isCompleted: tasks.length > 0 && tasks.some(t => t.text.trim() !== "") },
    { id: 'time', label: 'Time Tracking', isCompleted: (!!startDate && !!endDate) || tasks.some(t => t.work_entries && t.work_entries.some(we => we.start_time && we.end_time)) },
    { id: 'review', label: 'Review', isCompleted: !!assignTo && tasks.some(t => t.text.trim() !== "") }
  ];

  const handleStepClick = (stepId: 'info' | 'tasks' | 'time' | 'review') => {
    setActiveStep(stepId);
    if (stepId === 'info') {
      setIsInfoExpanded(true);
      setIsTimeExpanded(false);
    } else if (stepId === 'tasks') {
      setIsInfoExpanded(false);
      setIsTimeExpanded(false);
      // Expand the first task, collapse others
      setTasks(prev => prev.map((tk, idx) => ({ ...tk, isExpanded: idx === 0 })));
    } else if (stepId === 'time') {
      setIsInfoExpanded(false);
      setIsTimeExpanded(true);
    } else if (stepId === 'review') {
      setIsInfoExpanded(true);
      setIsTimeExpanded(true);
      setTasks(prev => prev.map(tk => ({ ...tk, isExpanded: true })));
    }
  };

  const resetForm = () => {
    setEditing(null);
    setDate(today);
    setAssignTo(user?.id ?? "");
    setProjectId(""); setSevakSevaId(""); setSevaId(""); 
    setTasks([{ id: randomUUID(), text: "", completed: false, work_date: today, work_entries: [{ date: today, start_time: "", end_time: "" }], priority: "", subtasks: [], isExpanded: true }]);
    setStartTime(""); setEndTime("");
    setIsPinned(false);
    setStartDate("");
    setEndDate("");
    setLocation("");

    // Reset UI states
    setActiveStep('info');
    setIsInfoExpanded(true);
    setIsTimeExpanded(true);
    setShowValidationErrors(false);
  };
  const startNew = () => { resetForm(); setOpen(true); };
  const startEdit = (e: Entry) => {
    setEditing(e);
    setDate(e.entry_date);
    setAssignTo(e.assigned_to);
    setProjectId(e.project_id ?? "");
    setSevakSevaId(e.sevak_seva_id ?? "");
    setSevaId(e.seva_type_id ?? "");
    const parsedTasks = parseTasks(e.task).map((tk, idx) => ({
      ...tk,
      isExpanded: idx === 0
    }));
    setTasks(parsedTasks);
    setStartTime(e.start_time?.slice(0, 5) ?? "");
    setEndTime(e.end_time?.slice(0, 5) ?? "");
    setIsPinned(e.is_pinned ?? false);
    setLocation(e.location ?? "");
    
    let derivedStart = e.start_date;
    let derivedEnd = e.end_date;
    if (!derivedStart && !derivedEnd) {
      const startDates = parsedTasks.map(t => t.start_date).filter(Boolean);
      const endDates = parsedTasks.map(t => t.end_date).filter(Boolean);
      if (startDates.length > 0) {
        derivedStart = startDates.reduce((min, d) => d < min ? d : min, startDates[0]);
      }
      if (endDates.length > 0) {
        derivedEnd = endDates.reduce((max, d) => d > max ? d : max, endDates[0]);
      }
    }
    setStartDate(derivedStart ?? "");
    setEndDate(derivedEnd ?? "");
    setOpen(true);

    // Reset UI states
    setActiveStep('info');
    setIsInfoExpanded(true);
    setIsTimeExpanded(true);
    setShowValidationErrors(false);
  };
  const save = async () => {
    if (!user || !assignTo) {
      setShowValidationErrors(true);
      return;
    }
    const myRole: "admin" | "user" | "sub_user" = isAdmin ? "admin" : isUser ? "user" : "sub_user";
    
    const activeTasks = tasks.filter(t => t.text.trim() !== "");
    const formattedTask = activeTasks.length > 0 ? formatTasks(activeTasks) : null;

    let finalStartDate = startDate || null;
    let finalEndDate = endDate || null;
    if (!finalStartDate && !finalEndDate) {
      const startDates = activeTasks.map(t => t.start_date).filter(Boolean);
      const endDates = activeTasks.map(t => t.end_date).filter(Boolean);
      if (startDates.length > 0) {
        finalStartDate = startDates.reduce((min, d) => d < min ? d : min, startDates[0]);
      }
      if (endDates.length > 0) {
        finalEndDate = endDates.reduce((max, d) => d > max ? d : max, endDates[0]);
      }
    }

    let computedTotalHours: number | null = null;
    let hasWorkHours = false;
    let sumHours = 0;
    for (const t of activeTasks) {
      if (t.work_entries && t.work_entries.length > 0) {
        for (const we of t.work_entries) {
          if (we.start_time && we.end_time) {
            sumHours += computeHours(we.start_time, we.end_time);
            hasWorkHours = true;
          }
        }
      }
    }
    if (hasWorkHours) {
      computedTotalHours = Math.round(sumHours * 100) / 100;
    }

    const payload = {
      entry_date: date,
      project_id: projectId || null,
      sevak_seva_id: sevakSevaId || null,
      seva_type_id: sevaId || null,
      task: formattedTask,
      start_time: startTime || null,
      end_time: endTime || null,
      total_hours: computedTotalHours,
      created_by: user.id,
      assigned_to: assignTo,
      creator_role: myRole,
      is_pinned: isPinned,
      start_date: finalStartDate,
      end_date: finalEndDate,
      location: location || null,
    };
    try {
      if (editing) await dbUpdate("entries", editing.id, payload);
      else await dbInsert("entries", payload);
    } catch (e: unknown) {
      return toast.error(e instanceof Error ? e.message : "Save failed");
    }
    toast.success("Saved");
    setOpen(false); load();
  };

  const toggleTaskStatus = async (entry: Entry, taskIndex: number) => {
    const parsed = parseTasks(entry.task);
    if (parsed[taskIndex]) {
      parsed[taskIndex].completed = !parsed[taskIndex].completed;
      const formatted = formatTasks(parsed);
      
      try {
        await dbUpdate("entries", entry.id, { task: formatted });
        toast.success("Task updated");
        load();
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : "Update failed");
      }
    }
  };
  const toggleSubtaskStatus = async (entry: Entry, taskIndex: number, subtaskIndex: number) => {
    const parsed = parseTasks(entry.task);
    if (parsed[taskIndex] && parsed[taskIndex].subtasks && parsed[taskIndex].subtasks[subtaskIndex]) {
      parsed[taskIndex].subtasks[subtaskIndex].completed = !parsed[taskIndex].subtasks[subtaskIndex].completed;
      const formatted = formatTasks(parsed);
      
      try {
        await dbUpdate("entries", entry.id, { task: formatted });
        toast.success("Subtask updated");
        load();
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : "Update failed");
      }
    }
  };
  const togglePin = async (e: Entry) => {
    const newPinned = !e.is_pinned;
    try {
      await dbUpdate("entries", e.id, { is_pinned: newPinned });
      toast.success(newPinned ? "Entry pinned to top" : "Entry unpinned");
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };
  const remove = async (idOrEntry: string | Entry) => {
    const id = typeof idOrEntry === "string" ? idOrEntry : idOrEntry.id;
    const ok = await confirm({
      title: "Confirm Delete",
      description: "Are you sure you want to delete this entry? This action cannot be undone.",
    });
    if (!ok) return;
    try {
      await dbDelete("entries", id);
      toast.success("Deleted");
      load();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Delete failed");
    }
  };

  const exportXlsx = () => {
    const rows = filteredEntries.map((e) => ({
      Date: e.entry_date,
      "Start Date": e.start_date ?? "",
      "End Date": e.end_date ?? "",
      Name: profilesById[e.assigned_to]?.display_name ?? "",
      Project: projectsById[e.project_id ?? ""]?.name ?? "",
      "Sevak Seva": sevakSevasById[e.sevak_seva_id ?? ""]?.name ?? "",
      "Seva Type": sevasById[e.seva_type_id ?? ""]?.name ?? "",
      Task: e.task ?? "",
      Location: e.location ?? "",
      Start: e.start_time ?? "",
      End: e.end_time ?? "",
      Hours: e.total_hours ?? "",
      Pinned: e.is_pinned ? "Yes" : "No",
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Entries");
    XLSX.writeFile(wb, `entries-${today}.xlsx`);
  };

  const importXlsx = async (file: File) => {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf);
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<any>(ws);
    let ok = 0, fail = 0;
    for (const r of rows) {
      const proj = projects.find((p) => p.name === r.Project);
      const ss = sevakSevas.find((s) => s.name === r["Sevak Seva"]);
      const sv = sevas.find((s) => s.name === r["Seva Type"]);
      const person = profiles.find((p) => p.display_name === r.Name || p.username === r.Name);
      const assignedTo = person?.id ?? user!.id;
      const start = r.Start ? String(r.Start).slice(0, 5) : null;
      const end = r.End ? String(r.End).slice(0, 5) : null;
      const myRole = isAdmin ? "admin" : isUser ? "user" : "sub_user";
      const isPinnedValue = r.Pinned === "Yes" || r.Pinned === true || String(r.Pinned).toLowerCase() === "true";
      const parsedTasksForImport = parseTasks(r.Task ?? null);
      let importTotalHours: number | null = null;
      let hasImportHours = false;
      let sumImportHours = 0;
      for (const t of parsedTasksForImport) {
        if (t.work_entries && t.work_entries.length > 0) {
          for (const we of t.work_entries) {
            if (we.start_time && we.end_time) {
              sumImportHours += computeHours(we.start_time, we.end_time);
              hasImportHours = true;
            }
          }
        }
      }
      if (hasImportHours) {
        importTotalHours = Math.round(sumImportHours * 100) / 100;
      } else if (r.Hours != null && !isNaN(Number(r.Hours))) {
        importTotalHours = Number(r.Hours);
      }

      try {
        await dbInsert("entries", {
          entry_date: r.Date,
          start_date: r["Start Date"] || null,
          end_date: r["End Date"] || null,
          project_id: proj?.id ?? null,
          sevak_seva_id: ss?.id ?? null,
          seva_type_id: sv?.id ?? null,
          task: r.Task ?? null,
          location: r.Location || null,
          start_time: start,
          end_time: end,
          total_hours: importTotalHours,
          created_by: user!.id,
          assigned_to: assignedTo,
          creator_role: myRole,
          is_pinned: isPinnedValue,
        });
        ok++;
      } catch {
        fail++;
      }
    }
    toast.success(`Imported ${ok}, failed ${fail}`);
    load();
  };

  const duplicateEntry = async (e: any) => {
    const { id, created_at, updated_at, ...rest } = e;
    try {
      await dbInsert("entries", {
        ...rest,
        entry_date: new Date().toISOString().split("T")[0],
      });
      toast.success("Entry duplicated successfully");
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Duplicate failed");
    }
  };

  const previewHours = computeHours(startTime, endTime);

  return (
    <>
    <Card className="border border-border/60 shadow-md bg-card overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap border-b pb-5 bg-gradient-to-r from-transparent to-muted/20">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 rounded-2xl text-primary shadow-sm border border-primary/15 shrink-0">
            <Sparkles className="h-5.5 w-5.5" />
          </div>
          <div className="space-y-0.5 text-left">
            <CardTitle className="text-xl font-bold tracking-tight text-foreground">
              Seva Log Entries
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Monitor, filter, and maintain a detailed history of logged daily seva activities.
            </p>
          </div>
        </div>
        <div className="flex gap-2 items-center flex-wrap">
          <Button 
            size="sm" 
            variant="outline" 
            onClick={exportXlsx}
            className="border-border bg-background/50 hover:bg-primary/5 hover:border-primary/30 text-muted-foreground hover:text-primary transition-all duration-200 h-9 font-medium shadow-sm"
          >
            <Download className="h-4 w-4 mr-1.5" />Export Excel
          </Button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls" hidden onChange={(e) => e.target.files?.[0] && importXlsx(e.target.files[0])} />
          <Button 
            size="sm" 
            variant="outline" 
            onClick={() => fileRef.current?.click()}
            className="border-border bg-background/50 hover:bg-primary/5 hover:border-primary/30 text-muted-foreground hover:text-primary transition-all duration-200 h-9 font-medium shadow-sm"
          >
            <Upload className="h-4 w-4 mr-1.5" />Import Excel
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button 
                size="sm" 
                onClick={startNew}
                className="bg-gradient-saffron hover:shadow-glow text-white rounded-lg px-4 py-2 font-semibold hover:scale-[1.02] active:scale-95 transition-all duration-200 h-9 flex items-center gap-1.5 border-none"
              >
                <Plus className="h-4 w-4" /> New Seva Entry
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-[1220px] w-[95vw] p-0 gap-0 overflow-hidden rounded-[20px] h-[95vh] lg:h-auto lg:max-h-[90vh] flex flex-col bg-[#FAF9F7] dark:bg-background border border-[#F1E8E1] dark:border-border/30 shadow-2xl">
              {/* Premium Header */}
              <DialogHeader className="px-6 py-4 border-b bg-white dark:bg-card">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-[#FF6B1A]/10 rounded-xl text-[#FF6B1A] shadow-sm border border-[#FF6B1A]/10">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div className="space-y-0.5 text-left">
                    <DialogTitle className="text-lg font-bold tracking-tight text-foreground">
                      {editing ? "Edit Seva Entry" : "Log New Seva Entry"}
                    </DialogTitle>
                    <p className="text-xs text-muted-foreground">
                      {editing ? "Modify the project, duration, and specific tasks for this seva log." : "Record a new daily seva activity, time spent, and task checklists."}
                    </p>
                  </div>
                </div>
              </DialogHeader>

              {/* Progress Indicator Stepper */}
              <div className="px-6 py-4 bg-white dark:bg-card border-b border-[#F1E8E1] dark:border-border/30 flex items-center justify-between overflow-x-auto select-none">
                <div className="flex items-center justify-center w-full max-w-3xl mx-auto gap-4 md:gap-8">
                  {steps.map((step, sIdx) => {
                    const isActive = activeStep === step.id;
                    const isCompleted = step.isCompleted;
                    return (
                      <div key={step.id} className="flex items-center gap-2 md:gap-3">
                        <button
                           type="button"
                           onClick={() => handleStepClick(step.id as any)}
                           className={cn(
                             "flex items-center justify-center h-8 w-8 rounded-full border text-xs font-bold transition-all duration-200 shrink-0",
                             isActive 
                               ? "bg-[#FF6B1A] border-[#FF6B1A] text-white shadow-[0_0_0_4px_rgba(255,107,26,0.15)]"
                               : isCompleted
                                 ? "bg-[#E6F7EA] border-[#2E8B57] text-[#2E8B57]"
                                 : "bg-white dark:bg-card border-[#E6E6E6] dark:border-border/40 text-muted-foreground hover:border-[#FF8B42]"
                           )}
                        >
                          {isCompleted ? (
                            <Check className="h-4 w-4" />
                          ) : (
                            sIdx + 1
                          )}
                        </button>
                        <span 
                          onClick={() => handleStepClick(step.id as any)}
                          className={cn(
                            "text-xs font-semibold cursor-pointer transition-colors duration-200 hidden sm:inline whitespace-nowrap",
                            isActive ? "text-[#FF6B1A]" : isCompleted ? "text-[#2E8B57]" : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {step.label}
                        </span>
                        {sIdx < steps.length - 1 && (
                          <div className={cn(
                            "h-0.5 w-8 md:w-16 rounded transition-colors duration-200 ml-2 md:ml-4 shrink-0",
                            isCompleted ? "bg-[#2E8B57]" : "bg-[#E6E6E6]"
                          )} />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Responsive two-column Body (Scrollable) */}
              <div className="flex-1 overflow-y-auto px-6 py-6 bg-[#FAF9F7] dark:bg-background min-h-0">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  
                  {/* Left Column (col-span-5) - Entry Information & Time Tracking */}
                  <div className="lg:col-span-5 space-y-6">
                    
                    {/* Section 1: Entry Information */}
                    <div className="modern-card">
                      <div 
                        className="flex items-center justify-between cursor-pointer select-none pb-4 border-b border-[#F1E8E1]"
                        onClick={() => setIsInfoExpanded(!isInfoExpanded)}
                      >
                        <h3 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                          <User className="h-4 w-4 text-[#FF6B1A]" />
                          Entry Information
                        </h3>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground rounded-lg"
                        >
                          <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", isInfoExpanded && "transform rotate-180")} />
                        </Button>
                      </div>

                      <AnimatePresence initial={false}>
                        {isInfoExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2, ease: "easeInOut" }}
                            className="overflow-hidden"
                          >
                            <div className="space-y-4 pt-4">
                              <div className="space-y-1.5 text-left">
                                <Label htmlFor="entryDate" className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                                  <Calendar className="h-3.5 w-3.5 text-muted-foreground/60" /> Log Date
                                </Label>
                                <Input 
                                  id="entryDate"
                                  type="date" 
                                  value={date} 
                                  onChange={(e) => setDate(e.target.value)} 
                                  className="modern-input"
                                />
                              </div>

                              <div className="space-y-1.5 text-left">
                                <Label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                                  <User className="h-3.5 w-3.5 text-muted-foreground/60" /> Assign To
                                </Label>
                                <SearchableSelect
                                  options={assignableProfiles.map((p) => ({
                                    value: p.id,
                                    label: `${p.display_name ?? p.username}${p.id === user?.id ? " (me)" : ""}`
                                  }))}
                                  value={assignTo}
                                  onValueChange={setAssignTo}
                                  placeholder="Select assignee"
                                />
                                {showValidationErrors && !assignTo && (
                                  <span className="text-[11px] text-destructive font-medium flex items-center gap-1 mt-1 animate-in fade-in duration-200">
                                    <AlertCircle className="h-3.5 w-3.5" /> Assignee is required
                                  </span>
                                )}
                              </div>

                              <div className="space-y-1.5 text-left">
                                <Label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                                  <Briefcase className="h-3.5 w-3.5 text-muted-foreground/60" /> Project
                                </Label>
                                <SearchableSelect
                                  options={projects.map((p) => ({ value: p.id, label: p.name }))}
                                  value={projectId}
                                  onValueChange={setProjectId}
                                  placeholder="Select project"
                                />
                              </div>

                              <div className="space-y-1.5 text-left">
                                <Label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                                  <HeartHandshake className="h-3.5 w-3.5 text-muted-foreground/60" /> Sevak Seva
                                </Label>
                                <SearchableSelect
                                  options={sevakSevas.map((s) => ({ value: s.id, label: s.name }))}
                                  value={sevakSevaId}
                                  onValueChange={setSevakSevaId}
                                  placeholder="Select sevak seva"
                                />
                              </div>

                              <div className="space-y-1.5 text-left">
                                <Label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                                  <BookOpen className="h-3.5 w-3.5 text-muted-foreground/60" /> Seva Type
                                </Label>
                                <SearchableSelect
                                  options={sevas.map((s) => ({ value: s.id, label: s.name }))}
                                  value={sevaId}
                                  onValueChange={setSevaId}
                                  placeholder="Select seva type"
                                />
                              </div>

                              <div className="space-y-1.5 text-left">
                                <Label htmlFor="location" className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                                  <MapPin className="h-3.5 w-3.5 text-muted-foreground/60" /> Location
                                </Label>
                                <Input 
                                  id="location"
                                  type="text" 
                                  placeholder="Enter location"
                                  value={location} 
                                  onChange={(e) => setLocation(e.target.value)} 
                                  className="modern-input"
                                />
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Section 2: Time Tracking */}
                    <div className="modern-card">
                      <div 
                        className="flex items-center justify-between cursor-pointer select-none pb-4 border-b border-[#F1E8E1]"
                        onClick={() => setIsTimeExpanded(!isTimeExpanded)}
                      >
                        <h3 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                          <Clock className="h-4 w-4 text-[#FF6B1A]" />
                          Time Tracking
                        </h3>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground rounded-lg"
                        >
                          <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", isTimeExpanded && "transform rotate-180")} />
                        </Button>
                      </div>

                      <AnimatePresence initial={false}>
                        {isTimeExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2, ease: "easeInOut" }}
                            className="overflow-hidden"
                          >
                            <div className="space-y-4 pt-4">
                              <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5 text-left">
                                  <Label htmlFor="startDate" className="text-xs font-semibold text-muted-foreground">Start Date</Label>
                                  <Input 
                                    id="startDate"
                                    type="date" 
                                    value={startDate} 
                                    onChange={(e) => setStartDate(e.target.value)} 
                                    className="modern-input"
                                  />
                                </div>
                                <div className="space-y-1.5 text-left">
                                  <Label htmlFor="endDate" className="text-xs font-semibold text-muted-foreground">End Date</Label>
                                  <Input 
                                    id="endDate"
                                    type="date" 
                                    value={endDate} 
                                    onChange={(e) => setEndDate(e.target.value)} 
                                    className="modern-input"
                                  />
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Section 3: Pin Switch */}
                    <div className="modern-card flex items-center justify-between hover:border-[#FF8B42] transition-colors duration-200">
                      <div className="space-y-0.5 text-left pr-4">
                        <Label htmlFor="isPinnedSwitch" className="text-sm font-semibold text-foreground cursor-pointer flex items-center gap-1.5">
                          📌 Pin entry to top
                        </Label>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          Keep this log easily accessible at the top of the list.
                        </p>
                      </div>
                      <Switch 
                        id="isPinnedSwitch" 
                        checked={isPinned} 
                        onCheckedChange={(checked) => setIsPinned(checked)} 
                        className="data-[state=checked]:bg-[#FF6B1A]"
                      />
                    </div>
                  </div>

                  {/* Right Column (col-span-7) - Tasks & Subtasks */}
                  <div className="lg:col-span-7 space-y-6 flex flex-col h-full min-h-0">
                    <div className="modern-card flex flex-col h-full min-h-0">
                      <div className="flex items-center justify-between border-b border-[#F1E8E1] pb-4 mb-4">
                        <div className="space-y-0.5 text-left">
                          <Label className="text-sm font-bold text-foreground flex items-center gap-1.5">
                            <CheckSquare className="h-4 w-4 text-[#FF6B1A]" /> Tasks & Subtasks
                          </Label>
                          <p className="text-[11px] text-muted-foreground">
                            Add tasks, assign priorities, due dates, and build subtask checklists.
                          </p>
                        </div>
                        <Button
                          type="button"
                          onClick={() => {
                            const collapsedTasks = tasks.map(tk => ({ ...tk, isExpanded: false }));
                            setTasks([...collapsedTasks, { 
                              id: randomUUID(), 
                              text: "", 
                              completed: false, 
                              work_date: date, 
                              work_entries: [{ date: date || today, start_time: "", end_time: "" }], 
                              priority: "", 
                              subtasks: [], 
                              isExpanded: true 
                            }]);
                          }}
                          className="bg-[#FF6B1A]/10 hover:bg-[#FF6B1A]/20 hover:text-[#FF6B1A] text-[#FF6B1A] border border-[#FF6B1A]/20 text-xs font-semibold py-1.5 px-3 h-9 rounded-lg shadow-sm transition-all flex items-center gap-1 active:scale-95 shrink-0"
                        >
                          <Plus className="h-4 w-4" /> Add Task
                        </Button>
                      </div>

                      {showValidationErrors && !tasks.some(t => t.text.trim() !== "") && (
                        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-medium flex items-center gap-2 animate-in fade-in duration-200">
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          <span>At least one active task is required.</span>
                        </div>
                      )}

                      <div className="space-y-4 overflow-y-auto max-h-[500px] pr-1.5 scrollbar-thin flex-1">
                        <AnimatePresence initial={false}>
                          {tasks.length === 0 ? (
                            <motion.div 
                              initial={{ opacity: 0, scale: 0.95 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.95 }}
                              className="text-sm text-muted-foreground py-16 text-center italic border border-dashed rounded-xl border-[#F1E8E1] bg-[#FAF9F7] flex flex-col items-center justify-center gap-3"
                            >
                              <AlertCircle className="h-10 w-10 text-muted-foreground/35" />
                              <span className="font-medium">No tasks added yet. Click "Add Task" to start.</span>
                            </motion.div>
                          ) : (
                            tasks.map((t, idx) => {
                              const completedSubtasks = t.subtasks?.filter(st => st.completed).length ?? 0;
                              const totalSubtasks = t.subtasks?.length ?? 0;
                              
                              return (
                                <motion.div
                                  key={t.id}
                                  initial={{ opacity: 0, y: 12 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, scale: 0.95 }}
                                  layoutId={t.id}
                                  className={cn(
                                    "group/card flex flex-col bg-white rounded-xl border border-[#F1E8E1] shadow-sm hover:shadow-md hover:border-[#FF8B42] transition-all duration-200 overflow-hidden",
                                    draggedIdx === idx && "opacity-40 border-dashed border-[#FF6B1A]"
                                  )}
                                  draggable
                                  onDragStart={(e) => {
                                    e.dataTransfer.effectAllowed = 'move';
                                    setDraggedIdx(idx);
                                  }}
                                  onDragOver={(e) => e.preventDefault()}
                                  onDrop={() => handleDrop(idx)}
                                  onDragEnd={() => setDraggedIdx(null)}
                                >
                                  {/* Task Card Header */}
                                  <div className="p-4 flex items-center justify-between bg-[#FFF5EF] border-b border-[#F1E8E1] gap-3">
                                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                                      {/* Drag handle */}
                                      <div className="cursor-grab text-muted-foreground/30 hover:text-muted-foreground/70 transition-colors p-1 shrink-0">
                                        <GripVertical className="h-4 w-4" />
                                      </div>

                                      {/* Task Number */}
                                      <span className="bg-[#FF6B1A] text-white font-bold text-xs h-6 w-6 rounded-full flex items-center justify-center shrink-0">
                                        {idx + 1}
                                      </span>

                                      {/* Checkbox */}
                                      <Checkbox
                                        checked={t.completed}
                                        onCheckedChange={(checked) => {
                                          const newTasks = [...tasks];
                                          newTasks[idx].completed = checked === true;
                                          setTasks(newTasks);
                                        }}
                                        className="h-5 w-5 border-[#E6E6E6] data-[state=checked]:bg-[#FF6B1A] data-[state=checked]:border-[#FF6B1A] shrink-0"
                                      />

                                      {/* Inline editable input */}
                                      <Input
                                        value={t.text}
                                        onChange={(e) => {
                                          const newTasks = [...tasks];
                                          newTasks[idx].text = e.target.value;
                                          setTasks(newTasks);
                                        }}
                                        placeholder={`Task #${idx + 1}...`}
                                        className={cn(
                                          "h-9 flex-1 bg-transparent border-0 focus-visible:ring-0 focus-visible:ring-offset-0 px-0 text-sm font-semibold focus-visible:border-b focus-visible:border-[#FF6B1A]/40 rounded-none shadow-none text-left py-0 min-w-0 truncate",
                                          t.completed && "line-through text-muted-foreground font-normal"
                                        )}
                                      />
                                    </div>

                                    {/* Right Controls */}
                                    <div className="flex items-center gap-2 shrink-0">
                                      {/* Priority badge */}
                                      {t.priority && (
                                        <span className={cn(
                                          "text-[10px] px-2.5 py-0.5 rounded-full font-bold border uppercase tracking-wider shrink-0",
                                          t.priority === "high" && "bg-[#FFE6E1] text-[#E8523A] border-[#FFE6E1]",
                                          t.priority === "medium" && "bg-[#FFF3D9] text-[#FF9800] border-[#FFF3D9]",
                                          t.priority === "low" && "bg-[#E6F7EA] text-[#2E8B57] border-[#E6F7EA]"
                                        )}>
                                          {t.priority}
                                        </span>
                                      )}

                                      {/* Subtasks fractional completion */}
                                      {totalSubtasks > 0 && (
                                        <span className="text-[10px] bg-[#FAF9F7] border border-[#F1E8E1] px-2 py-0.5 rounded text-muted-foreground font-semibold shrink-0">
                                          {completedSubtasks}/{totalSubtasks}
                                        </span>
                                      )}

                                      <div className="flex items-center gap-0.5 opacity-40 group-hover/card:opacity-100 transition-opacity">
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon"
                                          className="h-8 w-8 text-muted-foreground hover:text-foreground rounded-lg"
                                          onClick={() => {
                                            const isCurrentlyExpanded = t.isExpanded;
                                            const newTasks = tasks.map((tk, i) => ({
                                              ...tk,
                                              isExpanded: i === idx ? !isCurrentlyExpanded : false
                                            }));
                                            setTasks(newTasks);
                                          }}
                                        >
                                          <ChevronDown className={cn(
                                            "h-4 w-4 transition-transform duration-200",
                                            t.isExpanded && "transform rotate-180"
                                          )} />
                                        </Button>
                                        
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon"
                                          className="h-8 w-8 text-destructive hover:bg-red-50 hover:text-destructive rounded-lg"
                                          onClick={() => setTasks(tasks.filter((_, i) => i !== idx))}
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Accordion Expandable Subtask/Date card body */}
                                  <AnimatePresence initial={false}>
                                    {t.isExpanded && (
                                      <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: "auto", opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{ duration: 0.2, ease: "easeInOut" }}
                                        className="border-t border-[#F1E8E1] bg-[#FAF9F7]/40"
                                      >
                                        <div className="p-5 space-y-6 text-xs text-muted-foreground">
                                          
                                          {/* Row 1: Priority & Task dates */}
                                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                            <div className="space-y-1.5 text-left">
                                              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1 text-left">
                                                <Tag className="h-3.5 w-3.5 text-[#FF6B1A]" /> Priority
                                              </label>
                                              <Select 
                                                value={t.priority || "none"} 
                                                onValueChange={(val) => {
                                                  const newTasks = [...tasks];
                                                  newTasks[idx].priority = val === "none" ? "" : (val as any);
                                                  setTasks(newTasks);
                                                }}
                                              >
                                                <SelectTrigger className="modern-input h-10 bg-white border-[#E6E6E6] rounded-xl text-xs">
                                                  <SelectValue placeholder="None" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                  <SelectItem value="none">None</SelectItem>
                                                  <SelectItem value="low">Low</SelectItem>
                                                  <SelectItem value="medium">Medium</SelectItem>
                                                  <SelectItem value="high">High</SelectItem>
                                                </SelectContent>
                                              </Select>
                                            </div>

                                            <div className="space-y-1.5 text-left">
                                              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1 text-left">
                                                <Calendar className="h-3.5 w-3.5 text-[#FF6B1A]" /> Start Date
                                              </label>
                                              <Input
                                                type="date"
                                                value={t.start_date ?? ""}
                                                onChange={(e) => {
                                                  const newTasks = [...tasks];
                                                  newTasks[idx].start_date = e.target.value;
                                                  setTasks(newTasks);
                                                }}
                                                className="modern-input h-10 text-xs"
                                              />
                                            </div>

                                            <div className="space-y-1.5 text-left">
                                              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1 text-left">
                                                <Calendar className="h-3.5 w-3.5 text-[#FF6B1A]" /> End Date
                                              </label>
                                              <Input
                                                type="date"
                                                value={t.end_date ?? ""}
                                                onChange={(e) => {
                                                  const newTasks = [...tasks];
                                                  newTasks[idx].end_date = e.target.value;
                                                  setTasks(newTasks);
                                                }}
                                                className="modern-input h-10 text-xs"
                                              />
                                            </div>
                                          </div>

                                          {/* Requirement/Issue Faced */}
                                          <div className="space-y-1.5 text-left">
                                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1 text-left">
                                              <AlertCircle className="h-3.5 w-3.5 text-[#FF6B1A]" /> Requirement/Issue Faced
                                            </label>
                                            <Textarea
                                              placeholder="Specify any requirements or issues faced during this task..."
                                              value={t.req_issue ?? ""}
                                              onChange={(e) => {
                                                const newTasks = [...tasks];
                                                newTasks[idx].req_issue = e.target.value;
                                                setTasks(newTasks);
                                              }}
                                              className="modern-input min-h-[80px]"
                                            />
                                          </div>

                                          {/* Task Location */}
                                          <div className="space-y-1.5 text-left">
                                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1 text-left">
                                              <MapPin className="h-3.5 w-3.5 text-[#FF6B1A]" /> Task Location
                                            </label>
                                            <Input
                                              type="text"
                                              placeholder="Specify task location..."
                                              value={t.location ?? ""}
                                              onChange={(e) => {
                                                const newTasks = [...tasks];
                                                newTasks[idx].location = e.target.value;
                                                setTasks(newTasks);
                                              }}
                                              className="modern-input h-10"
                                            />
                                          </div>

                                          {/* Section 4: Work Dates */}
                                          <div className="space-y-3 pt-4 border-t border-[#F1E8E1]">
                                            <div className="flex items-center justify-between">
                                              <span className="font-bold text-xs uppercase tracking-wider text-foreground flex items-center gap-1.5">
                                                <Calendar className="h-4 w-4 text-[#FF6B1A]" /> Work Dates & Times
                                              </span>
                                              <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => {
                                                  const newTasks = [...tasks];
                                                  newTasks[idx].work_entries = [
                                                    ...(newTasks[idx].work_entries || []),
                                                    { date: date || today, start_time: "", end_time: "" }
                                                  ];
                                                  setTasks(newTasks);
                                                }}
                                                className="border-[#FF6B1A]/20 hover:border-[#FF6B1A] text-[#FF6B1A] hover:bg-[#FF6B1A]/5 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 px-3.5 h-8 rounded-lg"
                                              >
                                                <Plus className="h-3.5 w-3.5" /> Add Work Date
                                              </Button>
                                            </div>

                                            <div className="space-y-3">
                                              {(!t.work_entries || t.work_entries.length === 0) ? (
                                                <div className="text-xs text-muted-foreground/60 italic text-left pl-1">
                                                  No work dates added yet. Click "+ Add Work Date" to log times.
                                                </div>
                                              ) : (
                                                t.work_entries.map((we, weIdx) => (
                                                  <div key={weIdx} className="flex flex-col sm:flex-row items-center gap-4 bg-white p-4 rounded-xl border border-[#F1E8E1] w-full">
                                                    
                                                    {/* Work Date */}
                                                    <div className="flex-1 w-full space-y-1 text-left">
                                                      <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1 text-left">
                                                        📅 Date
                                                      </label>
                                                      <Input
                                                        type="date"
                                                        value={we.date ?? ""}
                                                        onChange={(e) => {
                                                          const newTasks = [...tasks];
                                                          const entries = [...(newTasks[idx].work_entries || [])];
                                                          entries[weIdx] = { ...entries[weIdx], date: e.target.value };
                                                          newTasks[idx].work_entries = entries;
                                                          if (weIdx === 0) {
                                                            newTasks[idx].work_date = e.target.value;
                                                          }
                                                          setTasks(newTasks);
                                                        }}
                                                        className="modern-input h-10 w-full"
                                                      />
                                                    </div>

                                                    {/* Start Time */}
                                                    <div className="w-full sm:w-[150px] space-y-1 text-left">
                                                      <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1 text-left">
                                                        ⏰ Start Time
                                                      </label>
                                                      <Input
                                                        type="time"
                                                        value={we.start_time ?? ""}
                                                        onChange={(e) => {
                                                          const newTasks = [...tasks];
                                                          const entries = [...(newTasks[idx].work_entries || [])];
                                                          entries[weIdx] = { ...entries[weIdx], start_time: e.target.value };
                                                          newTasks[idx].work_entries = entries;
                                                          setTasks(newTasks);
                                                        }}
                                                        className="modern-input h-10 w-full"
                                                      />
                                                    </div>

                                                    {/* End Time */}
                                                    <div className="w-full sm:w-[150px] space-y-1 text-left">
                                                      <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1 text-left">
                                                        ⏰ End Time
                                                      </label>
                                                      <Input
                                                        type="time"
                                                        value={we.end_time ?? ""}
                                                        onChange={(e) => {
                                                          const newTasks = [...tasks];
                                                          const entries = [...(newTasks[idx].work_entries || [])];
                                                          entries[weIdx] = { ...entries[weIdx], end_time: e.target.value };
                                                          newTasks[idx].work_entries = entries;
                                                          setTasks(newTasks);
                                                        }}
                                                        className="modern-input h-10 w-full"
                                                      />
                                                    </div>

                                                    {/* Duration Badge */}
                                                    <div className="w-full sm:w-[120px] space-y-1 text-left">
                                                      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block text-left">
                                                        Duration
                                                      </span>
                                                      <div className="h-10 flex items-center justify-center bg-[#FAF9F7] border border-[#E6E6E6] rounded-xl px-3 font-bold text-xs text-[#FF6B1A]">
                                                        {we.start_time && we.end_time ? (
                                                          <>
                                                            {(() => {
                                                              const hrs = computeHours(we.start_time, we.end_time);
                                                              return hrs === 1 ? "1 Hour" : `${hrs} Hours`;
                                                            })()}
                                                          </>
                                                        ) : (
                                                          "--"
                                                        )}
                                                      </div>
                                                    </div>

                                                    {/* Delete Button */}
                                                    <Button
                                                      type="button"
                                                      variant="ghost"
                                                      size="icon"
                                                      onClick={() => {
                                                        const newTasks = [...tasks];
                                                        const entries = (newTasks[idx].work_entries || []).filter((_, i) => i !== weIdx);
                                                        newTasks[idx].work_entries = entries;
                                                        if (entries.length > 0) {
                                                          newTasks[idx].work_date = entries[0].date;
                                                        } else {
                                                          newTasks[idx].work_date = "";
                                                        }
                                                        setTasks(newTasks);
                                                      }}
                                                      className="h-10 w-10 text-muted-foreground hover:text-destructive hover:bg-red-50 rounded-xl mt-5 sm:mt-0 shrink-0"
                                                    >
                                                      <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                  </div>
                                                ))
                                              )}
                                            </div>
                                          </div>

                                          {/* Section 5: Subtask Checklist */}
                                          <div className="space-y-3 pt-4 border-t border-[#F1E8E1]">
                                            <span className="font-bold text-xs uppercase tracking-wider text-foreground flex items-center gap-1.5">
                                              Subtask Checklist
                                            </span>
                                            
                                            {/* Checklist */}
                                            <div className="space-y-2 max-h-[160px] overflow-y-auto pr-0.5">
                                              {t.subtasks && t.subtasks.map((st, sidx) => (
                                                <div key={st.id} className="flex items-center gap-3 bg-white p-2 px-3 rounded-xl border border-[#E6E6E6] hover:border-[#FF8B42] transition-all duration-150 animate-in fade-in duration-100">
                                                  <Checkbox
                                                    checked={st.completed}
                                                    onCheckedChange={(checked) => {
                                                      const newTasks = [...tasks];
                                                      newTasks[idx].subtasks![sidx].completed = checked === true;
                                                      setTasks(newTasks);
                                                    }}
                                                    className="h-4 w-4 border-[#E6E6E6] data-[state=checked]:bg-[#FF6B1A] data-[state=checked]:border-[#FF6B1A]"
                                                  />
                                                  <Input
                                                    value={st.text}
                                                    onChange={(e) => {
                                                      const newTasks = [...tasks];
                                                      newTasks[idx].subtasks![sidx].text = e.target.value;
                                                      setTasks(newTasks);
                                                    }}
                                                    placeholder="Subtask details..."
                                                    className="h-6 flex-1 bg-transparent border-none focus-visible:ring-0 focus-visible:ring-offset-0 px-0 text-xs shadow-none py-0 font-medium text-left"
                                                  />
                                                  <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-red-50 rounded-lg shrink-0"
                                                    onClick={() => {
                                                      const newTasks = [...tasks];
                                                      newTasks[idx].subtasks = newTasks[idx].subtasks!.filter((_, si) => si !== sidx);
                                                      setTasks(newTasks);
                                                    }}
                                                  >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                  </Button>
                                                </div>
                                              ))}
                                            </div>

                                            {/* Add subtask */}
                                            <div className="flex gap-2 pt-1.5 text-left">
                                              <Input
                                                placeholder="Add a new subtask (press Enter)..."
                                                className="modern-input h-10 text-xs bg-white"
                                                onKeyDown={(e) => {
                                                  if (e.key === "Enter") {
                                                    e.preventDefault();
                                                    const val = e.currentTarget.value.trim();
                                                    if (val) {
                                                      const newTasks = [...tasks];
                                                      newTasks[idx].subtasks = [...(newTasks[idx].subtasks || []), { id: randomUUID(), text: val, completed: false }];
                                                      setTasks(newTasks);
                                                      e.currentTarget.value = "";
                                                    }
                                                  }
                                                }}
                                              />
                                              <Button
                                                type="button"
                                                size="sm"
                                                className="h-10 w-10 p-0 bg-[#FF6B1A]/10 hover:bg-[#FF6B1A]/20 text-[#FF6B1A] border-none shadow-none text-xs rounded-xl flex items-center justify-center shrink-0"
                                                onClick={(e) => {
                                                  const input = e.currentTarget.previousElementSibling as HTMLInputElement;
                                                  const val = input.value.trim();
                                                  if (val) {
                                                    const newTasks = [...tasks];
                                                    newTasks[idx].subtasks = [...(newTasks[idx].subtasks || []), { id: randomUUID(), text: val, completed: false }];
                                                    setTasks(newTasks);
                                                    input.value = "";
                                                  }
                                                }}
                                              >
                                                <Plus className="h-4 w-4" />
                                              </Button>
                                            </div>
                                          </div>
                                        </div>
                                      </motion.div>
                                    )}
                                  </AnimatePresence>
                                </motion.div>
                              );
                            })
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </div>

                </div>
              </div>

              {/* Sticky Footer actions */}
              <DialogFooter className="px-6 py-4 border-t border-[#F1E8E1] dark:border-border/30 bg-white dark:bg-card flex items-center justify-end gap-4 sticky bottom-0 z-10 shrink-0 shadow-[0_-4px_15px_rgba(0,0,0,0.02)]">
                <div className="flex gap-3">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setOpen(false)}
                    className="text-muted-foreground hover:text-foreground border-transparent hover:bg-muted rounded-xl h-12 px-6 text-sm font-bold transition-all"
                  >
                    Cancel
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={() => {
                      const draft: Entry = {
                        id: editing?.id || "draft",
                        entry_date: date,
                        project_id: projectId || null,
                        sevak_seva_id: sevakSevaId || null,
                        seva_type_id: sevaId || null,
                        task: formatTasks(tasks),
                        start_time: startTime || null,
                        end_time: endTime || null,
                        total_hours: computeHours(startTime, endTime),
                        created_by: user?.id || "",
                        assigned_to: assignTo,
                        is_pinned: isPinned,
                        start_date: startDate || null,
                        end_date: endDate || null,
                        location: location || null
                      };
                      setViewEntryData(draft);
                    }}
                    className="bg-white dark:bg-card hover:bg-[#FAF9F7] dark:hover:bg-muted/30 border border-[#E6E6E6] dark:border-border/40 text-foreground rounded-xl h-12 px-6 text-sm font-bold transition-all"
                  >
                    Preview
                  </Button>
                  <Button 
                    onClick={() => {
                      if (!assignTo) {
                        setShowValidationErrors(true);
                        handleStepClick('info');
                        toast.error("Please select an assignee.");
                        return;
                      }
                      save();
                    }}
                    className="bg-[#FF6B1A] hover:bg-[#FF8B42] text-white shadow-[0_6px_20px_rgba(255,107,26,0.25)] font-bold rounded-xl h-12 px-6 text-sm active:scale-[0.98] transition-all"
                  >
                    Save Entry
                  </Button>
                </div>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent className="p-0 sm:p-0">
        <div className="p-4 sm:p-5 border-b border-border/50 bg-muted/10 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
              <Input 
                className="pl-10 h-10 bg-background border-border/60 hover:border-primary/40 focus-visible:ring-primary/20 transition-all rounded-xl shadow-sm text-sm" 
                placeholder="Search tasks, projects, or people..." 
                value={search} 
                onChange={(e) => setSearch(e.target.value)} 
              />
            </div>
            
            {(search || filterPerson !== "all" || filterProject !== "all" || filterSevakSeva !== "all" || filterSeva !== "all") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch(""); setFilterPerson("all"); setFilterProject("all"); setFilterSevakSeva("all"); setFilterSeva("all");
                  toast.success("Filters cleared");
                }}
                className="h-9 text-xs font-semibold text-destructive hover:bg-destructive/10 hover:text-destructive transition-all rounded-lg"
              >
                Clear Filters
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Select value={filterPerson} onValueChange={setFilterPerson}>
              <SelectTrigger className="h-9 w-auto min-w-[140px] bg-background border-border/60 rounded-lg text-xs font-medium hover:bg-muted/50 transition-colors">
                <SelectValue placeholder="Assignee" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">👥 All assignees</SelectItem>
                {profiles.map((p) => <SelectItem key={p.id} value={p.id}>👤 {p.display_name ?? p.username}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={filterProject} onValueChange={setFilterProject}>
              <SelectTrigger className="h-9 w-auto min-w-[140px] bg-background border-border/60 rounded-lg text-xs font-medium hover:bg-muted/50 transition-colors">
                <SelectValue placeholder="Project" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">💼 All projects</SelectItem>
                {projects.map((p) => <SelectItem key={p.id} value={p.id}>📁 {p.name}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={filterSevakSeva} onValueChange={setFilterSevakSeva}>
              <SelectTrigger className="h-9 w-auto min-w-[140px] bg-background border-border/60 rounded-lg text-xs font-medium hover:bg-muted/50 transition-colors">
                <SelectValue placeholder="Sevak Seva" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">🤝 All sevak seva</SelectItem>
                {sevakSevas.map((s) => <SelectItem key={s.id} value={s.id}>🔸 {s.name}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={filterSeva} onValueChange={setFilterSeva}>
              <SelectTrigger className="h-9 w-auto min-w-[140px] bg-background border-border/60 rounded-lg text-xs font-medium hover:bg-muted/50 transition-colors">
                <SelectValue placeholder="Seva Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">📖 All seva types</SelectItem>
                {sevas.map((s) => <SelectItem key={s.id} value={s.id}>🔹 {s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        <EntriesTable 
          data={filteredEntries}
          isAdmin={isAdmin}
          user={user}
          profilesById={profilesById}
          projectsById={projectsById}
          sevakSevasById={sevakSevasById}
          sevasById={sevasById}
          onEdit={startEdit}
          onView={setViewEntryData}
          onDelete={remove}
          onTogglePin={togglePin}
          onDuplicate={duplicateEntry}
          onToggleTaskStatus={toggleTaskStatus}
          onToggleSubtaskStatus={toggleSubtaskStatus}
        />
      </CardContent>
    </Card>

    {/* Preview Dialog */}
    <ErrorBoundary>
      <PreviewEntryDialog 
        entry={viewEntryData}
        open={!!viewEntryData}
        onOpenChange={(v) => !v && setViewEntryData(null)}
        profilesById={profilesById}
        projectsById={projectsById}
        sevakSevasById={sevakSevasById}
        sevasById={sevasById}
        onEdit={startEdit}
        onSave={(draft) => {
          if (draft.id === "draft" || editing) {
            save();
          }
          setViewEntryData(null);
        }}
      />
    </ErrorBoundary>
    </>
  );
}
