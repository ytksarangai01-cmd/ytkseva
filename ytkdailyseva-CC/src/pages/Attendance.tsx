import { useEffect, useMemo, useState } from "react";
import { dbInsert, dbSelect, dbUpdate } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Clock,
  Coffee,
  Play,
  Square,
  CheckCircle,
  AlertCircle,
  Ban,
  Search,
  Download,
  ChevronLeft,
  ChevronRight,
  Activity,
  Calendar,
  Award,
  Sparkles,
  User,
  MapPin,
  X,
  ClipboardList,
  Filter
} from "lucide-react";
import { toast } from "sonner";
import { useSyncReload } from "@/context/SyncContext";
import { Attendance, BreakItem, Profile, parseTasks } from "@/lib/types";
import * as XLSX from "xlsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { AttendanceCardSkeleton, PresenceCardSkeleton, TableSkeleton } from "@/components/SkeletonLoader";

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

const getPresenceStatusConfig = (status: "working" | "on_break" | "offline") => {
  switch (status) {
    case "working":
      return {
        label: "Working",
        badgeClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200/50 dark:border-emerald-900/30",
        dotColor: "bg-emerald-500",
        barColor: "bg-emerald-500",
        shouldPulse: true
      };
    case "on_break":
      return {
        label: "On Break",
        badgeClass: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-200/50 dark:border-amber-900/30",
        dotColor: "bg-amber-500",
        barColor: "bg-amber-500",
        shouldPulse: true
      };
    case "offline":
    default:
      return {
        label: "Offline",
        badgeClass: "bg-slate-500/10 text-slate-700 dark:text-slate-400 border-slate-200/50 dark:border-slate-800/30",
        dotColor: "bg-slate-400",
        barColor: "bg-slate-400",
        shouldPulse: false
      };
  }
};

export default function AttendancePage() {
  const { profile, roles, user } = useAuth();
  const isAdmin = roles.includes("admin");
  const isUser = roles.includes("user");
  const showPresenceDirectory = isAdmin || isUser;
  const showVolunteerFilter = isAdmin || isUser;

  // Attendance System State
  const [todayAttendance, setTodayAttendance] = useState<Attendance | null>(null);
  const [attendanceHistory, setAttendanceHistory] = useState<Attendance[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [entries, setEntries] = useState<any[]>([]);
  const [selectedVolunteerId, setSelectedVolunteerId] = useState<string>("all");
  const [loadingAttendance, setLoadingAttendance] = useState(true);
  const [nowDate, setNowDate] = useState(new Date());

  // Attendance History search & filters
  const [attSearch, setAttSearch] = useState("");
  const [attFromDate, setAttFromDate] = useState("");
  const [attToDate, setAttToDate] = useState("");
  const [attPage, setAttPage] = useState(1);
  const attPageSize = 10; // larger size for dedicated page

  // Live Presence Directory Filters
  const [presenceFilter, setPresenceFilter] = useState<string>("all");
  const [presenceSearch, setPresenceSearch] = useState<string>("");
  const [presenceDeptFilter, setPresenceDeptFilter] = useState<string>("all");
  const [presencePcFilter, setPresencePcFilter] = useState<string>("all");
  const [selectedPresenceUser, setSelectedPresenceUser] = useState<any | null>(null);

  const getLocalYYYYMMDD = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const loadAttendance = async () => {
    if (!user) return;
    try {
      const todayStr = getLocalYYYYMMDD();
      
      const todayRows = await dbSelect<Attendance>("attendance", {
        eq: { user_id: user.id, date: todayStr },
      });
      setTodayAttendance(todayRows[0] ?? null);

      const profilesData = await dbSelect<Profile>("profiles");
      setProfiles(profilesData);

      const historyData = await dbSelect<Attendance>("attendance", {
        order: "date",
        order_dir: "desc",
      });
      setAttendanceHistory(historyData);

      const entriesData = await dbSelect<Record<string, unknown>>("entries", {
        order: "entry_date",
        order_dir: "desc",
      });
      setEntries(entriesData);
    } catch (err) {
      console.error("Error loading attendance:", err);
      toast.error("An unexpected error occurred while loading attendance.");
    } finally {
      setLoadingAttendance(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    loadAttendance();
  }, [user]);
  useSyncReload(() => {
    if (user) loadAttendance();
  }, [user]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowDate(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handlePunchIn = async () => {
    if (!user) return;
    const dateStr = getLocalYYYYMMDD();
    const nowStr = new Date().toISOString();
    
    const payload = {
      user_id: user.id,
      date: dateStr,
      status: "working",
      punch_in: nowStr,
      breaks: [],
      total_break_minutes: 0,
      worked_hours: 0
    };

    try {
      await dbInsert("attendance", payload);
      toast.success("Successfully punched in! Have a great day.");
      loadAttendance();
    } catch (e: unknown) {
      toast.error(`Punch in failed: ${e instanceof Error ? e.message : "Error"}`);
    }
  };

  const handleStartBreak = async () => {
    if (!user || !todayAttendance) return;
    const nowStr = new Date().toISOString();
    const newBreaks = [...(todayAttendance.breaks || []), { start: nowStr, end: null }];

    try {
      await dbUpdate("attendance", todayAttendance.id, { status: "on_break", breaks: newBreaks });
      toast.success("Break started.");
      loadAttendance();
    } catch (e: unknown) {
      toast.error(`Failed to start break: ${e instanceof Error ? e.message : "Error"}`);
    }
  };

  const handleEndBreak = async () => {
    if (!user || !todayAttendance) return;
    const nowStr = new Date().toISOString();
    
    const newBreaks = (todayAttendance.breaks || []).map((b) => {
      if (b.end === null) {
        return { ...b, end: nowStr };
      }
      return b;
    });

    let breakMs = 0;
    newBreaks.forEach((b) => {
      if (b.start && b.end) {
        breakMs += Math.max(0, new Date(b.end).getTime() - new Date(b.start).getTime());
      }
    });
    const totalBreakMin = Math.round(breakMs / (1000 * 60));

    try {
      await dbUpdate("attendance", todayAttendance.id, {
        status: "working",
        breaks: newBreaks,
        total_break_minutes: totalBreakMin,
      });
      toast.success("Break ended. Resuming work.");
      loadAttendance();
    } catch (e: unknown) {
      toast.error(`Failed to end break: ${e instanceof Error ? e.message : "Error"}`);
    }
  };

  const handlePunchOut = async () => {
    if (!user || !todayAttendance) return;
    const nowStr = new Date().toISOString();
    
    const punchInTime = new Date(todayAttendance.punch_in!).getTime();
    const punchOutTime = new Date(nowStr).getTime();
    
    const grossMs = Math.max(0, punchOutTime - punchInTime);
    const grossHours = grossMs / (1000 * 60 * 60);
    
    let breakMs = 0;
    (todayAttendance.breaks || []).forEach((b) => {
      const start = new Date(b.start).getTime();
      const end = b.end ? new Date(b.end).getTime() : nowStr;
      breakMs += Math.max(0, end - start);
    });
    const breakHours = breakMs / (1000 * 60 * 60);
    const finalWorkedHours = Math.max(0, grossHours - breakHours);
    const roundedWorkedHours = Math.round(finalWorkedHours * 100) / 100;

    try {
      await dbUpdate("attendance", todayAttendance.id, {
        status: "finished",
        punch_out: nowStr,
        worked_hours: roundedWorkedHours,
      });
      toast.success("Punched out successfully. Thank you for your seva today!");
      loadAttendance();
    } catch (e: unknown) {
      toast.error(`Punch out failed: ${e instanceof Error ? e.message : "Error"}`);
    }
  };

  const liveStats = useMemo(() => {
    if (!todayAttendance || !todayAttendance.punch_in) {
      return { grossHours: 0, breakMinutes: 0, netHours: 0 };
    }
    
    const punchInTime = new Date(todayAttendance.punch_in).getTime();
    const punchOutTime = todayAttendance.punch_out 
      ? new Date(todayAttendance.punch_out).getTime() 
      : nowDate.getTime();
      
    const grossMs = Math.max(0, punchOutTime - punchInTime);
    const grossHours = grossMs / (1000 * 60 * 60);
    
    let breakMs = 0;
    (todayAttendance.breaks || []).forEach((b) => {
      const start = new Date(b.start).getTime();
      const end = b.end ? new Date(b.end).getTime() : nowDate.getTime();
      breakMs += Math.max(0, end - start);
    });
    
    const breakMinutes = breakMs / (1000 * 60);
    const breakHours = breakMs / (1000 * 60 * 60);
    const netHours = Math.max(0, grossHours - breakHours);
    
    return {
      grossHours,
      breakMinutes,
      netHours
    };
  }, [todayAttendance, nowDate]);

  const isLate = (punchInStr: string | null) => {
    if (!punchInStr) return false;
    const d = new Date(punchInStr);
    const hours = d.getHours();
    const minutes = d.getMinutes();
    return (hours > 9) || (hours === 9 && minutes > 0);
  };

  const profilesById = useMemo(() => {
    return Object.fromEntries(profiles.map((p) => [p.id, p]));
  }, [profiles]);

  const presenceList = useMemo(() => {
    const todayStr = getLocalYYYYMMDD();
    
    const visibleProfiles = profiles.filter((p) => {
      if (p.id === user?.id) return false;
      if (isAdmin) return true;
      if (isUser) {
        return p.parent_user_id === user?.id;
      }
      return p.id === user?.id;
    });

    return visibleProfiles.map((p) => {
      // Find today's log for this user
      const log = attendanceHistory.find(
        (a) => a.user_id === p.id && a.date === todayStr
      );

      let presenceStatus: "working" | "on_break" | "offline" = "offline";
      let loginTime: string | null = null;
      let durationStr = "";

      if (log) {
        loginTime = log.punch_in;
        
        if (log.status === "on_break") {
          presenceStatus = "on_break";
        } else if (log.status === "working") {
          presenceStatus = "working";
        } else {
          presenceStatus = "offline";
        }

        // Calculate login duration
        if (log.punch_in && log.status !== "absent") {
          const punchInTime = new Date(log.punch_in).getTime();
          const punchOutTime = log.punch_out ? new Date(log.punch_out).getTime() : nowDate.getTime();
          const grossMs = Math.max(0, punchOutTime - punchInTime);
          
          let breakMs = 0;
          (log.breaks || []).forEach((b) => {
            const start = new Date(b.start).getTime();
            const end = b.end ? new Date(b.end).getTime() : (log.punch_out ? new Date(log.punch_out).getTime() : nowDate.getTime());
            breakMs += Math.max(0, end - start);
          });
          const netMs = Math.max(0, grossMs - breakMs);
          const totalSecs = Math.floor(netMs / 1000);
          const h = Math.floor(totalSecs / 3600);
          const m = Math.floor((totalSecs % 3600) / 60);
          durationStr = `${h}h ${m}m`;
        }
      }

      // Derive current activity from incomplete tasks
      let firstIncompleteTask = "";
      const userEntries = entries.filter((e) => e.assigned_to === p.id);
      
      for (const entry of userEntries) {
        if (entry.task) {
          const parsed = parseTasks(entry.task);
          const incomplete = parsed.find((t) => !t.completed);
          if (incomplete) {
            firstIncompleteTask = incomplete.text;
            break;
          }
        }
      }

      let currentActivity = "Inactive";
      if (presenceStatus !== "offline") {
        currentActivity = firstIncompleteTask ? `${firstIncompleteTask}` : "Active in Portal";
      }

      return {
        profile: p,
        attendance: log,
        presenceStatus,
        loginTime,
        durationStr,
        currentActivity
      };
    });
  }, [profiles, attendanceHistory, entries, nowDate, isAdmin, isUser, user]);

  const filteredPresence = useMemo(() => {
    return presenceList.filter((item) => {
      // 1. Search filter
      if (presenceSearch) {
        const query = presenceSearch.toLowerCase();
        const name = (item.profile.display_name ?? item.profile.username ?? "").toLowerCase();
        const empId = (item.profile.employee_id ?? "").toLowerCase();
        const dept = (item.profile.department ?? "").toLowerCase();
        if (!name.includes(query) && !empId.includes(query) && !dept.includes(query)) {
          return false;
        }
      }

      // 2. Presence Status chip filter
      if (presenceFilter !== "all") {
        if (item.presenceStatus !== presenceFilter) {
          return false;
        }
      }

      // 3. Department filter
      if (presenceDeptFilter !== "all" && item.profile.department !== presenceDeptFilter) {
        return false;
      }

      // 4. PC filter
      if (presencePcFilter !== "all" && item.profile.pc_number !== presencePcFilter) {
        return false;
      }

      return true;
    });
  }, [presenceList, presenceSearch, presenceFilter, presenceDeptFilter, presencePcFilter]);

  const presenceStats = useMemo(() => {
    let working = 0;
    let onBreak = 0;
    let offline = 0;
    let presentToday = 0;

    presenceList.forEach((item) => {
      if (item.presenceStatus === "offline") {
        offline++;
      } else {
        presentToday++;
        if (item.presenceStatus === "on_break") {
          onBreak++;
        } else {
          working++;
        }
      }
    });

    return {
      presentToday,
      working,
      onBreak,
      offline
    };
  }, [presenceList]);

  const departmentsList = useMemo(() => {
    const set = new Set<string>();
    profiles.forEach((p) => {
      if (p.department) set.add(p.department);
    });
    return Array.from(set).sort();
  }, [profiles]);

  const pcNumbersList = useMemo(() => {
    const set = new Set<string>();
    profiles.forEach((p) => {
      if (p.pc_number) set.add(p.pc_number);
    });
    return Array.from(set).sort();
  }, [profiles]);

  const selectedUserHistory = useMemo(() => {
    if (!selectedPresenceUser) return [];
    return attendanceHistory.filter((a) => a.user_id === selectedPresenceUser.profile.id);
  }, [selectedPresenceUser, attendanceHistory]);

  const selectedUserEntriesTasks = useMemo(() => {
    if (!selectedPresenceUser) return [];
    const todayStr = getLocalYYYYMMDD();
    const userTodayEntries = entries.filter(
      (e) => e.assigned_to === selectedPresenceUser.profile.id && e.entry_date === todayStr
    );
    
    const allTasks: any[] = [];
    userTodayEntries.forEach(entry => {
      if (entry.task) {
        const parsed = parseTasks(entry.task);
        allTasks.push(...parsed);
      }
    });
    return allTasks;
  }, [selectedPresenceUser, entries]);

  const attendanceStats = useMemo(() => {
    const statsHistory = selectedVolunteerId === "all"
      ? attendanceHistory
      : attendanceHistory.filter(a => a.user_id === selectedVolunteerId);

    const presentDays = statsHistory.length;
    const totalWorkingHours = statsHistory.reduce((sum, a) => sum + (Number(a.worked_hours) || 0), 0);
    const avgDailyHours = presentDays > 0 ? totalWorkingHours / presentDays : 0;
    const lateEntries = statsHistory.filter(a => isLate(a.punch_in)).length;
    
    let absentDays = 0;
    if (selectedVolunteerId !== "all" && statsHistory.length > 0) {
      const sorted = [...statsHistory].sort((a, b) => a.date.localeCompare(b.date));
      const start = new Date(sorted[0].date);
      const end = new Date();
      start.setHours(0, 0, 0, 0);
      end.setHours(0, 0, 0, 0);
      const loggedDates = new Set(statsHistory.map(a => a.date));
      
      const current = new Date(start);
      while (current < end) {
        const dayOfWeek = current.getDay();
        const dateStr = current.toLocaleDateString("en-CA");
        if (dayOfWeek !== 0 && !loggedDates.has(dateStr)) {
          absentDays++;
        }
        current.setDate(current.getDate() + 1);
      }
    }
    
    return {
      presentDays,
      absentDays,
      totalWorkingHours: Math.round(totalWorkingHours * 100) / 100,
      avgDailyHours: Math.round(avgDailyHours * 100) / 100,
      lateEntries
    };
  }, [attendanceHistory, selectedVolunteerId]);

  const filteredHistory = useMemo(() => {
    return attendanceHistory.filter((a) => {
      if (selectedVolunteerId !== "all" && a.user_id !== selectedVolunteerId) return false;
      if (attFromDate && a.date < attFromDate) return false;
      if (attToDate && a.date > attToDate) return false;
      if (attSearch) {
        const query = attSearch.toLowerCase();
        const statusLabel = a.status.replace("_", " ").toLowerCase();
        const prof = profilesById[a.user_id];
        const name = (prof?.display_name ?? prof?.username ?? "Volunteer").toLowerCase();
        if (
          !a.date.includes(query) &&
          !statusLabel.includes(query) &&
          !name.includes(query)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [attendanceHistory, attFromDate, attToDate, attSearch, selectedVolunteerId, profilesById]);

  const paginatedHistory = useMemo(() => {
    const startIdx = (attPage - 1) * attPageSize;
    return filteredHistory.slice(startIdx, startIdx + attPageSize);
  }, [filteredHistory, attPage]);

  const totalAttPages = Math.ceil(filteredHistory.length / attPageSize) || 1;

  const formatWorkedHours = (hoursDecimal: number | null) => {
    if (hoursDecimal == null) return "-";
    const totalMinutes = Math.round(hoursDecimal * 60);
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${h}h ${m}m`;
  };

  const exportAttendanceXlsx = () => {
    const rows = filteredHistory.map((a) => {
      const punchInFormatted = a.punch_in ? new Date(a.punch_in).toLocaleTimeString("en-US", { hour12: true }) : "-";
      const punchOutFormatted = a.punch_out ? new Date(a.punch_out).toLocaleTimeString("en-US", { hour12: true }) : "-";
      const breakFormatted = `${a.total_break_minutes}m`;
      const hoursFormatted = formatWorkedHours(a.worked_hours);
      const statusLabel = a.status.replace("_", " ").toUpperCase();
      const prof = profilesById[a.user_id];
      const volunteerName = prof?.display_name ?? prof?.username ?? "Volunteer";
      return {
        Name: volunteerName,
        Date: a.date,
        "Punch In": punchInFormatted,
        "Punch Out": punchOutFormatted,
        "Break Time": breakFormatted,
        "Worked Hours": hoursFormatted,
        Status: statusLabel
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Attendance History");
    XLSX.writeFile(wb, `attendance-history-${getLocalYYYYMMDD()}.xlsx`);
  };

  const formatLiveDuration = (hoursDecimal: number) => {
    const totalSecs = Math.floor(hoursDecimal * 3600);
    const h = Math.floor(totalSecs / 3600);
    const m = Math.floor((totalSecs % 3600) / 60);
    const s = totalSecs % 60;
    return `${h}h ${m}m ${s}s`;
  };

  const formatLiveBreak = (minutesDecimal: number) => {
    const totalSecs = Math.floor(minutesDecimal * 60);
    const m = Math.floor(totalSecs / 60);
    const s = totalSecs % 60;
    return `${m}m ${s}s`;
  };

  const getStatusDetails = (status: string) => {
    switch (status) {
      case "working":
        return { label: "Working", color: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/40", dotColor: "bg-emerald-500" };
      case "on_break":
        return { label: "On Break", color: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-900/40", dotColor: "bg-amber-500" };
      case "finished":
        return { label: "Finished for the Day", color: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-900/40", dotColor: "bg-blue-500" };
      case "absent":
        return { label: "Absent", color: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-200 dark:border-red-900/40", dotColor: "bg-red-500" };
      default:
        return { label: "Not Started", color: "bg-slate-500/10 text-slate-700 dark:text-slate-400 border-slate-200 dark:border-slate-800/40", dotColor: "bg-slate-400" };
    }
  };

  const renderEmptyState = (message = "No hours logged.") => (
    <div className="flex flex-col items-center justify-center h-48 text-center bg-muted/10 border border-dashed border-border/60 rounded-xl p-4">
      <Clock className="h-8 w-8 text-muted-foreground/35 mb-2 animate-pulse" />
      <p className="text-xs text-muted-foreground">{message}</p>
    </div>
  );

  const details = getStatusDetails(todayAttendance?.status || "not_started");
  const targetMinutes = 8 * 60;
  const currentNetMinutes = liveStats.netHours * 60;
  const progressPercent = Math.min(100, Math.round((currentNetMinutes / targetMinutes) * 100));
  
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progressPercent / 100) * circumference;

  if (loadingAttendance) {
    return (
      <div className="space-y-8 text-left animate-fade-in">
        {/* HEADER SECTION */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border/50">
          <div className="space-y-2 text-left">
            <div className="skeleton-shimmer h-8 w-64 rounded bg-muted" />
            <div className="skeleton-shimmer h-4 w-40 rounded bg-muted mt-1" />
          </div>
        </div>

        {/* TODAY'S ATTENDANCE PANEL SKELETON */}
        <AttendanceCardSkeleton />

        {/* KPI Summary Skeletons (5 cards) */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} className="border border-border/60 shadow-sm bg-card p-5 space-y-4">
              <div className="flex justify-between items-start">
                <div className="space-y-2 text-left">
                  <div className="skeleton-shimmer h-3 w-16 rounded bg-muted" />
                  <div className="skeleton-shimmer h-7 w-20 rounded bg-muted mt-1" />
                </div>
                <div className="skeleton-shimmer h-9 w-9 rounded-xl bg-muted" />
              </div>
            </Card>
          ))}
        </div>

        {/* Presence Directory Skeleton */}
        <div className="space-y-4 text-left">
          <div className="border-b pb-4">
            <div className="skeleton-shimmer h-6 w-48 rounded bg-muted" />
            <div className="skeleton-shimmer h-3.5 w-32 rounded bg-muted mt-1.5" />
          </div>
          <PresenceCardSkeleton />
        </div>

        {/* History Table Skeleton */}
        <TableSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in text-left">
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border/50">
        <div className="space-y-1">
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
            Seva Attendance Portal
            <span className="text-xl">⏱️</span>
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Attendance Center
            </span>
            <span className="h-1 w-1 rounded-full bg-border" />
            <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary uppercase tracking-wide border border-primary/20">
              {roles[0]?.replace("_", " ")}
            </span>
          </div>
        </div>
        
        {/* Productivity Summary */}
        {todayAttendance && (
          <div className="flex items-center gap-3 bg-accent/30 border border-accent/60 px-4 py-3 rounded-2xl max-w-md shadow-sm">
            <div className="p-2 bg-primary/10 rounded-xl text-primary border border-primary/10 shrink-0">
              <Award className="h-5 w-5" />
            </div>
            <p className="text-xs text-foreground/90 leading-relaxed">
              Today you completed <span className="font-bold text-primary">{formatLiveDuration(liveStats.netHours)}</span> of active seva. Keep up the dedication!
            </p>
          </div>
        )}
      </div>

      {/* TODAY'S ATTENDANCE PANEL */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Card: Punch Actions & Status */}
        <Card className="lg:col-span-2 border border-border/60 shadow-sm bg-card overflow-hidden">
          <CardHeader className="pb-3 pt-5 px-6 border-b border-border/50">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5 text-left">
                <CardTitle className="text-base font-bold tracking-tight text-foreground flex items-center gap-2">
                  <Clock className="h-5 w-5 text-primary" /> Daily Attendance Management
                </CardTitle>
                <CardDescription className="text-xs">
                  Punch in/out, log multiple break sessions, and monitor productive hours.
                </CardDescription>
              </div>
              
              <div className={`flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-bold ${details.color}`}>
                <span className="relative flex h-2 w-2">
                  {todayAttendance?.status !== "finished" && todayAttendance?.status !== "absent" && todayAttendance?.status != null && (
                    <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${details.dotColor}`} />
                  )}
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${details.dotColor}`} />
                </span>
                {details.label}
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
              
              {/* Attendance Details Column */}
              <div className="space-y-4 text-left w-full md:w-auto">
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Today's Date & Live Time</h2>
                  <div className="text-2xl font-extrabold tracking-tight text-foreground mt-0.5">
                    {nowDate.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                    <span className="text-primary font-light mx-2">|</span>
                    {nowDate.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true })}
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">{profile?.display_name ?? profile?.username ?? "Volunteer"}</span>
                  <span className="h-1 w-1 rounded-full bg-border" />
                  <span className="capitalize">{roles[0]?.replace("_", " ")}</span>
                </div>

                {/* Show Punch times */}
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div className="bg-muted/30 border border-border/40 p-2.5 rounded-lg text-xs">
                    <span className="text-muted-foreground font-medium block">Punch In Time</span>
                    <span className="font-bold text-foreground mt-0.5 block">
                      {todayAttendance?.punch_in ? new Date(todayAttendance.punch_in).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }) : "--:--:--" }
                    </span>
                  </div>
                  <div className="bg-muted/30 border border-border/40 p-2.5 rounded-lg text-xs">
                    <span className="text-muted-foreground font-medium block">Punch Out Time</span>
                    <span className="font-bold text-foreground mt-0.5 block">
                      {todayAttendance?.punch_out ? new Date(todayAttendance.punch_out).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }) : "--:--:--" }
                    </span>
                  </div>
                </div>
              </div>

              {/* Punch Buttons Column */}
              <div className="flex flex-col gap-3 w-full md:w-56 shrink-0">
                <Button
                  onClick={handlePunchIn}
                  disabled={!!todayAttendance}
                  className="w-full bg-gradient-saffron hover:shadow-glow text-white font-semibold h-11 rounded-xl hover:scale-[1.02] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:scale-100 border-none"
                >
                  <Play className="h-4 w-4" /> Punch In
                </Button>

                {(() => {
                  const isOnBreak = todayAttendance?.status === "on_break";
                  const canUseBreak = todayAttendance && todayAttendance.status !== "finished";
                  
                  return (
                    <Button
                      onClick={isOnBreak ? handleEndBreak : handleStartBreak}
                      disabled={!canUseBreak}
                      variant="outline"
                      className="w-full border-border bg-background hover:bg-muted/40 font-semibold h-11 rounded-xl hover:scale-[1.02] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:scale-100"
                    >
                      <Coffee className="h-4 w-4" /> {isOnBreak ? "End Break" : "Start Break"}
                    </Button>
                  );
                })()}

                <Button
                  onClick={handlePunchOut}
                  disabled={!todayAttendance || todayAttendance.status === "on_break" || todayAttendance.status === "finished"}
                  variant="destructive"
                  className="w-full font-semibold h-11 rounded-xl hover:scale-[1.02] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:scale-100"
                >
                  <Square className="h-4 w-4" /> Punch Out
                </Button>
              </div>

            </div>

            {/* List of Breaks */}
            {todayAttendance && todayAttendance.breaks && todayAttendance.breaks.length > 0 && (
              <div className="mt-5 pt-4 border-t border-border/40">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block mb-2 text-left">Today's Breaks History</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {todayAttendance.breaks.map((b, i) => (
                    <div key={i} className="flex justify-between items-center text-xs bg-muted/20 border p-2 rounded-lg">
                      <span className="font-semibold text-muted-foreground">Break {i + 1}</span>
                      <span className="font-bold text-foreground">
                        {new Date(b.start).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })}
                        {" → "}
                        {b.end ? new Date(b.end).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true }) : <span className="text-amber-500 animate-pulse font-bold">Active</span>}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </CardContent>
        </Card>

        {/* Right Card: Live Stats & Goal Progress */}
        <Card className="border border-border/60 shadow-sm bg-card flex flex-col justify-between">
          <CardHeader className="pb-3 pt-5 px-6 border-b border-border/50">
            <CardTitle className="text-base font-bold tracking-tight text-foreground text-left">
              Today's Live Productivity
            </CardTitle>
            <CardDescription className="text-xs text-left">
              Real-time update of working hours and productive time.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6 flex-1 flex flex-col md:flex-row lg:flex-col justify-between items-center gap-6">
            
            <div className="space-y-4 w-full text-left">
              <div className="flex justify-between items-center border-b pb-2">
                <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                  <Play className="h-3.5 w-3.5 text-emerald-500" /> Worked Hours
                </span>
                <span className="font-extrabold text-foreground text-sm">
                  {formatLiveDuration(liveStats.grossHours)}
                </span>
              </div>
              <div className="flex justify-between items-center border-b pb-2">
                <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                  <Coffee className="h-3.5 w-3.5 text-amber-500" /> Break Time
                </span>
                <span className="font-extrabold text-foreground text-sm">
                  {formatLiveBreak(liveStats.breakMinutes)}
                </span>
              </div>
              <div className="flex justify-between items-center pb-2">
                <span className="text-xs font-medium text-foreground flex items-center gap-1">
                  <CheckCircle className="h-3.5 w-3.5 text-primary" /> Net Productive Time
                </span>
                <span className="font-extrabold text-primary text-sm">
                  {formatLiveDuration(liveStats.netHours)}
                </span>
              </div>
            </div>

            <div className="relative flex items-center justify-center shrink-0">
              <svg className="w-24 h-24 transform -rotate-90">
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  stroke="hsl(var(--muted)/0.25)"
                  strokeWidth="6"
                  fill="transparent"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  stroke="hsl(var(--primary))"
                  strokeWidth="6"
                  fill="transparent"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  className="transition-all duration-500 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-base font-extrabold text-foreground">{progressPercent}%</span>
                <span className="text-[8px] text-muted-foreground uppercase font-bold tracking-wide">8h Goal</span>
              </div>
            </div>

          </CardContent>
        </Card>
      </div>

      {/* ATTENDANCE SUMMARY KPI WIDGETS */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          {
            label: "Present Days",
            val: `${attendanceStats.presentDays} days`,
            Icon: CheckCircle,
            tint: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20"
          },
          {
            label: "Absent Days",
            val: selectedVolunteerId === "all" ? "N/A" : `${attendanceStats.absentDays} days`,
            Icon: Ban,
            tint: "text-red-500 bg-red-500/10 border-red-500/20"
          },
          {
            label: "Total Working Hours",
            val: formatWorkedHours(attendanceStats.totalWorkingHours),
            Icon: Clock,
            tint: "text-primary bg-primary/10 border-primary/20"
          },
          {
            label: "Average Daily Hours",
            val: attendanceStats.avgDailyHours > 0 ? `${formatWorkedHours(attendanceStats.avgDailyHours)}/day` : "-",
            Icon: Activity,
            tint: "text-blue-500 bg-blue-500/10 border-blue-500/20"
          },
          {
            label: "Late Entries",
            val: `${attendanceStats.lateEntries} days`,
            Icon: AlertCircle,
            tint: "text-amber-500 bg-amber-500/10 border-amber-500/20"
          }
        ].map(({ label, val, Icon, tint }) => (
          <Card key={label} className="border border-border/60 shadow-sm bg-card hover:-translate-y-1 transition-all duration-300">
            <CardContent className="p-5 flex flex-col justify-between h-full">
              <div className="flex items-start justify-between">
                <div className="space-y-1 text-left">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
                  <div className="text-lg font-extrabold tracking-tight text-foreground">{val}</div>
                </div>
                <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border ${tint}`}>
                  <Icon className="h-4.5 w-4.5" />
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* WHO'S HERE? LIVE TEAM PRESENCE DIRECTORY */}
      {showPresenceDirectory && (
        <div className="space-y-6">
          <div className="border-b border-border/40 pb-4">
            <h2 className="text-xl md:text-2xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
              Who's Here?
              <span className="inline-flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
            </h2>
            <p className="text-xs text-muted-foreground font-semibold mt-0.5">
              Live Team Presence Directory
            </p>
          </div>

          {/* Team Statistics Bar */}
          <div className="flex flex-wrap items-center gap-3 bg-muted/20 border border-border/40 p-3 rounded-2xl text-xs font-semibold text-muted-foreground shadow-sm">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60 mr-1.5">Statistics:</span>
            <div className="flex items-center gap-1.5 px-3 py-1 bg-background/50 border border-border/50 rounded-xl">
              <span className="h-2 w-2 rounded-full bg-primary" />
              <span>Present Today: <span className="text-foreground font-extrabold">{presenceStats.presentToday}</span></span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1 bg-background/50 border border-border/50 rounded-xl">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Working: <span className="text-foreground font-extrabold">{presenceStats.working}</span></span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1 bg-background/50 border border-border/50 rounded-xl">
              <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
              <span>On Break: <span className="text-foreground font-extrabold">{presenceStats.onBreak}</span></span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1 bg-background/50 border border-border/50 rounded-xl">
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              <span>Offline: <span className="text-foreground font-extrabold">{presenceStats.offline}</span></span>
            </div>
          </div>

          {/* Quick Filters, Dropdowns & Search */}
          <div className="flex flex-col md:flex-row gap-3">
            {/* Search Box */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground/60" />
              <Input
                type="text"
                placeholder="Search by name, employee ID, or department..."
                value={presenceSearch}
                onChange={(e) => setPresenceSearch(e.target.value)}
                className="pl-9 h-9 text-xs rounded-lg border-border/80 bg-background/50 hover:bg-background transition-all"
              />
            </div>

            {/* Department Select */}
            <div className="w-full md:w-48 shrink-0">
              <select
                value={presenceDeptFilter}
                onChange={(e) => setPresenceDeptFilter(e.target.value)}
                className="w-full h-9 text-xs rounded-lg border border-border/80 bg-background px-2.5 outline-none focus:border-primary font-medium text-foreground"
              >
                <option value="all">All Departments</option>
                {departmentsList.map((dept) => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>

            {/* PC Number Select */}
            <div className="w-full md:w-40 shrink-0">
              <select
                value={presencePcFilter}
                onChange={(e) => setPresencePcFilter(e.target.value)}
                className="w-full h-9 text-xs rounded-lg border border-border/80 bg-background px-2.5 outline-none focus:border-primary font-medium text-foreground"
              >
                <option value="all">All PC Numbers</option>
                {pcNumbersList.map((pc) => (
                  <option key={pc} value={pc}>{pc}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Status Filter Chips */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "all", label: "All Statuses", color: "bg-muted/40 hover:bg-muted text-muted-foreground border-border/50" },
              { id: "working", label: "Working / Active", color: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200/50 hover:bg-emerald-500/20" },
              { id: "on_break", label: "On Break", color: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-200/50 hover:bg-amber-500/20" },
              { id: "offline", label: "Offline", color: "bg-slate-500/10 text-slate-700 dark:text-slate-400 border-slate-200/50 hover:bg-slate-500/20" },
            ].map((chip) => {
              const isSelected = presenceFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  onClick={() => setPresenceFilter(chip.id)}
                  className={cn(
                    "px-3 py-1 rounded-full text-xs font-bold transition-all border shadow-sm cursor-pointer",
                    isSelected ? "bg-primary border-primary text-white" : chip.color
                  )}
                >
                  {chip.label}
                </button>
              )
            })}
          </div>

          {/* Responsive Grid Layout */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
            {filteredPresence.map((item) => {
              const statusConfig = getPresenceStatusConfig(item.presenceStatus);
              const initials = (item.profile.display_name ?? item.profile.username ?? "V").slice(0, 2).toUpperCase();
              const avatarColor = getAvatarColor(item.profile.display_name ?? item.profile.username ?? "");

              return (
                <Card
                  key={item.profile.id}
                  onClick={() => setSelectedPresenceUser(item)}
                  className="glass-card hover:-translate-y-1.5 transition-all duration-300 shadow-md cursor-pointer border border-border/50 overflow-hidden text-left flex flex-col justify-between group h-full relative"
                >
                  {/* Visual Top Glow / Highlight depending on status */}
                  <div className={cn("h-1.5 w-full absolute top-0 left-0", statusConfig.barColor)} />
                  
                  <CardContent className="p-4 pt-5 flex-1 flex flex-col justify-between gap-3">
                    {/* Top Header: Avatar & Info */}
                    <div className="flex items-start gap-3">
                      {/* Profile avatar / fallback */}
                      <div className={cn("h-10 w-10 rounded-full border flex items-center justify-center text-xs font-extrabold shadow-sm shrink-0 uppercase tracking-wider", avatarColor)}>
                        {initials}
                      </div>
                      <div className="min-w-0 flex-1 leading-normal">
                        <div className="font-extrabold text-foreground text-sm truncate group-hover:text-primary transition-colors flex items-center gap-1.5">
                          {item.profile.display_name ?? item.profile.username}
                        </div>
                        <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider block">
                          ID: {item.profile.employee_id || "N/A"}
                        </span>
                      </div>
                    </div>

                    {/* Body Info */}
                    <div className="space-y-1.5 text-xs border-t border-border/40 pt-2.5 flex-1 flex flex-col justify-end">
                      <div className="flex justify-between items-center text-muted-foreground">
                        <span>Department:</span>
                        <span className="font-semibold text-foreground text-right truncate max-w-[100px]">{item.profile.department || "N/A"}</span>
                      </div>
                      <div className="flex justify-between items-center text-muted-foreground">
                        <span>PC / Desk:</span>
                        <span className="font-semibold text-foreground">{item.profile.pc_number || "N/A"}</span>
                      </div>
                      {item.loginTime && (
                        <div className="flex justify-between items-center text-muted-foreground">
                          <span>Working since:</span>
                          <span className="font-semibold text-foreground">
                            {new Date(item.loginTime).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })}
                          </span>
                        </div>
                      )}
                      {item.durationStr && (
                        <div className="flex justify-between items-center text-muted-foreground">
                          <span>Duration:</span>
                          <span className="font-bold text-primary">{item.durationStr}</span>
                        </div>
                      )}
                    </div>

                    {/* Bottom Indicator & Activity */}
                    <div className="border-t border-border/40 pt-2.5">
                      {/* Live status badge */}
                      <div className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[9px] font-bold uppercase tracking-wider mb-2", statusConfig.badgeClass)}>
                        <span className="relative flex h-1.5 w-1.5">
                          {statusConfig.shouldPulse && (
                            <span className={cn("animate-ping absolute inline-flex h-full w-full rounded-full opacity-75", statusConfig.dotColor)} />
                          )}
                          <span className={cn("relative inline-flex rounded-full h-1.5 w-1.5", statusConfig.dotColor)} />
                        </span>
                        {statusConfig.label}
                      </div>

                      {/* Activity */}
                      <div className="text-[11px]">
                        <span className="text-muted-foreground block text-[10px] font-semibold uppercase tracking-wider">Current Activity</span>
                        <span className="font-semibold text-foreground block truncate mt-0.5" title={item.currentActivity}>
                          {item.currentActivity}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
            {filteredPresence.length === 0 && (
              <div className="col-span-full">
                {renderEmptyState("No team members found with these filters.")}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Detail Dialog */}
      {/* Detail Dialog */}
      {showPresenceDirectory && (
        <Dialog open={!!selectedPresenceUser} onOpenChange={(open) => !open && setSelectedPresenceUser(null)}>
          <DialogContent className="max-w-2xl bg-card border border-border/80 shadow-elegant rounded-2xl overflow-hidden p-0 text-left">
            {selectedPresenceUser && (
              <div className="flex flex-col h-full max-h-[85vh]">
                {/* Header Banner */}
                <div className={cn("h-2.5 w-full", getPresenceStatusConfig(selectedPresenceUser.presenceStatus).barColor)} />
                
                <div className="p-6 overflow-y-auto space-y-6">
                  {/* Profile Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/40 pb-5">
                    <div className="flex items-center gap-4">
                      <div className={cn("h-14 w-14 rounded-full border flex items-center justify-center text-lg font-extrabold shadow-sm uppercase tracking-wider", getAvatarColor(selectedPresenceUser.profile.display_name ?? selectedPresenceUser.profile.username ?? ""))}>
                        {(selectedPresenceUser.profile.display_name ?? selectedPresenceUser.profile.username ?? "V").slice(0, 2).toUpperCase()}
                      </div>
                      <div className="space-y-0.5">
                        <DialogTitle className="text-xl font-extrabold text-foreground flex items-center gap-2">
                          {selectedPresenceUser.profile.display_name ?? selectedPresenceUser.profile.username}
                        </DialogTitle>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground font-semibold">
                          <span>ID: {selectedPresenceUser.profile.employee_id || "N/A"}</span>
                          <span className="h-1 w-1 rounded-full bg-border" />
                          <span>Dept: {selectedPresenceUser.profile.department || "N/A"}</span>
                          <span className="h-1 w-1 rounded-full bg-border" />
                          <span>PC: {selectedPresenceUser.profile.pc_number || "N/A"}</span>
                        </div>
                      </div>
                    </div>

                    <div className={cn("inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold uppercase tracking-wider w-fit", getPresenceStatusConfig(selectedPresenceUser.presenceStatus).badgeClass)}>
                      <span className="relative flex h-2 w-2">
                        {getPresenceStatusConfig(selectedPresenceUser.presenceStatus).shouldPulse && (
                          <span className={cn("animate-ping absolute inline-flex h-full w-full rounded-full opacity-75", getPresenceStatusConfig(selectedPresenceUser.presenceStatus).dotColor)} />
                        )}
                        <span className={cn("relative inline-flex rounded-full h-2 w-2", getPresenceStatusConfig(selectedPresenceUser.presenceStatus).dotColor)} />
                      </span>
                      {getPresenceStatusConfig(selectedPresenceUser.presenceStatus).label}
                    </div>
                  </div>

                  {/* Today's Stats & Details */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Today's Attendance Session</h3>
                    
                    {selectedPresenceUser.attendance ? (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="bg-muted/30 border border-border/40 p-3 rounded-xl">
                          <span className="text-[10px] uppercase font-bold text-muted-foreground">Punch In Time</span>
                          <span className="block text-sm font-extrabold text-foreground mt-1">
                            {selectedPresenceUser.attendance.punch_in 
                              ? new Date(selectedPresenceUser.attendance.punch_in).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }) 
                              : "--:--:--"
                            }
                          </span>
                        </div>
                        <div className="bg-muted/30 border border-border/40 p-3 rounded-xl">
                          <span className="text-[10px] uppercase font-bold text-muted-foreground">Punch Out Time</span>
                          <span className="block text-sm font-extrabold text-foreground mt-1">
                            {selectedPresenceUser.attendance.punch_out 
                              ? new Date(selectedPresenceUser.attendance.punch_out).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }) 
                              : "--:--:--"
                            }
                          </span>
                        </div>
                        <div className="bg-muted/30 border border-border/40 p-3 rounded-xl">
                          <span className="text-[10px] uppercase font-bold text-muted-foreground">Total Worked Hours</span>
                          <span className="block text-sm font-extrabold text-primary mt-1">
                            {selectedPresenceUser.attendance.worked_hours != null
                              ? formatWorkedHours(selectedPresenceUser.attendance.worked_hours)
                              : (selectedPresenceUser.durationStr ? selectedPresenceUser.durationStr : "0h 0m")
                            }
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-muted-foreground italic bg-muted/20 border border-border/40 p-3 rounded-xl">
                        Has not punched in today.
                      </div>
                    )}
                  </div>

                  {/* Breaks History Today */}
                  {selectedPresenceUser.attendance && selectedPresenceUser.attendance.breaks && selectedPresenceUser.attendance.breaks.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Today's Breaks History ({selectedPresenceUser.attendance.total_break_minutes}m total)</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {selectedPresenceUser.attendance.breaks.map((b: any, idx: number) => (
                          <div key={idx} className="flex justify-between items-center text-xs bg-muted/25 border border-border/40 p-2.5 rounded-xl">
                            <span className="font-semibold text-muted-foreground">Break {idx + 1}</span>
                            <span className="font-bold text-foreground">
                              {new Date(b.start).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })}
                              {" → "}
                              {b.end 
                                ? new Date(b.end).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true }) 
                                : <span className="text-amber-500 animate-pulse font-bold">Active</span>
                              }
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Today's Tasks */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Current Tasks (Today)</h3>
                    {selectedUserEntriesTasks.length > 0 ? (
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        {selectedUserEntriesTasks.map((task: any, idx: number) => (
                          <div key={task.id || idx} className="bg-muted/15 border border-border/40 p-3 rounded-xl flex items-start gap-2.5 text-xs">
                            <span className={cn(
                              "mt-0.5 shrink-0 flex h-4 w-4 items-center justify-center rounded border font-bold",
                              task.completed 
                                ? "bg-emerald-500 border-emerald-500 text-white" 
                                : "border-muted-foreground/35 bg-background text-transparent"
                            )}>
                              ✓
                            </span>
                            <div className="flex-1 min-w-0">
                              <span className={cn("font-medium block leading-tight", task.completed ? "line-through text-muted-foreground" : "text-foreground")}>
                                {task.text}
                              </span>
                              {task.priority && (
                                <span className={cn(
                                  "inline-block text-[9px] px-1 py-0.5 rounded font-bold uppercase tracking-wide border mt-1 mr-1.5",
                                  task.priority === "high" && "bg-orange-50 text-orange-600 border-orange-100 dark:bg-orange-950/20 dark:text-orange-400 dark:border-orange-900/40",
                                  task.priority === "medium" && "bg-amber-50 text-amber-600 border-amber-100 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/40",
                                  task.priority === "low" && "bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-950/20 dark:text-blue-400 dark:border-blue-900/40"
                                )}>
                                  {task.priority} Priority
                                </span>
                              )}
                              {task.location && (
                                <span className="inline-flex items-center gap-1 bg-muted px-1.5 py-0.5 rounded border border-border/40 text-[9px] font-semibold text-muted-foreground mt-1">
                                  <MapPin className="h-2.5 w-2.5" /> {task.location}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-xs text-muted-foreground italic bg-muted/20 border border-border/40 p-3 rounded-xl">
                        No tasks logged for today yet.
                      </div>
                    )}
                  </div>

                  {/* Recent Attendance History */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Recent Attendance History</h3>
                    {selectedUserHistory.length > 0 ? (
                      <div className="border border-border/60 rounded-xl overflow-hidden shadow-sm max-h-48 overflow-y-auto pr-1 text-xs">
                        <table className="w-full text-left">
                          <thead className="bg-muted/40 text-muted-foreground font-bold border-b border-border/40 uppercase tracking-wider text-[10px]">
                            <tr>
                              <th className="py-2.5 px-3">Date</th>
                              <th className="py-2.5 px-3">Punch In</th>
                              <th className="py-2.5 px-3">Punch Out</th>
                              <th className="py-2.5 px-3">Worked Hours</th>
                              <th className="py-2.5 px-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/40 font-medium">
                            {selectedUserHistory.slice(0, 10).map((hist: any) => (
                              <tr key={hist.id} className="hover:bg-muted/10 transition-colors">
                                <td className="py-2 px-3 font-bold text-foreground">{hist.date}</td>
                                <td className="py-2 px-3 text-muted-foreground">
                                  {hist.punch_in ? new Date(hist.punch_in).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true }) : "-"}
                                </td>
                                <td className="py-2 px-3 text-muted-foreground">
                                  {hist.punch_out ? new Date(hist.punch_out).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true }) : "-"}
                                </td>
                                <td className="py-2 px-3 text-foreground font-bold">{formatWorkedHours(hist.worked_hours)}</td>
                                <td className="py-2 px-3">
                                  <span className={cn(
                                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[9px] font-bold uppercase tracking-wider",
                                    getStatusDetails(hist.status).color
                                  )}>
                                    {getStatusDetails(hist.status).label.replace(" for the Day", "")}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="text-xs text-muted-foreground italic bg-muted/20 border border-border/40 p-3 rounded-xl">
                        No historical logs found.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}

      {/* ATTENDANCE HISTORY TABLE */}
      <Card className="border border-border/60 shadow-sm bg-card overflow-hidden">
        <CardHeader className="pb-3 pt-5 px-6 border-b border-border/50 flex flex-row items-center justify-between gap-4 flex-wrap bg-gradient-to-r from-transparent to-muted/10">
          <div className="space-y-0.5 text-left">
            <CardTitle className="text-base font-bold tracking-tight text-foreground">
              {showVolunteerFilter ? "Attendance History" : "My Attendance History"}
            </CardTitle>
            <CardDescription className="text-xs">
              View punch logs, total break sessions, and productive hours.
            </CardDescription>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={exportAttendanceXlsx}
            className="border-border bg-background/50 hover:bg-primary/5 hover:border-primary/30 text-muted-foreground hover:text-primary transition-all duration-200 h-9 font-medium shadow-sm"
          >
            <Download className="h-4 w-4 mr-1.5" /> Export Attendance
          </Button>
        </CardHeader>
        <CardContent className="p-5 space-y-4">
          {/* Filters Bar */}
          <div className="flex flex-col md:flex-row gap-3">
            {showVolunteerFilter && (
              <div className="w-full md:w-56 shrink-0">
                <select
                  value={selectedVolunteerId}
                  onChange={(e) => {
                    setSelectedVolunteerId(e.target.value);
                    setAttPage(1);
                  }}
                  className="w-full h-9 text-xs rounded-lg border border-border/80 bg-background px-2.5 outline-none focus:border-primary font-medium text-foreground"
                >
                  <option value="all">All Volunteers</option>
                  <option value={user?.id}>My Attendance (Self)</option>
                  {profiles
                    .filter((p) => p.id !== user?.id)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.display_name ?? p.username ?? "Unknown"}
                      </option>
                    ))}
                </select>
              </div>
            )}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground/60" />
              <Input
                type="text"
                placeholder={showVolunteerFilter ? "Search date, status, or name..." : "Search date or status..."}
                value={attSearch}
                onChange={(e) => {
                  setAttSearch(e.target.value);
                  setAttPage(1);
                }}
                className="pl-9 h-9 text-xs rounded-lg border-border/80 bg-background/50 hover:bg-background transition-all"
              />
            </div>
            <div className="flex gap-2 items-center shrink-0">
              <Input
                type="date"
                value={attFromDate}
                onChange={(e) => {
                  setAttFromDate(e.target.value);
                  setAttPage(1);
                }}
                className="h-9 text-xs rounded-lg border-border/80 bg-background/50 hover:bg-background transition-all w-[130px]"
              />
              <span className="text-xs text-muted-foreground">to</span>
              <Input
                type="date"
                value={attToDate}
                onChange={(e) => {
                  setAttToDate(e.target.value);
                  setAttPage(1);
                }}
                className="h-9 text-xs rounded-lg border-border/80 bg-background/50 hover:bg-background transition-all w-[130px]"
              />
            </div>
          </div>

          {/* Table */}
          <div className="border border-border/60 rounded-xl overflow-hidden shadow-sm bg-card/40">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/40 text-muted-foreground font-bold border-b border-border/40 uppercase tracking-wider text-[10px]">
                  <tr>
                    {showVolunteerFilter && <th className="py-3 px-4">Volunteer</th>}
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Punch In</th>
                    <th className="py-3 px-4">Punch Out</th>
                    <th className="py-3 px-4">Break Time</th>
                    <th className="py-3 px-4">Worked Hours</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40 font-medium">
                  {paginatedHistory.length > 0 ? (
                    paginatedHistory.map((row) => {
                      const punchInTime = row.punch_in ? new Date(row.punch_in).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }) : "-";
                      const punchOutTime = row.punch_out ? new Date(row.punch_out).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }) : "-";
                      const statusDetails = getStatusDetails(row.status);
                      
                      return (
                        <tr key={row.id} className="hover:bg-muted/10 transition-colors">
                          {showVolunteerFilter && (
                            <td className="py-3 px-4 font-semibold text-foreground">
                              {profilesById[row.user_id]?.display_name ?? profilesById[row.user_id]?.username ?? "Volunteer"}
                            </td>
                          )}
                          <td className="py-3 px-4 font-bold text-foreground">{row.date}</td>
                          <td className="py-3 px-4 text-muted-foreground">{punchInTime}</td>
                          <td className="py-3 px-4 text-muted-foreground">{punchOutTime}</td>
                          <td className="py-3 px-4 text-muted-foreground">{row.total_break_minutes}m</td>
                          <td className="py-3 px-4 text-foreground font-bold">{formatWorkedHours(row.worked_hours)}</td>
                          <td className="py-3 px-4">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider ${statusDetails.color}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${statusDetails.dotColor}`} />
                              {statusDetails.label.replace(" for the Day", "")}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={showVolunteerFilter ? 7 : 6} className="text-center py-10">
                        {renderEmptyState("No attendance logs matching your search.")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination Controls */}
          {filteredHistory.length > attPageSize && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-muted-foreground">
                Showing page <span className="font-bold text-foreground">{attPage}</span> of <span className="font-bold text-foreground">{totalAttPages}</span> ({filteredHistory.length} logs)
              </span>
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setAttPage((prev) => Math.max(1, prev - 1))}
                  disabled={attPage === 1}
                  className="h-8 w-8 p-0 rounded-lg"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setAttPage((prev) => Math.min(totalAttPages, prev + 1))}
                  disabled={attPage === totalAttPages}
                  className="h-8 w-8 p-0 rounded-lg"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

        </CardContent>
      </Card>
    </div>
  );
}
