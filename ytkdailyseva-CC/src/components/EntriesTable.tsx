import { useMemo, useState } from "react";
import { 
  flexRender, 
  getCoreRowModel, 
  useReactTable, 
  ColumnDef 
} from "@tanstack/react-table";
import { format, parseISO } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Calendar, Clock, User, Briefcase, HeartHandshake, BookOpen, 
  CheckSquare, MapPin, Sparkles, Edit2, Copy, AlertCircle,
  Pin, Trash2, CheckCircle2, ChevronDown, ChevronRight,
  MoreVertical, Eye
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { parseTasks, TaskItem, SubtaskItem } from "@/lib/types";
export interface EntryRow {
  id: string;
  entry_date: string;
  project_id: string | null;
  sevak_seva_id: string | null;
  seva_type_id: string | null;
  task: string | null;
  start_time: string | null;
  end_time: string | null;
  total_hours: number | null;
  created_by: string;
  assigned_to: string;
  is_pinned?: boolean;
  start_date?: string | null;
  end_date?: string | null;
  location?: string | null;
}

type Entry = EntryRow;

interface EntriesTableProps {
  data: Entry[];
  isAdmin: boolean;
  user: any;
  profilesById: Record<string, any>;
  projectsById: Record<string, any>;
  sevakSevasById: Record<string, any>;
  sevasById: Record<string, any>;
  onEdit: (entry: Entry) => void;
  onView: (entry: Entry) => void;
  onDelete: (id: string) => void;
  onTogglePin: (entry: Entry) => void;
  onDuplicate: (entry: Entry) => void;
  onToggleTaskStatus: (entry: Entry, taskIdx: number) => void;
  onToggleSubtaskStatus: (entry: Entry, taskIdx: number, subtaskIdx: number) => void;
}

const getAvatarColor = (name: string) => {
  const colors = [
    "bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400",
    "bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400",
    "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400",
    "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400",
    "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400",
    "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-400",
    "bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-400",
    "bg-pink-100 text-pink-700 border-pink-200 dark:bg-pink-900/30 dark:text-pink-400",
  ];
  const hash = name.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return colors[hash % colors.length];
};

export function EntriesTable({
  data, isAdmin, user, profilesById, projectsById, sevakSevasById, sevasById,
  onEdit, onView, onDelete, onTogglePin, onDuplicate, onToggleTaskStatus, onToggleSubtaskStatus
}: EntriesTableProps) {
  
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});

  const toggleRow = (id: string) => {
    setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const columns = useMemo<ColumnDef<Entry>[]>(() => [
    {
      id: "srNo",
      header: "Sr. No.",
      cell: ({ row }) => (
        <span className="text-xs font-semibold text-muted-foreground/80">
          {row.index + 1}
        </span>
      ),
    },
    {
      id: "date",
      header: "Date",
      accessorFn: (row) => row.entry_date,
      cell: ({ row }) => (
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5 font-semibold text-foreground">
            <Calendar className="h-3.5 w-3.5 text-primary/75" />
            <span>{row.original.entry_date ? format(parseISO(row.original.entry_date), 'dd/MM/yyyy') : ''}</span>
          </div>
          {row.original.start_date && row.original.end_date && (
            <div className="mt-1 flex items-center gap-1.5 w-fit rounded bg-muted/60 px-2 py-1 border border-border/40 shadow-sm">
              <span className="text-[10px] font-semibold text-muted-foreground/90">{format(parseISO(row.original.start_date), 'dd/MM/yyyy')}</span>
              <span className="text-[9px] text-muted-foreground/40 font-bold uppercase mx-0.5">to</span>
              <span className="text-[10px] font-semibold text-muted-foreground/90">{format(parseISO(row.original.end_date), 'dd/MM/yyyy')}</span>
            </div>
          )}
        </div>
      ),
    },
    {
      id: "assignee",
      header: "Assignee",
      accessorFn: (row) => row.assigned_to,
      cell: ({ row }) => {
        const name = profilesById[row.original.assigned_to]?.display_name ?? profilesById[row.original.assigned_to]?.username ?? "Unknown";
        const initials = name.slice(0, 2).toUpperCase();
        return (
          <div className="flex items-center gap-2.5">
            <div className={cn("h-8 w-8 rounded-full border flex items-center justify-center text-xs font-bold shadow-sm", getAvatarColor(name))}>
              {initials}
            </div>
            <div className="flex flex-col">
              <span className="font-semibold text-foreground/90 truncate max-w-[120px] text-sm">{name}</span>
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">{profilesById[row.original.assigned_to]?.parent_user_id === user?.id ? "Sub-user" : "User"}</span>
            </div>
          </div>
        );
      },
    },
    {
      id: "details",
      header: "Project & Seva",
      cell: ({ row }) => {
        const e = row.original;
        return (
          <div className="flex flex-col gap-1.5">
            {e.project_id && (
              <div className="flex items-center gap-1.5">
                <Briefcase className="h-3.5 w-3.5 text-primary/60" />
                <span className="font-semibold text-foreground/90 text-xs truncate max-w-[150px]">{projectsById[e.project_id]?.name}</span>
              </div>
            )}
            <div className="flex items-center gap-1.5 flex-wrap">
              {e.sevak_seva_id && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/30 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400 ring-1 ring-inset ring-amber-700/20 max-w-[120px] truncate">
                  {sevakSevasById[e.sevak_seva_id]?.name}
                </span>
              )}
              {e.seva_type_id && (
                <span className="inline-flex items-center rounded-md bg-blue-50 dark:bg-blue-950/30 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-blue-400 ring-1 ring-inset ring-blue-700/20 max-w-[120px] truncate">
                  {sevasById[e.seva_type_id]?.name}
                </span>
              )}
            </div>
          </div>
        );
      }
    },
    {
      id: "tasks",
      header: "Task Checklist",
      cell: ({ row }) => {
        const e = row.original;
        const parsed = parseTasks(e.task);
        const canEdit = isAdmin || e.created_by === user?.id || e.assigned_to === user?.id || (profilesById[e.created_by]?.parent_user_id === user?.id);
        
        if (parsed.length === 0) {
          return <span className="text-muted-foreground/50 italic text-xs">No tasks logged</span>;
        }

        const totalTasks = parsed.length;
        const completedTasks = parsed.filter(t => t.completed).length;
        const progress = Math.round((completedTasks / totalTasks) * 100);
        const isExpanded = expandedRows[e.id];

        return (
          <div className="w-full max-w-md">
            <div 
              className="flex items-center justify-between cursor-pointer group hover:bg-muted/50 p-2 rounded-lg transition-colors border border-transparent hover:border-border/50"
              onClick={() => toggleRow(e.id)}
            >
              <div className="flex flex-col gap-1.5 w-full pr-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground/80 flex items-center gap-1.5">
                    <CheckSquare className="h-3.5 w-3.5 text-primary" />
                    {completedTasks} of {totalTasks} Tasks Completed
                  </span>
                  {isExpanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                </div>
                <Progress value={progress} className="h-1.5 w-full bg-muted" />
              </div>
            </div>

            <AnimatePresence>
              {isExpanded && (
                <motion.div 
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="p-2 space-y-2.5 mt-1 border-l-2 border-primary/20 ml-2">
                    {parsed.map((t, idx) => (
                      <div key={t.id || idx} className="space-y-1.5 bg-background p-2.5 rounded-lg border border-border/40 shadow-sm">
                        <div className="flex items-start gap-2.5">
                          <Checkbox
                            checked={t.completed}
                            disabled={!canEdit}
                            onCheckedChange={() => onToggleTaskStatus(e, idx)}
                            className="mt-0.5 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                          />
                          <div className="flex flex-col min-w-0 flex-1 gap-1.5">
                            <span className={cn("text-sm font-medium leading-tight", t.completed ? "line-through text-muted-foreground" : "text-foreground")}>
                              {t.text}
                            </span>
                            
                            {/* Badges row */}
                            <div className="flex flex-wrap items-center gap-1.5">
                              {t.priority && (
                                <span className={cn(
                                  "text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wide border",
                                  t.priority === "high" && "bg-orange-50 text-orange-600 border-orange-200 dark:bg-orange-950/30 dark:text-orange-400 dark:border-orange-900/50",
                                  t.priority === "medium" && "bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-900/50",
                                  t.priority === "low" && "bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-900/50"
                                )}>
                                  {t.priority}
                                </span>
                              )}
                              {t.location && (
                                <span className="text-[10px] flex items-center gap-1 bg-muted px-1.5 py-0.5 rounded border border-border/50 text-muted-foreground font-medium">
                                  <MapPin className="h-3 w-3" /> {t.location}
                                </span>
                              )}
                            </div>

                            {/* Requirement / Issue Faced — dedicated section */}
                            {t.req_issue && (
                              <div className="mt-1 flex items-start gap-1.5 bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-400 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/40 text-xs leading-relaxed">
                                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-red-500" />
                                <div className="flex flex-col gap-0.5 min-w-0">
                                  <span className="text-[9px] font-bold uppercase tracking-wider text-red-500 dark:text-red-400">Requirement / Issue</span>
                                  <span className="font-medium whitespace-pre-wrap break-words">{t.req_issue}</span>
                                </div>
                              </div>
                            )}

                            {/* Dates row */}
                            {(() => {
                              const startParts = [t.start_date ? format(parseISO(t.start_date), 'dd/MM/yyyy') : '', t.start_time].filter(Boolean);
                              const endParts = [t.end_date ? format(parseISO(t.end_date), 'dd/MM/yyyy') : '', t.end_time].filter(Boolean);
                              const startStr = startParts.join(" ");
                              const endStr = endParts.join(" ");
                              const hasWorkEntries = t.work_entries && t.work_entries.length > 0;
                              if (!hasWorkEntries && !t.work_date && !startStr && !endStr) return null;
                              return (
                                <div className="text-[10px] text-muted-foreground font-medium flex flex-wrap items-center gap-2 mt-0.5">
                                  {hasWorkEntries ? (
                                    t.work_entries!.map((we, index) => {
                                      let timeStr = "";
                                      if (we.start_time && we.end_time) {
                                        timeStr = ` (${we.start_time}-${we.end_time})`;
                                      } else if (we.start_time) {
                                        timeStr = ` (${we.start_time})`;
                                      }
                                      return (
                                        <span key={index} className="flex items-center gap-1 border border-border/50 bg-muted/30 px-1.5 py-0.5 rounded-md text-primary/80">
                                          <Clock className="h-3 w-3" /> Work: {we.date ? format(parseISO(we.date), 'dd/MM/yyyy') : ''}{timeStr}
                                        </span>
                                      );
                                    })
                                  ) : t.work_date ? (
                                    <span className="flex items-center gap-1 border border-border/50 bg-muted/30 px-1.5 py-0.5 rounded-md text-primary/80">
                                      <Clock className="h-3 w-3" /> Work: {format(parseISO(t.work_date), 'dd/MM/yyyy')}
                                    </span>
                                  ) : null}
                                  {(startStr || endStr) && (
                                    <span className="flex items-center gap-1 border border-border/50 bg-muted/30 px-1.5 py-0.5 rounded-md">
                                      <Calendar className="h-3 w-3" /> {startStr || "—"} to {endStr || "—"}
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        </div>

                        {/* Subtasks */}
                        {t.subtasks && t.subtasks.length > 0 && (
                          <div className="pl-6 space-y-1.5 mt-1.5">
                            {t.subtasks.map((st, sidx) => (
                              <div key={st.id || sidx} className="flex items-center gap-2 text-xs group/subtask">
                                <Checkbox
                                  checked={st.completed}
                                  disabled={!canEdit}
                                  onCheckedChange={() => onToggleSubtaskStatus(e, idx, sidx)}
                                  className="h-3.5 w-3.5 border-muted-foreground/35 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                                />
                                <span className={cn("flex-1", st.completed ? "line-through text-muted-foreground" : "text-muted-foreground/90 font-medium")}>
                                  {st.text}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      }
    },
    {
      id: "hours",
      header: "Hours",
      cell: ({ row }) => {
        const e = row.original;
        return (
          <div className="flex flex-col gap-1.5">
            {e.total_hours != null ? (
              <span className="inline-flex items-center gap-1.5 w-fit rounded-full bg-emerald-50 dark:bg-emerald-950/30 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-400 ring-1 ring-inset ring-emerald-600/20 shadow-sm">
                <Clock className="h-3.5 w-3.5" />
                {e.total_hours}h
              </span>
            ) : <span className="text-muted-foreground/40">—</span>}
            
            {(e.start_time || e.end_time) && (
              <div className="text-[10px] text-muted-foreground font-medium flex items-center gap-1 bg-muted/40 w-fit px-1.5 py-0.5 rounded border border-border/50">
                <span>{e.start_time || "—"}</span>
                <span className="text-muted-foreground/40 font-bold uppercase mx-0.5">to</span>
                <span>{e.end_time || "—"}</span>
              </div>
            )}
          </div>
        );
      }
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => {
        const e = row.original;
        const canEdit = isAdmin || e.created_by === user?.id || e.assigned_to === user?.id || (profilesById[e.created_by]?.parent_user_id === user?.id);
        
        return (
          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity focus-within:opacity-100">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30" onClick={() => onTogglePin(e)}>
                    <Pin className={cn("h-4 w-4", e.is_pinned && "fill-amber-500 text-amber-500")} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Pin Entry</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/10" onClick={() => onDuplicate(e)}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Duplicate Entry</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/30" onClick={(event) => { event.preventDefault(); event.stopPropagation(); onView(e); }}>
                    <Eye className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Preview Entry</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            {canEdit && (
              <>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/30" onClick={() => onEdit(e)}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Edit Entry</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
                
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10" onClick={() => onDelete(e.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Delete Entry</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </>
            )}
          </div>
        );
      }
    }
  ], [profilesById, projectsById, sevakSevasById, sevasById, isAdmin, user, expandedRows]);

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-card rounded-2xl border border-dashed border-border/60">
        <div className="h-16 w-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-4">
          <BookOpen className="h-8 w-8" />
        </div>
        <h3 className="text-lg font-bold text-foreground">No records found</h3>
        <p className="text-sm text-muted-foreground max-w-[250px] mt-1">
          Get started by creating a new entry or adjust your filters.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full bg-card rounded-2xl border border-border/50 shadow-sm overflow-hidden">
      <div className="overflow-x-auto w-full">
        <table className="w-full text-left border-collapse">
          <thead>
            {table.getHeaderGroups().map(headerGroup => (
              <tr key={headerGroup.id} className="border-b border-border/50 bg-muted/30">
                {headerGroup.headers.map(header => (
                  <th key={header.id} className="px-5 py-3.5 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map(row => (
              <tr 
                key={row.id} 
                className={cn(
                  "group transition-all hover:bg-accent/30 border-b border-border/40 last:border-0",
                  row.original.is_pinned ? "bg-amber-50/40 dark:bg-amber-950/10" : ""
                )}
              >
                {row.getVisibleCells().map(cell => (
                  <td key={cell.id} className="px-5 py-4 align-top">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
