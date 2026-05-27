import { useEffect, useMemo, useState } from "react";
import { apiPost, dbDeleteMany, dbInsert, dbSelect } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useConfirm } from "@/components/ConfirmDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Search, FolderKanban, Sparkles, Pencil, User, Lock, Shield } from "lucide-react";
import { toast } from "sonner";
import MultiAssignSelect from "@/components/MultiAssignSelect";
import { cn } from "@/lib/utils";
import { useSyncReload } from "@/context/SyncContext";

interface Profile { 
  id: string; 
  username: string | null; 
  display_name: string | null; 
  parent_user_id: string | null; 
  login_enabled: boolean; 
  plaintext_password: string | null 
}
interface Role { user_id: string; role: "admin" | "user" | "sub_user" }
interface Item { id: string; name: string }
interface ProjectAssn { id: string; project_id: string; assigned_to: string }
interface SevaAssn { id: string; seva_type_id: string; assigned_to: string }

const getAvatarColor = (name: string) => {
  const colors = [
    "bg-red-500/10 text-red-600 dark:bg-red-950/20 dark:text-red-400 border-red-100 dark:border-red-900/30",
    "bg-orange-500/10 text-orange-600 dark:bg-orange-950/20 dark:text-orange-400 border-orange-100 dark:border-orange-900/30",
    "bg-amber-500/10 text-amber-600 dark:bg-amber-950/20 dark:text-amber-400 border-amber-100 dark:border-amber-900/30",
    "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/30",
    "bg-blue-500/10 text-blue-600 dark:bg-blue-950/20 dark:text-blue-400 border-blue-100 dark:border-blue-900/30",
    "bg-indigo-500/10 text-indigo-600 dark:bg-indigo-950/20 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/30",
    "bg-violet-500/10 text-violet-600 dark:bg-violet-950/20 dark:text-violet-400 border-violet-100 dark:border-violet-900/30",
    "bg-pink-500/10 text-pink-600 dark:bg-pink-950/20 dark:text-pink-400 border-pink-100 dark:border-pink-900/30",
  ];
  const hash = name.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return colors[hash % colors.length];
};

export default function UsersPage() {
  const { user, roles } = useAuth();
  const confirm = useConfirm();
  const isAdmin = roles.includes("admin");
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [allRoles, setAllRoles] = useState<Role[]>([]);
  const [projects, setProjects] = useState<Item[]>([]);
  const [sevas, setSevas] = useState<Item[]>([]);
  const [pAssn, setPAssn] = useState<ProjectAssn[]>([]);
  const [sAssn, setSAssn] = useState<SevaAssn[]>([]);
  const [search, setSearch] = useState("");
  const [filterRole, setFilterRole] = useState<string>("all");
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [newRole, setNewRole] = useState<"user" | "sub_user">(isAdmin ? "user" : "sub_user");
  const [parentId, setParentId] = useState<string>("");
  const [editTarget, setEditTarget] = useState<Profile | null>(null);
  const [editUsername, setEditUsername] = useState("");
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editPassword, setEditPassword] = useState("");

  const load = async () => {
    try {
      const [p, r, pr, sv, pa, sa] = await Promise.all([
        dbSelect<Profile>("profiles"),
        dbSelect<Role>("user_roles"),
        dbSelect<Item>("projects", { order: "name" }),
        dbSelect<Item>("seva_types", { order: "name" }),
        dbSelect<ProjectAssn>("project_assignments"),
        dbSelect<SevaAssn>("seva_type_assignments"),
      ]);
      setProfiles(p);
      setAllRoles(r);
      setProjects(pr);
      setSevas(sv);
      setPAssn(pa);
      setSAssn(sa);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to load users");
    }
  };
  useEffect(() => { load(); }, []);
  useSyncReload(load);

  const roleByUser = useMemo(() => {
    const m: Record<string, string> = {};
    allRoles.forEach((r) => (m[r.user_id] = r.role));
    return m;
  }, [allRoles]);

  const visible = useMemo(() => {
    return profiles.filter((p) => {
      if (p.id === user?.id) return false;
      if (!isAdmin && p.parent_user_id !== user?.id) return false;
      const r = roleByUser[p.id] ?? "";
      if (filterRole !== "all" && r !== filterRole) return false;
      if (search) {
        const hay = `${p.display_name ?? ""} ${p.username ?? ""}`.toLowerCase();
        if (!hay.includes(search.toLowerCase())) return false;
      }
      return true;
    });
  }, [profiles, isAdmin, user, search, filterRole, roleByUser]);

  const create = async () => {
    if (!username || !password) return toast.error("Username and password required");
    try {
      await apiPost("admin/create-user.php", {
        username,
        password,
        display_name: displayName || username,
        role: newRole,
        parent_user_id: newRole === "sub_user" && isAdmin ? parentId || null : undefined,
      });
    } catch (e: unknown) {
      return toast.error(e instanceof Error ? e.message : "Failed");
    }
    toast.success("Created");
    setOpen(false); setUsername(""); setPassword(""); setDisplayName(""); setParentId("");
    load();
  };

  const toggleLogin = async (p: Profile) => {
    try {
      await apiPost("admin/set-login.php", { target_user_id: p.id, enabled: !p.login_enabled });
    } catch (e: unknown) {
      return toast.error(e instanceof Error ? e.message : "Failed");
    }
    load();
  };

  const remove = async (p: Profile) => {
    const ok = await confirm({
      title: "Confirm Delete",
      description: `Are you sure you want to delete user "${p.display_name ?? p.username}"? This action cannot be undone.`,
    });
    if (!ok) return;
    try {
      await apiPost("admin/delete-user.php", { target_user_id: p.id });
    } catch (e: unknown) {
      return toast.error(e instanceof Error ? e.message : "Failed");
    }
    load();
  };

  const openEdit = (p: Profile) => {
    setEditTarget(p);
    setEditUsername(p.username ?? "");
    setEditDisplayName(p.display_name ?? "");
    setEditPassword("");
  };
  const saveEdit = async () => {
    if (!editTarget) return;
    try {
      await apiPost("admin/update-user.php", {
        target_user_id: editTarget.id,
        username: editUsername,
        display_name: editDisplayName,
        password: editPassword || undefined,
      });
    } catch (e: unknown) {
      return toast.error(e instanceof Error ? e.message : "Failed");
    }
    toast.success("Updated");
    setEditTarget(null);
    load();
  };

  const userParents = profiles.filter((p) => roleByUser[p.id] === "user");

  const syncProjects = async (targetUserId: string, desired: string[]) => {
    const current = pAssn.filter((a) => a.assigned_to === targetUserId);
    const currentIds = new Set(current.map((a) => a.project_id));
    const desiredSet = new Set(desired);
    const toRemove = current.filter((a) => !desiredSet.has(a.project_id)).map((a) => a.id);
    const toAdd = desired.filter((id) => !currentIds.has(id));
    if (toRemove.length) await dbDeleteMany("project_assignments", toRemove);
    for (const pid of toAdd) {
      await dbInsert("project_assignments", {
        project_id: pid,
        assigned_to: targetUserId,
        assigned_by: user!.id,
      });
    }
  };
  const syncSevas = async (targetUserId: string, desired: string[]) => {
    const current = sAssn.filter((a) => a.assigned_to === targetUserId);
    const currentIds = new Set(current.map((a) => a.seva_type_id));
    const desiredSet = new Set(desired);
    const toRemove = current.filter((a) => !desiredSet.has(a.seva_type_id)).map((a) => a.id);
    const toAdd = desired.filter((id) => !currentIds.has(id));
    if (toRemove.length) await dbDeleteMany("seva_type_assignments", toRemove);
    for (const sid of toAdd) {
      await dbInsert("seva_type_assignments", {
        seva_type_id: sid,
        assigned_to: targetUserId,
        assigned_by: user!.id,
      });
    }
  };

  return (
    <div className="sub-users-page animate-fade-in text-left">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-border/40">
        <div className="space-y-2">
          <h1 className="saas-page-title">
            {isAdmin ? "User Management" : "My Sub Users"}
            <span className="text-2xl leading-none">👥</span>
          </h1>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Team Credentials & Roles
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/30" />
            <span className="saas-page-subtitle">
              {isAdmin ? "Configure organization accounts and access scopes" : "Manage and track logins for your sub-users"}
            </span>
          </div>
        </div>

        {/* Create Dialog Trigger Button */}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="saas-btn-primary">
              <Plus className="h-5 w-5" /> New Account
            </Button>
          </DialogTrigger>
          <DialogContent className="saas-dialog-content text-left max-w-md">
            <DialogHeader>
              <DialogTitle className="text-xl font-extrabold text-foreground tracking-tight">
                Create {isAdmin ? "User / Sub User" : "Sub User"}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">Username</Label>
                <Input value={username} onChange={(e) => setUsername(e.target.value)} className="saas-dialog-input" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">Display name</Label>
                <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="saas-dialog-input" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">Password</Label>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="saas-dialog-input" />
              </div>
              {isAdmin && (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">Role</Label>
                    <Select value={newRole} onValueChange={(v: any) => setNewRole(v)}>
                      <SelectTrigger className="h-11 rounded-xl bg-background border-border/80"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="user">User (Supervisor)</SelectItem>
                        <SelectItem value="sub_user">Sub User (Volunteer)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {newRole === "sub_user" && (
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">Parent user (optional)</Label>
                      <Select value={parentId} onValueChange={setParentId}>
                        <SelectTrigger className="h-11 rounded-xl bg-background border-border/80"><SelectValue placeholder="Direct under Admin" /></SelectTrigger>
                        <SelectContent>
                          {userParents.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.display_name ?? p.username}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </>
              )}
            </div>
            <DialogFooter className="mt-4">
              <Button onClick={create} className="w-full saas-btn-primary h-11">
                Create Account
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Main Card with filters & list */}
      <div className="saas-dashboard-card p-6">
        <div className="space-y-6">
          
          {/* Controls: Search and filter dropdown */}
          <div className="saas-controls-row">
            <div className="saas-search-wrapper">
              <Input
                className="saas-search-input"
                placeholder="Search username or display name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Search className="saas-search-icon" />
            </div>
            {isAdmin && (
              <div className="w-full sm:w-[220px] shrink-0">
                <Select value={filterRole} onValueChange={setFilterRole}>
                  <SelectTrigger className="saas-select-trigger w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Roles</SelectItem>
                    <SelectItem value="user">Users (Supervisors)</SelectItem>
                    <SelectItem value="sub_user">Sub Users (Volunteers)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* List Section */}
          <div className="user-cards-grid pt-2">
            {visible.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-center bg-muted/10 border border-dashed border-border/60 rounded-2xl p-4">
                <User className="h-8 w-8 text-muted-foreground/35 mb-2 animate-pulse" />
                <p className="text-xs text-muted-foreground">No accounts found matching search filter.</p>
              </div>
            ) : (
              visible.map((p) => {
                const role = roleByUser[p.id] ?? "";
                const isSub = role === "sub_user";
                const currentProjectIds = pAssn.filter((a) => a.assigned_to === p.id).map((a) => a.project_id);
                const currentSevaIds = sAssn.filter((a) => a.assigned_to === p.id).map((a) => a.seva_type_id);
                const initials = (p.display_name ?? p.username ?? "U").slice(0, 2).toUpperCase();
                const avatarColor = getAvatarColor(p.display_name ?? p.username ?? "");

                return (
                  <div key={p.id} className="user-card-modern">
                    {/* User Card Top Row */}
                    <div className="user-card-header-row">
                      <div className="user-profile-info-group">
                        {/* Profile Initials Avatar */}
                        <div className={cn("user-avatar-modern", avatarColor)}>
                          {initials}
                        </div>
                        <div className="space-y-1.5">
                          <div className="user-display-name">
                            <span>{p.display_name ?? p.username}</span>
                            {/* Role Badge */}
                            <span className={cn(
                              "role-badge-modern",
                              role === "admin" && "role-badge-admin",
                              role === "user" && "role-badge-user",
                              role === "sub_user" && "role-badge-sub"
                            )}>
                              {role.replace("_", " ")}
                            </span>
                          </div>
                          <div className="user-username-tag">
                            @{p.username}
                          </div>
                          
                          {/* Plaintext Password Row for Admins */}
                          {isAdmin && p.plaintext_password && (
                            <div className="password-box-modern">
                              <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                              <span>Password:</span>
                              <span className="password-text-mono select-all">{p.plaintext_password}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Header Actions */}
                      <div className="user-card-actions-wrapper">
                        {/* Toggle active / login disabled state */}
                        <div className="ios-toggle-container">
                          <Switch 
                            checked={p.login_enabled} 
                            onCheckedChange={() => toggleLogin(p)}
                            id={`login-switch-${p.id}`}
                            className="ios-switch-modern"
                          />
                          <Label 
                            htmlFor={`login-switch-${p.id}`}
                            className="ios-toggle-label"
                          >
                            {p.login_enabled ? "Active" : "Suspended"}
                          </Label>
                        </div>

                        {/* Admin Action Buttons */}
                        {isAdmin && (
                          <div className="flex items-center gap-1">
                            <Button 
                              size="icon" 
                              variant="ghost" 
                              onClick={() => openEdit(p)}
                              className="saas-action-btn-ghost"
                            >
                              <Pencil className="h-4.5 w-4.5" />
                            </Button>
                            <Button 
                              size="icon" 
                              variant="ghost" 
                              onClick={() => remove(p)}
                              className="saas-action-btn-ghost delete"
                            >
                              <Trash2 className="h-4.5 w-4.5" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Project/Seva assignments for Sub-Users */}
                    {isSub && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-border/40">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-xs font-extrabold text-muted-foreground uppercase tracking-wider">
                            <FolderKanban className="h-4 w-4 text-primary" /> Project Scope
                          </div>
                          <MultiAssignSelect
                            options={projects.map((x) => ({ id: x.id, label: x.name }))}
                            value={currentProjectIds}
                            placeholder="Assign projects…"
                            emptyText="No projects assigned"
                            triggerClassName="h-11 rounded-xl bg-background hover:bg-background/80 border-border/80 text-xs shadow-sm"
                            onChange={async (next) => {
                              try { 
                                await syncProjects(p.id, next); 
                                toast.success("Projects updated"); 
                                load(); 
                              } catch (e: any) { 
                                toast.error(e.message ?? "Failed to update projects"); 
                              }
                            }}
                          />
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-xs font-extrabold text-muted-foreground uppercase tracking-wider">
                            <Sparkles className="h-4 w-4 text-primary" /> Seva Types scope
                          </div>
                          <MultiAssignSelect
                            options={sevas.map((x) => ({ id: x.id, label: x.name }))}
                            value={currentSevaIds}
                            placeholder="Assign seva types…"
                            emptyText="No seva types assigned"
                            triggerClassName="h-11 rounded-xl bg-background hover:bg-background/80 border-border/80 text-xs shadow-sm"
                            onChange={async (next) => {
                              try { 
                                await syncSevas(p.id, next); 
                                toast.success("Seva types updated"); 
                                load(); 
                              } catch (e: any) { 
                                toast.error(e.message ?? "Failed to update seva types"); 
                              }
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editTarget} onOpenChange={(o) => !o && setEditTarget(null)}>
        <DialogContent className="saas-dialog-content text-left max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-extrabold text-foreground tracking-tight">Edit User Profile</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">Username</Label>
              <Input value={editUsername} onChange={(e) => setEditUsername(e.target.value)} className="saas-dialog-input" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">Display name</Label>
              <Input value={editDisplayName} onChange={(e) => setEditDisplayName(e.target.value)} className="saas-dialog-input" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">New password</Label>
              <Input 
                type="text" 
                placeholder="Leave blank to keep current" 
                value={editPassword} 
                onChange={(e) => setEditPassword(e.target.value)} 
                className="saas-dialog-input"
              />
            </div>
          </div>
          <DialogFooter className="mt-4">
            <Button onClick={saveEdit} className="w-full saas-btn-primary h-11">
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
