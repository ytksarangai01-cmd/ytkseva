import { useEffect, useMemo, useState } from "react";
import { dbSelect } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { DashboardSkeleton } from "@/components/SkeletonLoader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  ListTodo,
  Clock,
  FolderKanban,
  Sparkles,
  HeartHandshake,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  User,
  Activity,
  Flame,
  Award,
  ChevronRight,
  Inbox,
  Coffee,
  Play,
  Square,
  CheckCircle,
  AlertCircle,
  Ban,
  Search,
  Download,
  ChevronLeft,
  RefreshCw
} from "lucide-react";
import { toast } from "sonner";
import { useSyncReload } from "@/context/SyncContext";
import { parseTasks, Attendance, BreakItem } from "@/lib/types";
import * as XLSX from "xlsx";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  PieChart,
  Pie,
  Cell
} from "recharts";

interface Profile { id: string; username: string | null; display_name: string | null; parent_user_id: string | null }
interface Project { id: string; name: string }
interface SevakSeva { id: string; name: string }
interface Seva { id: string; name: string }
interface Entry {
  id: string; entry_date: string; project_id: string | null; sevak_seva_id: string | null; seva_type_id: string | null;
  task: string | null; total_hours: number | null; created_by: string; assigned_to: string;
  start_date?: string | null; end_date?: string | null;
}

const ORANGE_COLORS = ['#EA580C', '#F97316', '#FB923C', '#FDBA74', '#FED7AA', '#FFEDD5', '#C2410C'];

const Dashboard = () => {
  const { profile, roles, user } = useAuth();
  const isAdmin = roles.includes("admin");
  const isUser = roles.includes("user");



  const [entries, setEntries] = useState<Entry[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [sevakSevas, setSevakSevas] = useState<SevakSeva[]>([]);
  const [sevas, setSevas] = useState<Seva[]>([]);

  // Filters
  const [fPerson, setFPerson] = useState("all");
  const [fProject, setFProject] = useState("all");
  const [fSevakSeva, setFSevakSeva] = useState("all");
  const [fSeva, setFSeva] = useState("all");
  const [fFrom, setFFrom] = useState("");
  const [fTo, setFTo] = useState("");

  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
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
      toast.error(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    loadDashboard();
  }, []);
  useSyncReload(() => loadDashboard());

  const profilesById = useMemo(() => Object.fromEntries(profiles.map((p) => [p.id, p])), [profiles]);
  const projectsById = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p])), [projects]);
  const sevakSevasById = useMemo(() => Object.fromEntries(sevakSevas.map((s) => [s.id, s])), [sevakSevas]);

  // People available in filter (admin: all; user: self+sub-users; sub-user: self only)
  const peopleOptions = useMemo(() => {
    if (isAdmin) return profiles;
    if (isUser) return profiles.filter((p) => p.id === user?.id || p.parent_user_id === user?.id);
    return profiles.filter((p) => p.id === user?.id);
  }, [profiles, isAdmin, isUser, user]);

  const filtered = useMemo(() => {
    return entries.filter((e) => {
      if (fPerson !== "all" && e.assigned_to !== fPerson) return false;
      if (fProject !== "all" && e.project_id !== fProject) return false;
      if (fSevakSeva !== "all" && e.sevak_seva_id !== fSevakSeva) return false;
      if (fSeva !== "all" && e.seva_type_id !== fSeva) return false;
      if (fFrom && e.entry_date < fFrom) return false;
      if (fTo && e.entry_date > fTo) return false;
      return true;
    });
  }, [entries, fPerson, fProject, fSevakSeva, fSeva, fFrom, fTo]);

  const totalHours = useMemo(
    () => Math.round(filtered.reduce((a, r) => a + (Number(r.total_hours) || 0), 0) * 100) / 100,
    [filtered]
  );

  // Allowed entries based on current user roles (to calculate trend compared to overall workspace trend)
  const allowedEntries = useMemo(() => {
    const allowedIds = new Set(peopleOptions.map(p => p.id));
    return entries.filter(e => allowedIds.has(e.assigned_to));
  }, [entries, peopleOptions]);

  // Trend comparisons (last 7 days vs previous 7 days)
  const trendStats = useMemo(() => {
    if (allowedEntries.length === 0) return { entriesChange: 0, hoursChange: 0 };
    const today = new Date();
    const formatD = (d: Date) => d.toISOString().split("T")[0];

    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(today.getDate() - 7);
    const twoWeeksAgo = new Date();
    twoWeeksAgo.setDate(today.getDate() - 14);

    const currentWeekEntries = allowedEntries.filter(e => e.entry_date >= formatD(oneWeekAgo) && e.entry_date <= formatD(today));
    const priorWeekEntries = allowedEntries.filter(e => e.entry_date >= formatD(twoWeeksAgo) && e.entry_date < formatD(oneWeekAgo));

    const currentHours = currentWeekEntries.reduce((a, r) => a + (Number(r.total_hours) || 0), 0);
    const priorHours = priorWeekEntries.reduce((a, r) => a + (Number(r.total_hours) || 0), 0);

    const entriesChange = priorWeekEntries.length > 0 
      ? Math.round(((currentWeekEntries.length - priorWeekEntries.length) / priorWeekEntries.length) * 100) 
      : currentWeekEntries.length > 0 ? 100 : 0;

    const hoursChange = priorHours > 0 
      ? Math.round(((currentHours - priorHours) / priorHours) * 100) 
      : currentHours > 0 ? 100 : 0;

    return {
      entriesChange,
      hoursChange,
    };
  }, [allowedEntries]);

  // Breakdowns
  const byPerson = useMemo(() => {
    const m: Record<string, number> = {};
    filtered.forEach((e) => { m[e.assigned_to] = (m[e.assigned_to] || 0) + (Number(e.total_hours) || 0); });
    return Object.entries(m).map(([id, h]) => ({
      name: profilesById[id]?.display_name ?? profilesById[id]?.username ?? "Unknown",
      hours: Math.round(h * 100) / 100,
    })).sort((a, b) => b.hours - a.hours);
  }, [filtered, profilesById]);

  const byProject = useMemo(() => {
    const m: Record<string, number> = {};
    filtered.forEach((e) => {
      const k = e.project_id ?? "_none";
      m[k] = (m[k] || 0) + (Number(e.total_hours) || 0);
    });
    return Object.entries(m).map(([id, h]) => ({
      name: id === "_none" ? "(No project)" : projectsById[id]?.name ?? "Unknown",
      hours: Math.round(h * 100) / 100,
    })).sort((a, b) => b.hours - a.hours);
  }, [filtered, projectsById]);

  const bySevakSeva = useMemo(() => {
    const m: Record<string, number> = {};
    filtered.forEach((e) => {
      const k = e.sevak_seva_id ?? "_none";
      m[k] = (m[k] || 0) + (Number(e.total_hours) || 0);
    });
    return Object.entries(m).map(([id, h]) => ({
      name: id === "_none" ? "(No sevak seva)" : sevakSevasById[id]?.name ?? "Unknown",
      hours: Math.round(h * 100) / 100,
    })).sort((a, b) => b.hours - a.hours);
  }, [filtered, sevakSevasById]);

  // Hours by Seva Type (Productivity Overview Chart)
  const bySevaType = useMemo(() => {
    const m: Record<string, number> = {};
    filtered.forEach((e) => {
      const k = e.seva_type_id ?? "_none";
      m[k] = (m[k] || 0) + (Number(e.total_hours) || 0);
    });
    const sevasById = Object.fromEntries(sevas.map((s) => [s.id, s]));
    return Object.entries(m)
      .map(([id, h]) => ({
        name: id === "_none" ? "Other Seva" : sevasById[id]?.name ?? "Unknown",
        hours: Math.round(h * 100) / 100,
      }))
      .filter((item) => item.hours > 0)
      .sort((a, b) => b.hours - a.hours);
  }, [filtered, sevas]);

  // Last 7 days chart data
  const weeklyHoursData = useMemo(() => {
    const days = [];
    const todayObj = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(todayObj.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      const dayName = d.toLocaleDateString("en-US", { weekday: "short" });
      days.push({ date: dateStr, name: dayName, hours: 0 });
    }

    filtered.forEach((e) => {
      if (e.entry_date) {
        const match = days.find((day) => day.date === e.entry_date);
        if (match) {
          match.hours += Number(e.total_hours) || 0;
        }
      }
    });

    return days.map(d => ({ ...d, hours: Math.round(d.hours * 100) / 100 }));
  }, [filtered]);

  // Task checklist completion rate calculation
  const taskStats = useMemo(() => {
    let totalTasks = 0;
    let completedTasks = 0;
    filtered.forEach((e) => {
      if (e.task) {
        const parsed = parseTasks(e.task);
        parsed.forEach((t) => {
          totalTasks++;
          if (t.completed) completedTasks++;
          if (t.subtasks) {
            t.subtasks.forEach((st) => {
              totalTasks++;
              if (st.completed) completedTasks++;
            });
          }
        });
      }
    });
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 100;
    return { totalTasks, completedTasks, completionRate };
  }, [filtered]);

  // Find most active day of week
  const mostProductiveDay = useMemo(() => {
    const dayHours = [0, 0, 0, 0, 0, 0, 0]; // Sun=0, Mon=1, etc.
    filtered.forEach((e) => {
      if (e.entry_date) {
        const parts = e.entry_date.split("-").map(Number);
        if (parts.length === 3) {
          const d = new Date(parts[0], parts[1] - 1, parts[2]);
          const day = d.getDay();
          dayHours[day] += Number(e.total_hours) || 0;
        }
      }
    });
    const maxHours = Math.max(...dayHours);
    if (maxHours === 0) return "None";
    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const bestIdx = dayHours.indexOf(maxHours);
    return dayNames[bestIdx];
  }, [filtered]);

  // 5 Most recent entries in filtered list
  const recentActivities = useMemo(() => {
    return [...filtered]
      .sort((a, b) => b.entry_date.localeCompare(a.entry_date))
      .slice(0, 5);
  }, [filtered]);

  // Compute Workload Data for Workload Balancer & Resource Analytics
  const workloadData = useMemo(() => {
    const dataMap: Record<string, { high: number; medium: number; low: number; none: number; total: number }> = {};
    
    filtered.forEach((e) => {
      if (!e.assigned_to) return;
      if (!e.task) return;
      
      const parsed = parseTasks(e.task);
      parsed.forEach((t) => {
        if (!t.completed) {
          const priority = (t.priority || "none").toLowerCase();
          const key = e.assigned_to;
          if (!dataMap[key]) {
            dataMap[key] = { high: 0, medium: 0, low: 0, none: 0, total: 0 };
          }
          if (priority === "high") {
            dataMap[key].high++;
          } else if (priority === "medium") {
            dataMap[key].medium++;
          } else if (priority === "low") {
            dataMap[key].low++;
          } else {
            dataMap[key].none++;
          }
          dataMap[key].total++;
        }
      });
    });

    return Object.entries(dataMap)
      .map(([id, counts]) => {
        const p = profilesById[id];
        return {
          id,
          name: p?.display_name ?? p?.username ?? "Unknown Volunteer",
          high: counts.high,
          medium: counts.medium,
          low: counts.low,
          none: counts.none,
          total: counts.total,
        };
      })
      .filter((item) => item.total > 0)
      .sort((a, b) => b.total - a.total);
  }, [filtered, profilesById]);

  // Smart Insights summaries
  const smartInsights = useMemo(() => {
    const topProj = byProject[0]?.name ?? "None";
    const avgHours = filtered.length > 0 ? Math.round((totalHours / filtered.length) * 10) / 10 : 0;
    return {
      topProject: topProj,
      avgHours,
      mostProductiveDay,
      taskCompletionRate: taskStats.completionRate,
    };
  }, [byProject, totalHours, filtered, mostProductiveDay, taskStats]);

  const showPeopleFilter = peopleOptions.length > 1;

  // Custom tooltips for charts
  const CustomBarTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-card border border-border/80 p-2.5 rounded-xl shadow-lg text-xs leading-normal">
          <p className="font-semibold text-foreground mb-0.5">{label}</p>
          <div className="flex items-center gap-1.5 text-primary font-bold">
            <Clock className="h-3.5 w-3.5" />
            <span>{payload[0].value} hours</span>
          </div>
        </div>
      );
    }
    return null;
  };

  const CustomPieTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-card border border-border/80 p-2.5 rounded-xl shadow-lg text-xs leading-normal">
          <p className="font-semibold text-foreground mb-0.5">{data.name}</p>
          <div className="flex items-center gap-1.5 font-bold text-primary">
            <Clock className="h-3.5 w-3.5" />
            <span>{data.hours} hours</span>
          </div>
        </div>
      );
    }
    return null;
  };

  const CustomWorkloadTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-card border border-border/80 p-3.5 rounded-xl shadow-lg text-xs leading-normal min-w-[180px]">
          <p className="font-bold text-foreground mb-2 border-b border-border/50 pb-1.5">{data.name}</p>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-4 font-semibold text-foreground/90">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#EA580C]" />
                High Priority
              </span>
              <span>{data.high}</span>
            </div>
            <div className="flex items-center justify-between gap-4 font-semibold text-foreground/90">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
                Medium Priority
              </span>
              <span>{data.medium}</span>
            </div>
            <div className="flex items-center justify-between gap-4 font-semibold text-foreground/90">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#3B82F6]" />
                Low Priority
              </span>
              <span>{data.low}</span>
            </div>
            <div className="flex items-center justify-between gap-4 font-semibold text-foreground/90">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#9CA3AF]" />
                No Priority
              </span>
              <span>{data.none}</span>
            </div>
            <div className="flex items-center justify-between gap-4 font-extrabold text-primary border-t border-border/40 pt-1.5 mt-1.5">
              <span>Total Active Tasks</span>
              <span>{data.total}</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  const getFirstTaskText = (taskStr: string | null) => {
    if (!taskStr) return "Logged seva work";
    const parsed = parseTasks(taskStr);
    if (parsed.length > 0 && parsed[0].text) {
      return parsed[0].text;
    }
    return "Logged seva work";
  };

  const renderEmptyState = (message = "No hours logged for the selected filters.") => (
    <div className="flex flex-col items-center justify-center h-48 text-center bg-muted/10 border border-dashed border-border/60 rounded-xl p-4">
      <Inbox className="h-8 w-8 text-muted-foreground/35 mb-2" />
      <p className="text-xs text-muted-foreground">{message}</p>
    </div>
  );

  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-8 animate-fade-in text-left">
      {/* 1. DASHBOARD HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border/50">
        <div className="space-y-1">
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
            Welcome back, {profile?.display_name ?? profile?.username}
            <span className="text-xl">👋</span>
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Work Overview
            </span>
            <span className="h-1 w-1 rounded-full bg-border" />
            <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary uppercase tracking-wide border border-primary/20">
              {roles[0]?.replace("_", " ")}
            </span>
          </div>
        </div>
        
        {/* Productivity Summary Line */}
        <div className="flex items-center gap-3 bg-accent/30 border border-accent/60 px-4 py-3 rounded-2xl max-w-md shadow-sm">
          <div className="p-2 bg-primary/10 rounded-xl text-primary border border-primary/10 shrink-0">
            <Award className="h-5 w-5" />
          </div>
          <p className="text-xs text-foreground/90 leading-relaxed">
            Over the selected filter range, you have completed{" "}
            <span className="font-bold text-primary">{filtered.length} entries</span> representing{" "}
            <span className="font-bold text-primary">{totalHours} hours</span> of seva. Keep it up!
          </p>
        </div>
      </div>

      {/* 2. FILTER SECTION */}
      <Card className="border border-border/60 shadow-sm bg-card overflow-hidden">
        <CardHeader className="pb-3 pt-4 px-5 border-b border-border/50 flex flex-row items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          <CardTitle className="text-sm font-semibold tracking-tight text-foreground py-0.5">
            Filters & Control Center
          </CardTitle>
        </CardHeader>
        <CardContent className="p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            {showPeopleFilter && (
              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-muted-foreground">Person</Label>
                <Select value={fPerson} onValueChange={setFPerson}>
                  <SelectTrigger className="h-10 bg-background border-border/80 rounded-lg hover:border-primary/30 transition-all font-medium text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All People</SelectItem>
                    {peopleOptions.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.display_name ?? p.username}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5 text-left">
              <Label className="text-xs font-semibold text-muted-foreground">Project</Label>
              <Select value={fProject} onValueChange={setFProject}>
                <SelectTrigger className="h-10 bg-background border-border/80 rounded-lg hover:border-primary/30 transition-all font-medium text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Projects</SelectItem>
                  {projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 text-left">
              <Label className="text-xs font-semibold text-muted-foreground">Sevak Seva</Label>
              <Select value={fSevakSeva} onValueChange={setFSevakSeva}>
                <SelectTrigger className="h-10 bg-background border-border/80 rounded-lg hover:border-primary/30 transition-all font-medium text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sevak Seva</SelectItem>
                  {sevakSevas.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 text-left">
              <Label className="text-xs font-semibold text-muted-foreground">Seva Type</Label>
              <Select value={fSeva} onValueChange={setFSeva}>
                <SelectTrigger className="h-10 bg-background border-border/80 rounded-lg hover:border-primary/30 transition-all font-medium text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Seva Types</SelectItem>
                  {sevas.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 text-left">
              <Label className="text-xs font-semibold text-muted-foreground">From</Label>
              <Input
                type="date"
                value={fFrom}
                onChange={(e) => setFFrom(e.target.value)}
                className="h-10 bg-background border-border/80 rounded-lg hover:border-primary/30 transition-all text-xs"
              />
            </div>
            <div className="space-y-1.5 text-left">
              <Label className="text-xs font-semibold text-muted-foreground">To</Label>
              <Input
                type="date"
                value={fTo}
                onChange={(e) => setFTo(e.target.value)}
                className="h-10 bg-background border-border/80 rounded-lg hover:border-primary/30 transition-all text-xs"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. KPI SUMMARY CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          {
            label: "Entries",
            val: filtered.length,
            Icon: ListTodo,
            tint: "text-primary bg-primary/10 border-primary/20",
            trend: trendStats.entriesChange,
            trendLabel: "vs last week"
          },
          {
            label: "Total hours",
            val: `${totalHours}h`,
            Icon: Clock,
            tint: "text-success bg-success/10 border-success/20",
            trend: trendStats.hoursChange,
            trendLabel: "vs last week"
          },
          {
            label: "Projects",
            val: projects.length,
            Icon: FolderKanban,
            tint: "text-primary bg-accent/40 border-accent/60 text-accent-foreground",
            trend: null,
            trendLabel: "Active projects"
          },
          {
            label: "Sevak Seva",
            val: sevakSevas.length,
            Icon: HeartHandshake,
            tint: "text-success bg-success/10 border-success/20",
            trend: null,
            trendLabel: "Assigned groups"
          },
          {
            label: "Seva Types",
            val: sevas.length,
            Icon: Sparkles,
            tint: "text-warning bg-warning/10 border-warning/20 text-warning-foreground",
            trend: null,
            trendLabel: "Work categories"
          },
        ].map(({ label, val, Icon, tint, trend, trendLabel }) => (
          <Card key={label} className="stat-card border border-border/60 shadow-sm bg-card hover:-translate-y-1 transition-all duration-300">
            <CardContent className="p-5 flex flex-col justify-between h-full">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
                  <div className="text-2xl font-extrabold tracking-tight text-foreground">{val}</div>
                </div>
                <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border ${tint}`}>
                  <Icon className="h-4.5 w-4.5" />
                </span>
              </div>
              
              <div className="mt-3.5 pt-2.5 border-t border-border/40 flex items-center gap-1.5 text-[10px]">
                {trend !== null ? (
                  trend > 0 ? (
                    <span className="text-success font-bold flex items-center">
                      <ArrowUpRight className="h-3 w-3 mr-0.5" />
                      +{trend}%
                    </span>
                  ) : trend < 0 ? (
                    <span className="text-destructive font-bold flex items-center">
                      <ArrowDownRight className="h-3 w-3 mr-0.5" />
                      {trend}%
                    </span>
                  ) : (
                    <span className="text-muted-foreground font-semibold">0%</span>
                  )
                ) : (
                  <span className="text-primary font-bold">●</span>
                )}
                <span className="text-muted-foreground font-medium">{trendLabel}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* 4. ANALYTICS SECTION (MAIN CHARTS) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Weekly Hours Bar Chart */}
        <Card className="lg:col-span-2 border border-border/60 shadow-sm bg-card">
          <CardHeader className="pb-3 pt-5 px-6 border-b border-border/50">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5 text-left">
                <CardTitle className="text-base font-bold tracking-tight text-foreground">
                  Weekly Hours Analysis
                </CardTitle>
                <CardDescription className="text-xs">
                  Hours logged per day over the last 7 calendar days
                </CardDescription>
              </div>
              <div className="flex items-center gap-1 bg-primary/5 text-primary text-[10px] font-bold uppercase px-2 py-1 rounded-md border border-primary/10">
                <TrendingUp className="h-3.5 w-3.5" />
                Live Feed
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-6">
            {weeklyHoursData.some(d => d.hours > 0) ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyHoursData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                    <XAxis
                      dataKey="name"
                      stroke="#888888"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#888888"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(value) => `${value}h`}
                    />
                    <RechartsTooltip content={<CustomBarTooltip />} cursor={{ fill: "hsl(var(--muted)/0.3)", radius: 4 }} />
                    <Bar
                      dataKey="hours"
                      fill="hsl(var(--primary))"
                      radius={[4, 4, 0, 0]}
                      barSize={24}
                    >
                      {weeklyHoursData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.hours > 0 ? 'hsl(var(--primary))' : 'hsl(var(--muted)/0.5)'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : renderEmptyState("No hours logged in the past 7 days.")}
          </CardContent>
        </Card>

        {/* Productivity Overview (Seva Type Donut Chart) */}
        <Card className="border border-border/60 shadow-sm bg-card">
          <CardHeader className="pb-3 pt-5 px-6 border-b border-border/50">
            <div className="space-y-0.5 text-left">
              <CardTitle className="text-base font-bold tracking-tight text-foreground">
                Productivity Overview
              </CardTitle>
              <CardDescription className="text-xs">
                Seva distribution share by work category type
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-6 flex flex-col justify-center items-center h-[288px]">
            {bySevaType.length > 0 ? (
              <div className="w-full h-full flex flex-col justify-between">
                <div className="h-40 w-full relative flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={bySevaType}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={70}
                        paddingAngle={3}
                        dataKey="hours"
                      >
                        {bySevaType.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={ORANGE_COLORS[index % ORANGE_COLORS.length]} />
                        ))}
                      </Pie>
                      <RechartsTooltip content={<CustomPieTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  {/* Total indicator inside donut */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Total</span>
                    <span className="text-xl font-extrabold text-foreground leading-tight">{totalHours}h</span>
                  </div>
                </div>
                
                {/* Custom Minimal Legend */}
                <div className="grid grid-cols-2 gap-2 text-left pt-2 border-t border-border/40 overflow-y-auto max-h-16 scrollbar-thin">
                  {bySevaType.slice(0, 4).map((entry, index) => (
                    <div key={entry.name} className="flex items-center gap-1.5 text-[10px] truncate">
                      <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: ORANGE_COLORS[index % ORANGE_COLORS.length] }} />
                      <span className="truncate text-muted-foreground font-medium max-w-[70%]">{entry.name}</span>
                      <span className="text-foreground font-bold shrink-0">{entry.hours}h</span>
                    </div>
                  ))}
                  {bySevaType.length > 4 && (
                    <div className="text-[9px] text-muted-foreground italic flex items-center justify-center col-span-2">
                      +{bySevaType.length - 4} more categories
                    </div>
                  )}
                </div>
              </div>
            ) : renderEmptyState("No seva categories logged.")}
          </CardContent>
        </Card>
      </div>

      {/* Workload Balancer & Resource Analytics */}
      <Card className="border border-border/60 shadow-sm bg-card">
        <CardHeader className="pb-3 pt-5 px-6 border-b border-border/50">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5 text-left">
              <CardTitle className="text-base font-bold tracking-tight text-foreground">
                Workload Balancer & Resource Analytics
              </CardTitle>
              <CardDescription className="text-xs">
                Active tasks assigned to volunteers, segmented by priority class
              </CardDescription>
            </div>
            <div className="flex items-center gap-1.5 bg-primary/5 text-primary text-[10px] font-bold uppercase px-2.5 py-1 rounded-md border border-primary/10">
              <Activity className="h-3.5 w-3.5 animate-pulse" />
              Active Workload
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {workloadData.length > 0 ? (
            <div className="w-full" style={{ height: `${Math.max(200, workloadData.length * 45 + 50)}px` }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={workloadData}
                  margin={{ top: 5, right: 10, left: 10, bottom: 5 }}
                >
                  <XAxis
                    type="number"
                    stroke="#888888"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <YAxis
                    dataKey="name"
                    type="category"
                    stroke="#888888"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    width={100}
                  />
                  <RechartsTooltip
                    content={<CustomWorkloadTooltip />}
                    cursor={{ fill: "hsl(var(--muted)/0.3)", radius: 4 }}
                  />
                  <Bar dataKey="high" name="High" stackId="a" fill="#EA580C" barSize={16} />
                  <Bar dataKey="medium" name="Medium" stackId="a" fill="#F59E0B" barSize={16} />
                  <Bar dataKey="low" name="Low" stackId="a" fill="#3B82F6" barSize={16} />
                  <Bar dataKey="none" name="None" stackId="a" fill="#9CA3AF" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
              
              {/* Chart Legend */}
              <div className="flex flex-wrap items-center justify-center gap-6 mt-6 pt-4 border-t border-border/40 text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded bg-[#EA580C]" />
                  <span className="text-muted-foreground font-medium">High Priority</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded bg-[#F59E0B]" />
                  <span className="text-muted-foreground font-medium">Medium Priority</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded bg-[#3B82F6]" />
                  <span className="text-muted-foreground font-medium">Low Priority</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded bg-[#9CA3AF]" />
                  <span className="text-muted-foreground font-medium">No Priority</span>
                </div>
              </div>
            </div>
          ) : renderEmptyState("No active workload assigned to any volunteer.")}
        </CardContent>
      </Card>

      {/* Breakdown Progress Lists */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Hours by Person */}
        <Card className="border border-border/60 shadow-sm bg-card hover:shadow-md transition-shadow">
          <CardHeader className="pb-3.5 pt-4 px-5 border-b border-border/50 flex flex-row items-center gap-2">
            <User className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm font-bold tracking-tight text-foreground">
              Hours by Person
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            {byPerson.length === 0 ? renderEmptyState("No records found.") : (
              <div className="space-y-4 max-h-60 overflow-y-auto pr-1 scrollbar-thin">
                {byPerson.map((r) => {
                  const percent = totalHours > 0 ? Math.round((r.hours / totalHours) * 100) : 0;
                  return (
                    <div key={r.name} className="space-y-1.5 text-left">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="truncate text-foreground/80 max-w-[70%]">{r.name}</span>
                        <span className="text-foreground shrink-0 font-extrabold">
                          {r.hours}h <span className="text-muted-foreground/75 text-[10px] font-normal">({percent}%)</span>
                        </span>
                      </div>
                      <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all duration-500"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Hours by Project */}
        <Card className="border border-border/60 shadow-sm bg-card hover:shadow-md transition-shadow">
          <CardHeader className="pb-3.5 pt-4 px-5 border-b border-border/50 flex flex-row items-center gap-2">
            <FolderKanban className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm font-bold tracking-tight text-foreground">
              Hours by Project
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            {byProject.length === 0 ? renderEmptyState("No records found.") : (
              <div className="space-y-4 max-h-60 overflow-y-auto pr-1 scrollbar-thin">
                {byProject.map((r) => {
                  const percent = totalHours > 0 ? Math.round((r.hours / totalHours) * 100) : 0;
                  return (
                    <div key={r.name} className="space-y-1.5 text-left">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="truncate text-foreground/80 max-w-[70%]">{r.name}</span>
                        <span className="text-foreground shrink-0 font-extrabold">
                          {r.hours}h <span className="text-muted-foreground/75 text-[10px] font-normal">({percent}%)</span>
                        </span>
                      </div>
                      <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all duration-500"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Hours by Sevak Seva */}
        <Card className="border border-border/60 shadow-sm bg-card hover:shadow-md transition-shadow">
          <CardHeader className="pb-3.5 pt-4 px-5 border-b border-border/50 flex flex-row items-center gap-2">
            <HeartHandshake className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm font-bold tracking-tight text-foreground">
              Hours by Sevak Seva
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            {bySevakSeva.length === 0 ? renderEmptyState("No records found.") : (
              <div className="space-y-4 max-h-60 overflow-y-auto pr-1 scrollbar-thin">
                {bySevakSeva.map((r) => {
                  const percent = totalHours > 0 ? Math.round((r.hours / totalHours) * 100) : 0;
                  return (
                    <div key={r.name} className="space-y-1.5 text-left">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="truncate text-foreground/80 max-w-[70%]">{r.name}</span>
                        <span className="text-foreground shrink-0 font-extrabold">
                          {r.hours}h <span className="text-muted-foreground/75 text-[10px] font-normal">({percent}%)</span>
                        </span>
                      </div>
                      <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all duration-500"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>


      {/* 5. RECENT ACTIVITY & 6. SMART INSIGHTS GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Activity Panel */}
        <Card className="border border-border/60 shadow-sm bg-card">
          <CardHeader className="pb-4 pt-5 px-6 border-b border-border/50 flex flex-row items-center justify-between">
            <div className="space-y-0.5 text-left">
              <CardTitle className="text-base font-bold tracking-tight text-foreground">
                Recent Activity Log
              </CardTitle>
              <CardDescription className="text-xs">
                Real-time timeline of recent seva submissions
              </CardDescription>
            </div>
            <Activity className="h-4.5 w-4.5 text-primary animate-pulse" />
          </CardHeader>
          <CardContent className="p-6">
            {recentActivities.length === 0 ? renderEmptyState("No activities recorded.") : (
              <div className="relative border-l border-border/60 pl-4 space-y-6 text-left">
                {recentActivities.map((e, idx) => {
                  const person = profilesById[e.assigned_to]?.display_name ?? profilesById[e.assigned_to]?.username ?? "Unknown";
                  const projName = e.project_id ? (projectsById[e.project_id]?.name ?? "Unknown Project") : "General Seva";
                  const firstTask = getFirstTaskText(e.task);
                  const dateFormatted = new Date(e.entry_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                  const sevaType = e.seva_type_id ? sevas.find(s => s.id === e.seva_type_id)?.name : null;

                  return (
                    <div key={e.id} className="relative group">
                      {/* Timeline Dot */}
                      <span className="absolute -left-[23px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-primary bg-card flex items-center justify-center shadow-sm shrink-0 group-hover:scale-110 transition-transform">
                        <span className="h-1 w-1 rounded-full bg-primary" />
                      </span>
                      
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <p className="text-xs font-bold text-foreground">
                            {person} <span className="text-muted-foreground font-normal">logged</span> {e.total_hours ?? 0}h
                          </p>
                          <span className="text-[10px] text-muted-foreground flex items-center gap-1 font-medium bg-muted/60 px-2 py-0.5 rounded-full">
                            <Calendar className="h-3 w-3" />
                            {dateFormatted}
                          </span>
                        </div>
                        
                        <p className="text-xs text-muted-foreground leading-relaxed italic border-l-2 border-primary/20 pl-2.5 my-1">
                          "{firstTask}"
                        </p>
                        
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-md font-semibold border border-border/30">
                            {projName}
                          </span>
                          {sevaType && (
                            <span className="text-[10px] bg-primary/5 text-primary px-2 py-0.5 rounded-md font-semibold border border-primary/10">
                              {sevaType}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Smart Insights Widget */}
        <Card className="border border-border/60 shadow-sm bg-card overflow-hidden relative">
          {/* Subtle decorative background gradient */}
          <div className="absolute top-0 right-0 w-28 h-28 bg-gradient-to-bl from-primary/10 to-transparent rounded-bl-full pointer-events-none" />
          
          <CardHeader className="pb-4 pt-5 px-6 border-b border-border/50">
            <div className="space-y-0.5 text-left">
              <CardTitle className="text-base font-bold tracking-tight text-foreground flex items-center gap-2">
                <Sparkles className="h-4.5 w-4.5 text-primary" />
                Smart Insights
              </CardTitle>
              <CardDescription className="text-xs">
                Key performance stats computed from current filtered range
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-2 gap-4">
              {/* Insight 1: Most Active Project */}
              <div className="bg-muted/30 border border-border/40 p-4 rounded-xl flex flex-col justify-between text-left hover:border-primary/25 hover:bg-muted/40 transition-all duration-200">
                <div className="flex items-center gap-2 mb-2">
                  <span className="p-1.5 bg-primary/10 rounded-lg text-primary">
                    <FolderKanban className="h-4 w-4" />
                  </span>
                  <span className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Top Project</span>
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-extrabold text-foreground truncate" title={smartInsights.topProject}>
                    {smartInsights.topProject}
                  </div>
                  <p className="text-[9px] text-muted-foreground leading-none">Most active project by log hours</p>
                </div>
              </div>

              {/* Insight 2: Most Productive Day */}
              <div className="bg-muted/30 border border-border/40 p-4 rounded-xl flex flex-col justify-between text-left hover:border-primary/25 hover:bg-muted/40 transition-all duration-200">
                <div className="flex items-center gap-2 mb-2">
                  <span className="p-1.5 bg-success/10 rounded-lg text-success">
                    <Calendar className="h-4 w-4" />
                  </span>
                  <span className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Peak Day</span>
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-extrabold text-foreground truncate">
                    {smartInsights.mostProductiveDay}
                  </div>
                  <p className="text-[9px] text-muted-foreground leading-none">Day with the peak logged volume</p>
                </div>
              </div>

              {/* Insight 3: Average Entry Duration */}
              <div className="bg-muted/30 border border-border/40 p-4 rounded-xl flex flex-col justify-between text-left hover:border-primary/25 hover:bg-muted/40 transition-all duration-200">
                <div className="flex items-center gap-2 mb-2">
                  <span className="p-1.5 bg-warning/10 rounded-lg text-warning">
                    <Clock className="h-4 w-4" />
                  </span>
                  <span className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Avg Duration</span>
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-extrabold text-foreground">
                    {smartInsights.avgHours}h
                  </div>
                  <p className="text-[9px] text-muted-foreground leading-none">Average hours logged per entry</p>
                </div>
              </div>

              {/* Insight 4: Task Checklist Completion Rate */}
              <div className="bg-muted/30 border border-border/40 p-4 rounded-xl flex flex-col justify-between text-left hover:border-primary/25 hover:bg-muted/40 transition-all duration-200">
                <div className="flex items-center gap-2 mb-2">
                  <span className="p-1.5 bg-primary/10 rounded-lg text-primary">
                    <ListTodo className="h-4 w-4" />
                  </span>
                  <span className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Checklist Rate</span>
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-extrabold text-foreground">
                    {smartInsights.taskCompletionRate}%
                  </div>
                  <p className="text-[9px] text-muted-foreground leading-none">
                    {taskStats.totalTasks === 0 ? "No checklist items logged" : `${taskStats.completedTasks} of ${taskStats.totalTasks} tasks completed`}
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Encouraging Quote/Card */}
            <div className="mt-4 p-3 bg-gradient-to-r from-primary/5 to-accent/20 rounded-xl border border-primary/10 flex items-center gap-3">
              <Flame className="h-5 w-5 text-primary shrink-0 animate-bounce" />
              <p className="text-[10px] text-foreground/80 leading-normal text-left">
                Awesome work! Increasing your checklist rate improves project velocity. Add checklists to new logs to track tasks more accurately.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
