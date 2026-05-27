import { useState, useEffect } from "react";
import { Link, NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useSync } from "@/context/SyncContext";
import { Button } from "@/components/ui/button";
import { LogOut, LayoutDashboard, ListTodo, FolderKanban, Sparkles, Users, HeartHandshake, Bell, Sun, Moon, Clock, ChevronLeft, ChevronRight, Settings } from "lucide-react";
import logo from "@/assets/logo.jpg";
import { Diagnostics } from "@/components/Diagnostics";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { dbSelect, dbUpdate } from "@/lib/api";

const AppLayout = () => {
  const { profile, roles, signOut, user } = useAuth();
  const { connected, lastSyncedAt } = useSync();
  const nav = useNavigate();
  const location = useLocation();
  const isAdmin = roles.includes("admin");
  const isUser = roles.includes("user");
  const canManageUsers = isAdmin || isUser;

  const [isNavigating, setIsNavigating] = useState(false);
  const [timeStr, setTimeStr] = useState("");

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => localStorage.getItem("sidebarCollapsed") === "true");
  const toggleSidebar = () => {
    const nextCollapsed = !isSidebarCollapsed;
    setIsSidebarCollapsed(nextCollapsed);
    localStorage.setItem("sidebarCollapsed", String(nextCollapsed));
  };

  const sidebarLinks = [
    { to: "/", end: true, label: "Dashboard", icon: <LayoutDashboard className="h-5 w-5" /> },
    { to: "/entries", label: "Entries", icon: <ListTodo className="h-5 w-5" /> },
    { to: "/attendance", label: "Attendance", icon: <Clock className="h-5 w-5" /> },
    { to: "/projects", label: "Projects", icon: <FolderKanban className="h-5 w-5" /> },
    { to: "/sevak-seva", label: "Sevak Seva", icon: <HeartHandshake className="h-5 w-5" /> },
    { to: "/seva-types", label: "Seva Types", icon: <Sparkles className="h-5 w-5" /> },
    ...(canManageUsers ? [{ to: "/users", label: "Users", icon: <Users className="h-5 w-5" /> }] : [])
  ];

  useEffect(() => {
    setIsNavigating(true);
    const timer = setTimeout(() => {
      setIsNavigating(false);
    }, 350);
    return () => clearTimeout(timer);
  }, [location.pathname]);
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains("dark"));

  // Real-time user activity monitoring for "Away" status
  useEffect(() => {
    if (!user) return;

    let lastLogged = 0;
    const updateActivity = async () => {
      const now = Date.now();
      // Throttle updates to database to maximum once every 5 minutes
      if (now - lastLogged < 300000) return;
      lastLogged = now;

      try {
        const getLocalYYYYMMDD = () => {
          const d = new Date();
          const year = d.getFullYear();
          const month = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        };
        const dateStr = getLocalYYYYMMDD();
        
        const rows = await dbSelect<{ id: string }>("attendance", {
          eq: { user_id: user.id, date: dateStr },
        });
        if (rows[0]?.id) {
          await dbUpdate("attendance", rows[0].id, {
            last_activity_at: new Date().toISOString(),
          });
        }
      } catch {
        /* ignore — session/sync handles auth errors */
      }
    };

    // Events to monitor user activity
    const events = ["mousedown", "mousemove", "keypress", "scroll", "touchstart", "click"];
    events.forEach((ev) => window.addEventListener(ev, updateActivity, { passive: true }));
    
    // Log initial activity
    updateActivity();

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, updateActivity));
    };
  }, [user]);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (savedTheme === "dark" || (!savedTheme && prefersDark)) {
      document.documentElement.classList.add("dark");
      setIsDark(true);
    } else {
      document.documentElement.classList.remove("dark");
      setIsDark(false);
    }
  }, []);

  const toggleDarkMode = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  };

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setTimeStr(now.toLocaleDateString("en-US", { weekday: 'short', month: 'short', day: 'numeric' }) + ", " + now.toLocaleTimeString("en-US", { hour: '2-digit', minute: '2-digit', hour12: true }));
    };
    update();
    const id = setInterval(update, 30000);
    return () => clearInterval(id);
  }, []);

  const handleLogout = async () => {
    await signOut();
    nav("/login", { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-background">
      {/* 2026-Style Modern Collapsible Sidebar */}
      <aside 
        role="navigation"
        aria-label="Main Navigation"
        className={`fixed top-0 left-0 z-40 h-screen bg-white dark:bg-sidebar border-r border-[#F1F1F1] dark:border-sidebar-border shadow-[4px_0_20px_rgba(0,0,0,0.03)] rounded-r-[24px] flex flex-col justify-between transition-all duration-300 select-none pt-4 px-4 pb-5 ${isSidebarCollapsed ? "w-[80px]" : "w-[260px]"}`}
      >
        {/* Floating Circular Collapse Button */}
        <Button
          variant="outline"
          size="icon"
          onClick={toggleSidebar}
          className="absolute -right-[21px] top-6 z-50 h-[42px] w-[42px] rounded-full border border-[#F1F1F1] dark:border-sidebar-border bg-white dark:bg-sidebar shadow-[0_4px_12px_rgba(0,0,0,0.08)] hover:bg-[#FF6B1A] hover:text-white transition-all duration-200 cursor-pointer flex items-center justify-center text-muted-foreground dark:text-gray-400 hover:border-[#FF6B1A]"
        >
          {isSidebarCollapsed ? <ChevronRight className="h-4.5 w-4.5" /> : <ChevronLeft className="h-4.5 w-4.5" />}
        </Button>

        {/* Top Logo + Menu Section */}
        <div className="flex flex-col gap-4 w-full">
          {/* Logo Section */}
          <div className={`flex items-center gap-3 ${isSidebarCollapsed ? "justify-center" : "ml-3"} pb-3 border-b border-[#F1F1F1] dark:border-sidebar-border`}>
            <img src={logo} alt="Logo" className="h-10 w-10 object-contain rounded-xl shrink-0" />
            {!isSidebarCollapsed && (
              <div className="flex flex-col text-left leading-none gap-1">
                <span className="text-[22px] font-bold text-gray-800 dark:text-gray-100">Seva Tracker</span>
                <span className="text-[11px] text-muted-foreground uppercase font-bold tracking-wider">Work Management</span>
              </div>
            )}
          </div>

          {/* Navigation Links */}
          <nav className="flex flex-col gap-1.5 w-full">
            {sidebarLinks.map((link) => (
              <Tooltip key={link.to}>
                <TooltipTrigger asChild>
                  <NavLink 
                    to={link.to} 
                    end={link.end} 
                    className={({ isActive }) => 
                      `group relative flex items-center h-[44px] rounded-[12px] gap-[10px] mb-[6px] transition-all duration-250 cursor-pointer select-none w-full ` + 
                      (isActive 
                        ? "bg-[#FFF5EF] dark:bg-[#FF6B1A]/10 text-[#FF6B1A] font-semibold shadow-[0_2px_8px_rgba(255,107,26,0.08)]" 
                        : "bg-transparent text-black dark:text-gray-300 hover:bg-[#FAFAFA] dark:hover:bg-white/5 hover:text-[#FF6B1A] dark:hover:text-[#FF6B1A]"
                      ) +
                      (isSidebarCollapsed ? " justify-center px-0" : " justify-start px-3")
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {/* Icon with scale effect on hover */}
                        <span className={`flex items-center justify-center h-5 w-5 min-w-[20px] transition-transform duration-250 group-hover:scale-110 shrink-0 ${isActive ? "text-[#FF6B1A]" : "text-[#666] dark:text-gray-400 group-hover:text-[#FF6B1A]"}`}>
                          {link.icon}
                        </span>

                        {/* Label */}
                        {!isSidebarCollapsed && (
                          <span className={`transition-all duration-250 origin-left whitespace-nowrap text-[15px] font-medium leading-none w-auto opacity-100 ${isActive ? "text-[#FF6B1A]" : "text-black dark:text-gray-300 group-hover:text-[#FF6B1A]"}`}>
                            {link.label}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                </TooltipTrigger>
                {isSidebarCollapsed && (
                  <TooltipContent side="right" className="ml-2 bg-gray-900 text-white border-0 font-medium px-2.5 py-1.5 rounded-lg text-xs shadow-md">
                    {link.label}
                  </TooltipContent>
                )}
              </Tooltip>
            ))}
          </nav>
        </div>

        {/* Bottom User Profile Section */}
        <div className={`pt-4 border-t border-[#F1F1F1] dark:border-sidebar-border flex flex-col gap-3 w-full ${isSidebarCollapsed ? "items-center mt-2" : "p-3"}`}>
          <div className={`flex items-center ${isSidebarCollapsed ? "justify-center" : "justify-between"} w-full`}>
            <div className="flex items-center gap-2">
              {/* Profile Avatar */}
              <div className="h-10 w-10 bg-primary/10 text-primary border border-primary/20 rounded-full flex items-center justify-center font-bold text-sm tracking-wide shrink-0">
                {(profile?.display_name ?? profile?.username ?? "U")[0].toUpperCase()}
              </div>
              
              {/* Profile Details */}
              {!isSidebarCollapsed && (
                <div className="flex flex-col text-left leading-none gap-0.5 max-w-[120px] overflow-hidden">
                  <span className="text-sm font-bold text-foreground truncate">
                    {profile?.display_name ?? profile?.username}
                  </span>
                  <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground/80 truncate">
                    {roles[0]?.replace("_", " ")}
                  </span>
                </div>
              )}
            </div>

            {/* Quick Actions (Expanded Sidebar) */}
            {!isSidebarCollapsed && (
              <div className="flex items-center gap-0.5">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-destructive rounded-lg cursor-pointer"
                      onClick={handleLogout}
                    >
                      <LogOut className="h-4.5 w-4.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent className="bg-gray-900 text-white border-0 text-xs px-2 py-1 rounded-md">Logout</TooltipContent>
                </Tooltip>
              </div>
            )}
          </div>

          {/* Quick Actions (Collapsed Sidebar) */}
          {isSidebarCollapsed && (
            <div className="flex flex-col gap-2 mt-2 w-full items-center">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-destructive rounded-lg cursor-pointer"
                    onClick={handleLogout}
                  >
                    <LogOut className="h-4.5 w-4.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right" className="ml-2 bg-gray-900 text-white border-0 text-xs px-2 py-1 rounded-md">Logout</TooltipContent>
              </Tooltip>
            </div>
          )}
        </div>
      </aside>

      {/* Right Page Wrapper Shifted Dynamic by Sidebar Collapse */}
      <div className={`flex-1 flex flex-col min-w-0 min-h-screen transition-all duration-300 ${isSidebarCollapsed ? "pl-[80px]" : "pl-[260px]"}`}>
        {/* Sticky Page Header */}
        <header className="sticky top-0 z-30 w-full bg-gradient-to-br from-white/95 to-[#f7f7f7]/95 dark:from-[#1b1b22]/95 dark:to-[#131317]/95 border-b border-border/30 backdrop-blur-md shadow-sm transition-all duration-300">
          <div className="w-full max-w-[98%] 2xl:max-w-[1700px] mx-auto px-6 md:px-8 flex h-16 items-center justify-between">
            <div className="text-left">
              <span className="text-sm font-semibold text-muted-foreground capitalize">
                {location.pathname === "/" ? "dashboard" : location.pathname.substring(1).replace("-", " ")}
              </span>
            </div>
            
            <div className="flex items-center gap-4">
              {/* Live date-time widget */}
              {timeStr && (
                <div className="hidden lg:flex items-center gap-2 text-xs font-semibold text-muted-foreground/80 bg-muted/40 dark:bg-muted/10 border border-border/40 rounded-xl px-3 py-2 shadow-sm">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  <span>{timeStr}</span>
                </div>
              )}

              {/* Dark/Light mode toggle */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button 
                    variant="outline" 
                    size="icon" 
                    onClick={toggleDarkMode}
                    className="h-9 w-9 rounded-xl border border-border/60 bg-white/60 hover:bg-white dark:bg-card/60 dark:hover:bg-card hover:translate-y-[-2px] active:translate-y-0 transition-all duration-300 shadow-sm text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {isDark ? <Sun className="h-4 w-4 text-amber-500" /> : <Moon className="h-4 w-4 text-indigo-500" />}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Toggle Theme</TooltipContent>
              </Tooltip>

              <div
                className="hidden sm:flex items-center gap-2 text-[10px] font-semibold text-muted-foreground/90 bg-muted/30 border border-border/40 rounded-xl px-2.5 py-1.5"
                title={lastSyncedAt ? `Last sync ${lastSyncedAt.toLocaleTimeString()}` : "Syncing…"}
              >
                <span
                  className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`}
                />
                <span>{connected ? "Live" : "Reconnecting"}</span>
              </div>

              {/* Connection diagnostics button */}
              <Diagnostics />
            </div>
          </div>
        </header>

        {/* Scrollable Main Content */}
        <main className="flex-1 min-w-0 relative">
          {isNavigating && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/40 backdrop-blur-[3px] rounded-xl animate-fade-in">
              <div className="flex flex-col items-center gap-3 p-5 rounded-2xl bg-card/90 border border-border/50 shadow-elegant text-center select-none scale-95 transition-all">
                <div className="h-7 w-7 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  Loading Workspace...
                </span>
              </div>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
