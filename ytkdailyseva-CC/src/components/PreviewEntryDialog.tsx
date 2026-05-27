import React, { useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { 
  Calendar, Clock, User, Briefcase, HeartHandshake, BookOpen, 
  MapPin, CheckCircle2, Circle, AlertCircle, Sparkles, ChevronDown, ChevronUp, GripVertical, FileText, CheckSquare
} from "lucide-react";
import { Entry, Profile, Project, SevakSeva, Seva, TaskItem, parseTasks } from "@/lib/types";
import { format, parseISO } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";

interface PreviewEntryDialogProps {
  entry: Entry | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profilesById: Record<string, Profile>;
  projectsById: Record<string, Project>;
  sevakSevasById: Record<string, SevakSeva>;
  sevasById: Record<string, Seva>;
  onEdit: (entry: Entry) => void;
  onSave?: (entry: Entry) => void;
}

export function PreviewEntryDialog({
  entry, open, onOpenChange, profilesById, projectsById, sevakSevasById, sevasById, onEdit, onSave
}: PreviewEntryDialogProps) {
  
  const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({});

  const tasks = React.useMemo(() => {
    if (!entry) return [];
    return parseTasks(entry.task);
  }, [entry?.task]);

  if (!entry) return null;

  const assignee = profilesById[entry.assigned_to]?.display_name ?? profilesById[entry.assigned_to]?.username ?? "Unknown";
  const project = projectsById[entry.project_id ?? ""]?.name || "—";
  const sevakSeva = sevakSevasById[entry.sevak_seva_id ?? ""]?.name || "—";
  const sevaType = sevasById[entry.seva_type_id ?? ""]?.name || "—";
  
  const totalCompletedTasks = tasks.filter(t => t.completed).length;
  const taskProgress = tasks.length > 0 ? (totalCompletedTasks / tasks.length) * 100 : 0;

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return "—";
    try {
      return format(parseISO(dateStr), "MMM d, yyyy");
    } catch {
      return dateStr;
    }
  };

  const toggleTask = (taskId: string) => {
    setExpandedTasks(prev => ({ ...prev, [taskId]: !prev[taskId] }));
  };

  const PriorityBadge = ({ priority }: { priority?: string }) => {
    if (!priority) return null;
    const colors: Record<string, string> = {
      high: "bg-red-100 text-red-700 border-red-200",
      medium: "bg-amber-100 text-amber-700 border-amber-200",
      low: "bg-blue-100 text-blue-700 border-blue-200"
    };
    const colorClass = colors[priority.toLowerCase()] || "bg-gray-100 text-gray-700 border-gray-200";
    return (
      <span className={cn("text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border shadow-sm", colorClass)}>
        {priority}
      </span>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[1000px] w-[95vw] h-[90vh] flex flex-col p-0 overflow-hidden bg-[#FAF7F2] dark:bg-background border-[#e8dfce] dark:border-border/30 shadow-2xl rounded-[24px]">
        
        {/* HEADER */}
        <DialogHeader className="px-8 py-6 border-b border-[#ebdcb8] dark:border-border/30 bg-white/40 dark:bg-card/40 backdrop-blur-md shrink-0 flex flex-col gap-2 z-10 sticky top-0">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-full bg-[#FF7A1A]/10 flex items-center justify-center shrink-0 border border-[#FF7A1A]/20">
              <FileText className="h-6 w-6 text-[#FF7A1A]" />
            </div>
            <div>
              <DialogTitle className="text-2xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">Preview Seva Entry</DialogTitle>
              <p className="text-sm text-gray-500 dark:text-gray-400 font-medium mt-0.5">
                Review all seva information, task timelines, and work activity before saving.
              </p>
            </div>
          </div>
        </DialogHeader>

        {/* BODY (Two Column) */}
        <div className="flex-1 overflow-y-auto px-8 py-8 custom-scrollbar">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* LEFT COLUMN: Entry Details */}
            <div className="lg:col-span-4 space-y-6">
              
              {/* Card 1: Entry Info */}
              <div className="bg-white dark:bg-card rounded-2xl p-5 shadow-sm border border-[#f0e6d2] dark:border-border/30 hover:shadow-md hover:border-[#FF7A1A]/30 transition-all duration-300">
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#FF7A1A] mb-4 flex items-center gap-2">
                  <BookOpen className="h-4 w-4" /> Entry Details
                </h3>
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <Calendar className="h-4 w-4 text-gray-400 mt-0.5" />
                    <div>
                      <div className="text-[10px] uppercase font-bold text-gray-400">Log Date</div>
                      <div className="text-sm font-semibold text-gray-800 dark:text-gray-200">{formatDate(entry.entry_date)}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <User className="h-4 w-4 text-gray-400 mt-0.5" />
                    <div>
                      <div className="text-[10px] uppercase font-bold text-gray-400">Assign To</div>
                      <div className="text-sm font-semibold text-gray-800 dark:text-gray-200">{assignee}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Briefcase className="h-4 w-4 text-gray-400 mt-0.5" />
                    <div>
                      <div className="text-[10px] uppercase font-bold text-gray-400">Project</div>
                      <div className="text-sm font-semibold text-gray-800 dark:text-gray-200">{project}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <HeartHandshake className="h-4 w-4 text-gray-400 mt-0.5" />
                    <div>
                      <div className="text-[10px] uppercase font-bold text-gray-400">Sevak Seva</div>
                      <div className="text-sm font-semibold text-gray-800 dark:text-gray-200">{sevakSeva}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <BookOpen className="h-4 w-4 text-gray-400 mt-0.5" />
                    <div>
                      <div className="text-[10px] uppercase font-bold text-gray-400">Seva Type</div>
                      <div className="text-sm font-semibold text-gray-800 dark:text-gray-200">{sevaType}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <MapPin className="h-4 w-4 text-gray-400 mt-0.5" />
                    <div>
                      <div className="text-[10px] uppercase font-bold text-gray-400">Location</div>
                      <div className="text-sm font-semibold text-gray-800 dark:text-gray-200">{entry.location || "—"}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 2: Time Tracking */}
              <div className="bg-white dark:bg-card rounded-2xl p-5 shadow-sm border border-[#f0e6d2] dark:border-border/30 hover:shadow-md hover:border-[#FF7A1A]/30 transition-all duration-300">
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#FF7A1A] mb-4 flex items-center gap-2">
                  <Clock className="h-4 w-4" /> Time Tracking
                </h3>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-[10px] uppercase font-bold text-gray-400">Start Date</div>
                      <div className="text-sm font-semibold text-gray-800 dark:text-gray-200">{formatDate(entry.start_date)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-bold text-gray-400">End Date</div>
                      <div className="text-sm font-semibold text-gray-800 dark:text-gray-200">{formatDate(entry.end_date)}</div>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-gray-100 dark:border-border/10 flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-500">Total Duration</span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF7A1A]/10 text-[#FF7A1A] font-bold text-sm shadow-sm ring-1 ring-inset ring-[#FF7A1A]/20">
                      <Clock className="h-4 w-4" /> {entry.total_hours != null ? `${entry.total_hours}h` : "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 3: Analytics */}
              <div className="bg-white dark:bg-card rounded-2xl p-5 shadow-sm border border-[#f0e6d2] dark:border-border/30 hover:shadow-md hover:border-[#FF7A1A]/30 transition-all duration-300">
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#FF7A1A] mb-4 flex items-center gap-2">
                  <Sparkles className="h-4 w-4" /> Analytics Overview
                </h3>
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-gray-500 mb-2">
                      <span>Task Completion</span>
                      <span className="text-[#FF7A1A]">{totalCompletedTasks} / {tasks.length} Tasks</span>
                    </div>
                    <Progress value={taskProgress} className="h-2 bg-gray-100 dark:bg-muted [&>div]:bg-[#FF7A1A]" />
                  </div>
                </div>
              </div>

            </div>

            {/* RIGHT COLUMN: Tasks & Subtasks Preview */}
            <div className="lg:col-span-8 space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-widest text-gray-500 mb-4 px-1">Task Checklist</h3>
              
              {tasks.length === 0 ? (
                <div className="bg-white dark:bg-card border border-dashed border-[#d5cbb8] dark:border-border/30 rounded-2xl p-10 flex flex-col items-center justify-center text-center">
                  <div className="h-16 w-16 bg-[#FAF7F2] dark:bg-background rounded-full flex items-center justify-center mb-4 text-gray-400">
                    <CheckSquare className="h-8 w-8" />
                  </div>
                  <h4 className="text-lg font-bold text-gray-700 dark:text-gray-200">No tasks provided</h4>
                  <p className="text-sm text-gray-500 mt-2 max-w-sm">This entry does not contain a detailed task checklist.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {tasks.map((task) => {
                    const isExpanded = expandedTasks[task.id] || false;
                    const hasSubtasks = task.subtasks && task.subtasks.length > 0;
                    const hasDetails = task.start_date || task.end_date || task.priority || task.req_issue || task.location || (task.work_entries && task.work_entries.length > 0);
                    const canExpand = hasSubtasks || hasDetails;

                    return (
                      <motion.div 
                        key={task.id}
                        initial={false}
                        className={cn(
                          "bg-white dark:bg-card rounded-2xl border transition-all duration-200 overflow-hidden shadow-sm",
                          isExpanded ? "border-[#FF7A1A]/30 shadow-md ring-1 ring-[#FF7A1A]/10" : "border-[#f0e6d2] dark:border-border/30 hover:border-[#FF7A1A]/20 hover:shadow-md"
                        )}
                      >
                        {/* Task Header row */}
                        <div 
                          className={cn("p-4 flex items-start gap-3", canExpand && "cursor-pointer group")}
                          onClick={() => canExpand && toggleTask(task.id)}
                        >
                          {/* Drag handle visual */}
                          <div className="mt-1 cursor-not-allowed opacity-40">
                            <GripVertical className="h-4 w-4 text-gray-400" />
                          </div>
                          
                          {/* Checkbox visual */}
                          <div className="mt-0.5 cursor-not-allowed">
                            {task.completed ? (
                              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                            ) : (
                              <Circle className="h-5 w-5 text-gray-300" />
                            )}
                          </div>
                          
                          {/* Task Text */}
                          <div className="flex-1">
                            <span className={cn(
                              "text-sm font-semibold transition-all",
                              task.completed ? "text-gray-400 line-through decoration-gray-300" : "text-gray-800"
                            )}>
                              {task.text}
                            </span>
                          </div>
                          
                          {/* Priority / Badges */}
                          <div className="flex items-center gap-2">
                            <PriorityBadge priority={task.priority} />
                            {canExpand && (
                              <div className="p-1 rounded-full bg-gray-50 text-gray-400 group-hover:bg-[#FF7A1A]/10 group-hover:text-[#FF7A1A] transition-colors">
                                {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Expanded Details */}
                        <AnimatePresence>
                          {isExpanded && canExpand && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="overflow-hidden"
                            >
                              <div className="px-5 pb-5 pt-1 ml-10 border-t border-gray-100 dark:border-border/10 bg-[#FAF7F2]/50 dark:bg-card/30">
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                                  {/* Start / End Date */}
                                  {(task.start_date || task.end_date) && (
                                    <div className="space-y-1">
                                      <div className="text-[10px] uppercase font-bold text-gray-500 flex items-center gap-1.5"><Calendar className="h-3 w-3"/> Timeline</div>
                                      <div className="text-xs font-semibold text-gray-800 dark:text-gray-200 bg-white dark:bg-background border dark:border-border/40 px-2 py-1.5 rounded-lg shadow-sm w-fit">
                                        {formatDate(task.start_date)} <span className="text-gray-400 font-normal mx-1">to</span> {formatDate(task.end_date)}
                                      </div>
                                    </div>
                                  )}

                                  {/* Req / Issue */}
                                  {task.req_issue && (
                                    <div className="space-y-1 md:col-span-2">
                                      <div className="text-[10px] uppercase font-bold text-red-500 flex items-center gap-1.5"><AlertCircle className="h-3 w-3"/> Req / Issue Faced</div>
                                      <div className="text-sm text-red-700 dark:text-red-450 bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30 px-3 py-2 rounded-lg shadow-sm">
                                        {task.req_issue}
                                      </div>
                                    </div>
                                  )}
                                  
                                  {/* Task Location */}
                                  {task.location && (
                                    <div className="space-y-1 md:col-span-2">
                                      <div className="text-[10px] uppercase font-bold text-gray-500 flex items-center gap-1.5"><MapPin className="h-3 w-3"/> Task Location</div>
                                      <div className="text-xs font-semibold text-gray-800 dark:text-gray-200 bg-white dark:bg-background border dark:border-border/40 px-2 py-1.5 rounded-lg shadow-sm w-fit">
                                        {task.location}
                                      </div>
                                    </div>
                                  )}
                                </div>

                                {/* Work Dates Timeline */}
                                {task.work_entries && task.work_entries.length > 0 && (
                                  <div className="mt-5">
                                    <div className="text-[10px] uppercase font-bold text-gray-500 flex items-center gap-1.5 mb-2"><Clock className="h-3 w-3"/> Work Activity</div>
                                    <div className="space-y-2 relative before:absolute before:inset-y-0 before:left-3 before:w-px before:bg-gray-200 dark:before:bg-border/20 ml-1">
                                      {task.work_entries.map((we, idx) => (
                                        <div key={idx} className="relative flex items-center gap-3 pl-8">
                                          <div className="absolute left-2 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-[#FF7A1A] ring-4 ring-[#FAF7F2] dark:ring-background"></div>
                                          <div className="flex items-center gap-2 bg-white dark:bg-background border dark:border-border/40 shadow-sm px-3 py-1.5 rounded-lg text-xs">
                                            <span className="font-bold text-gray-800 dark:text-gray-200">{formatDate(we.date)}</span>
                                            {(we.start_time || we.end_time) && (
                                              <>
                                                <span className="text-gray-300 dark:text-gray-600">|</span>
                                                <span className="text-gray-600 dark:text-gray-300 font-medium">{we.start_time || "—"} to {we.end_time || "—"}</span>
                                              </>
                                            )}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Subtasks Checklist */}
                                {hasSubtasks && (
                                  <div className="mt-5">
                                    <div className="text-[10px] uppercase font-bold text-gray-500 flex items-center gap-1.5 mb-2"><CheckSquare className="h-3 w-3"/> Subtasks</div>
                                    <div className="space-y-2 bg-white dark:bg-background p-3 rounded-xl border dark:border-border/40 shadow-sm">
                                      {task.subtasks!.map(st => (
                                        <div key={st.id} className="flex items-start gap-2.5 p-1.5 rounded-lg hover:bg-gray-50 dark:hover:bg-muted/30 transition-colors">
                                          <div className="mt-0.5 cursor-not-allowed">
                                            {st.completed ? (
                                              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                            ) : (
                                              <Circle className="h-4 w-4 text-gray-300" />
                                            )}
                                          </div>
                                          <span className={cn(
                                            "text-sm font-medium transition-all",
                                            st.completed ? "text-gray-400 line-through decoration-gray-300" : "text-gray-700 dark:text-gray-300"
                                          )}>
                                            {st.text}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
            
          </div>
        </div>

        {/* FOOTER */}
        <DialogFooter className="px-8 py-4 border-t border-[#ebdcb8] dark:border-border/30 bg-white/60 dark:bg-card/60 backdrop-blur-md shrink-0 flex items-center justify-end gap-3 z-10 sticky bottom-0">
          <Button 
            variant="outline" 
            onClick={() => onOpenChange(false)}
            className="rounded-xl border-gray-200 dark:border-border/50 hover:bg-gray-50 dark:hover:bg-muted/30 text-gray-700 dark:text-gray-200 font-semibold"
          >
            Cancel
          </Button>
          <Button 
            variant="outline" 
            onClick={() => {
              onOpenChange(false);
              onEdit(entry);
            }}
            className="rounded-xl border-[#FF7A1A]/20 text-[#FF7A1A] hover:bg-[#FF7A1A]/5 dark:hover:bg-[#FF7A1A]/10 font-semibold"
          >
            Edit Entry
          </Button>
          <Button 
            onClick={() => {
              if (onSave) {
                onSave(entry);
              } else {
                onOpenChange(false);
              }
            }}
            className="rounded-xl bg-gradient-to-r from-[#FF7A1A] to-[#ff9142] hover:from-[#ff6b00] hover:to-[#FF7A1A] text-white shadow-md font-semibold border-none"
          >
            Save Entry
          </Button>
        </DialogFooter>

        {/* Global Modal styling Overrides for this component */}
        <style dangerouslySetInnerHTML={{__html: `
          .custom-scrollbar::-webkit-scrollbar { width: 6px; }
          .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
          .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #e2d7c1; border-radius: 10px; }
          .custom-scrollbar::-webkit-scrollbar-thumb:hover { background-color: #d1c4a9; }
          .dark .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #444; }
          .dark .custom-scrollbar::-webkit-scrollbar-thumb:hover { background-color: #555; }
        `}} />
      </DialogContent>
    </Dialog>
  );
}
