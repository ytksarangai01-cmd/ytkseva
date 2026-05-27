import { useEffect, useMemo, useState } from "react";
import { dbDelete, dbInsert, dbSelect, dbUpdate } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useConfirm } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Pencil, Trash2, Plus, Search, ChevronDown, X, Check, XCircle, HeartHandshake } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useSyncReload } from "@/context/SyncContext";

type Status = "pending" | "approved" | "rejected";

interface SevakSeva {
  id: string;
  name: string;
  description: string | null;
  assigned_users: string[];
  status: Status;
  is_active: boolean;
  created_by: string | null;
  approved_by: string | null;
  approved_at: string | null;
  rejected_reason: string | null;
  created_at: string;
  updated_at: string;
}

interface Profile {
  id: string;
  username: string | null;
  display_name: string | null;
  parent_user_id: string | null;
}

export default function SevakSevaPage() {
  const { user, roles } = useAuth();
  const confirm = useConfirm();
  const isAdmin = roles.includes("admin");
  const isUser = roles.includes("user");
  const isSubUser = roles.includes("sub_user") || (!isAdmin && !isUser);

  const [items, setItems] = useState<SevakSeva[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "approved" | "pending" | "rejected">("all");
  
  // Modal states
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SevakSeva | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [assignToUserIds, setAssignToUserIds] = useState<string[]>([]);
  const [itemStatus, setItemStatus] = useState<Status>("approved");
  const [isActive, setIsActive] = useState(true);

  // Search & Open state for assignee dropdown popover
  const [assignSearch, setAssignSearch] = useState("");
  const [assignOpen, setAssignOpen] = useState(false);

  const load = async () => {
    try {
      const [it, pr] = await Promise.all([
        dbSelect<SevakSeva>("sevak_seva", { order: "name" }),
        dbSelect<Profile>("profiles"),
      ]);
      setItems(it);
      setProfiles(pr);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Load failed");
    }
  };

  useEffect(() => {
    load();
  }, []);
  useSyncReload(load);

  const profilesById = useMemo(() => Object.fromEntries(profiles.map((p) => [p.id, p])), [profiles]);

  // Determine assignable users:
  // - Admin can assign to any other user/sub-user.
  // - Main User can assign to their own sub-users.
  const assignableUsers = useMemo(() => {
    if (isAdmin) return profiles.filter((p) => p.id !== user?.id);
    if (isUser) return profiles.filter((p) => p.parent_user_id === user?.id);
    return [];
  }, [profiles, isAdmin, isUser, user]);

  const filtered = useMemo(() => {
    return items.filter((it) => {
      // 1. Search text matching name or assigned users' usernames/display names
      if (search) {
        const query = search.toLowerCase();
        const matchesName = it.name.toLowerCase().includes(query);
        const matchesDescription = (it.description ?? "").toLowerCase().includes(query);
        const matchesAssignee = it.assigned_users.some((uid) => {
          const p = profilesById[uid];
          if (!p) return false;
          return (p.display_name ?? "").toLowerCase().includes(query) || (p.username ?? "").toLowerCase().includes(query);
        });
        if (!matchesName && !matchesDescription && !matchesAssignee) return false;
      }

      // 2. Status filter
      if (filterStatus !== "all" && it.status !== filterStatus) return false;

      return true;
    });
  }, [items, search, filterStatus, profilesById]);

  const startNew = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setAssignToUserIds([]);
    setItemStatus(isSubUser ? "pending" : "approved");
    setIsActive(true);
    setAssignSearch("");
    setOpen(true);
  };

  const startEdit = (it: SevakSeva) => {
    setEditing(it);
    setName(it.name);
    setDescription(it.description ?? "");
    setAssignToUserIds(it.assigned_users);
    setItemStatus(it.status);
    setIsActive(it.is_active);
    setAssignSearch("");
    setOpen(true);
  };

  const save = async () => {
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }

    const payload: any = {
      name,
      description: description.trim() || null,
      assigned_users: assignToUserIds,
      is_active: isActive,
    };

    // Sub-users cannot set status; main-users/admins can set it.
    if (!isSubUser) {
      payload.status = itemStatus;
    } else {
      payload.status = "pending"; // Sub-users always force to pending
    }

    try {
      if (editing) {
        await dbUpdate("sevak_seva", editing.id, payload);
        toast.success("Saved successfully");
      } else {
        payload.created_by = user?.id;
        await dbInsert("sevak_seva", payload);
        toast.success("Created successfully");
      }
      setOpen(false);
      load();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    }
  };

  const remove = async (it: SevakSeva) => {
    const ok = await confirm({
      title: "Confirm Delete",
      description: `Are you sure you want to delete "${it.name}"? This action cannot be undone.`,
    });
    if (!ok) return;

    try {
      await dbDelete("sevak_seva", it.id);
      toast.success("Deleted successfully");
      load();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Delete failed");
    }
  };

  const approve = async (it: SevakSeva) => {
    try {
      await dbUpdate("sevak_seva", it.id, {
        status: "approved",
        rejected_reason: null,
        approved_by: user!.id,
        approved_at: new Date().toISOString(),
      });
      toast.success("Approved successfully");
      load();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed");
    }
  };

  const reject = async (it: SevakSeva) => {
    const reason = window.prompt("Reason for rejection (optional):") ?? "";
    try {
      await dbUpdate("sevak_seva", it.id, { status: "rejected", rejected_reason: reason || null });
      toast.success("Rejected successfully");
      load();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed");
    }
  };

  const StatusBadge = ({ s }: { s: Status }) => {
    return (
      <span className={cn(
        "saas-status-badge shadow-sm",
        s === "pending" && "saas-badge-pending",
        s === "approved" && "saas-badge-approved",
        s === "rejected" && "saas-badge-rejected"
      )}>
        <span className="saas-status-dot" />
        <span className="capitalize">{s}</span>
      </span>
    );
  };

  const filteredAssignable = useMemo(() => {
    const q = assignSearch.trim().toLowerCase();
    if (!q) return assignableUsers;
    return assignableUsers.filter((u) => {
      const label = (u.display_name ?? u.username ?? "").toLowerCase();
      return label.includes(q);
    });
  }, [assignableUsers, assignSearch]);

  const toggleAssignee = (id: string) => {
    setAssignToUserIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAllVisible = () => {
    const ids = filteredAssignable.map((u) => u.id);
    setAssignToUserIds((prev) => Array.from(new Set([...prev, ...ids])));
  };

  const clearAll = () => setAssignToUserIds([]);

  return (
    <div className="named-items-dashboard animate-fade-in text-left">
      {/* Page Header */}
      <div className="saas-page-header-wrapper">
        <div className="space-y-2">
          <h1 className="saas-page-title">
            Sevak Seva
            <span className="text-2xl leading-none">🤝</span>
          </h1>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Volunteer & Service Alignment
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/30" />
            <span className="saas-page-subtitle">
              Manage selfless services and volunteer tasks.
            </span>
          </div>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={startNew} className="saas-btn-primary">
              <Plus className="h-5 w-5" /> Add Sevak Seva
            </Button>
          </DialogTrigger>
          <DialogContent className="saas-dialog-content text-left max-w-md">
            <DialogHeader>
              <DialogTitle className="text-xl font-extrabold text-foreground tracking-tight">
                {editing ? "Edit" : "New"} Sevak Seva
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-3">
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">Sevak Seva Name <span className="text-destructive">*</span></Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Temple Seva, Free Kitchen" className="saas-dialog-input" autoFocus />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="desc" className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">Description</Label>
                <Textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Provide optional details about this seva..." className="saas-dialog-input resize-none h-20" />
              </div>
              
              {assignableUsers.length > 0 && (
                <div className="space-y-2">
                  <Label className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">Assign to Users</Label>
                  <Popover open={assignOpen} onOpenChange={setAssignOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full justify-between font-normal h-11 rounded-xl bg-background border-border/80 text-xs shadow-sm hover:bg-background/80"
                      >
                        <span className="truncate text-left font-semibold">
                          {assignToUserIds.length === 0
                            ? "Select users…"
                            : `Assigned to ${assignToUserIds.length} user${assignToUserIds.length > 1 ? "s" : ""}`}
                        </span>
                        <ChevronDown className="h-4 w-4 opacity-50 shrink-0 ml-2" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0 shadow-lg border border-border/80 rounded-xl" align="start">
                      <div className="p-2 border-b bg-muted/15">
                        <div className="relative">
                          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground/60" />
                          <Input
                            className="pl-8.5 h-9 rounded-lg text-xs"
                            placeholder="Search users…"
                            value={assignSearch}
                            onChange={(e) => setAssignSearch(e.target.value)}
                          />
                        </div>
                        <div className="flex items-center justify-between mt-2 text-[10px]">
                          <Button type="button" variant="ghost" size="sm" className="h-6 px-2 font-bold text-primary hover:text-primary hover:bg-primary/5" onClick={selectAllVisible}>
                            Select all
                          </Button>
                          <Button type="button" variant="ghost" size="sm" className="h-6 px-2 font-bold text-muted-foreground hover:bg-muted/10" onClick={clearAll}>
                            Clear
                          </Button>
                        </div>
                      </div>
                      <ScrollArea className="h-48">
                        <div className="p-1.5 space-y-0.5">
                          {filteredAssignable.length === 0 && (
                            <div className="p-3 text-xs text-muted-foreground text-center">No users found</div>
                          )}
                          {filteredAssignable.map((u) => {
                            const checked = assignToUserIds.includes(u.id);
                            const role = u.parent_user_id ? "Sub User" : "User";
                            return (
                              <label
                                key={u.id}
                                className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-muted/40 cursor-pointer transition-colors"
                              >
                                <Checkbox
                                  checked={checked}
                                  onCheckedChange={() => toggleAssignee(u.id)}
                                />
                                <div className="flex flex-col min-w-0">
                                  <span className="text-xs font-semibold truncate text-foreground">{u.display_name ?? u.username}</span>
                                  <span className="text-[9px] text-muted-foreground">@{u.username} ({role})</span>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </ScrollArea>
                    </PopoverContent>
                  </Popover>

                  {assignToUserIds.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2 max-h-[100px] overflow-y-auto p-1 border border-dashed border-border/80 rounded-xl bg-muted/10">
                      {assignToUserIds.map((id, idx) => {
                        const p = profilesById[id];
                        const label = p?.display_name ?? p?.username ?? "Unknown";
                        return (
                          <Badge key={id} variant="secondary" className="gap-1 pr-1 bg-background hover:bg-background/80 border text-[10px] py-0.5 rounded-lg">
                            <span className="text-[9px] opacity-75 font-mono">{idx + 1}.</span>
                            <span className="font-semibold">{label}</span>
                            <button
                              type="button"
                              onClick={() => toggleAssignee(id)}
                              className="ml-1 rounded-sm hover:bg-muted p-0.5"
                              aria-label={`Remove ${label}`}
                            >
                              <X className="h-3 w-3 text-muted-foreground" />
                            </button>
                          </Badge>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {!isSubUser && (
                <div className="space-y-1.5">
                  <Label htmlFor="status" className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">Status</Label>
                  <Select value={itemStatus} onValueChange={(v: any) => setItemStatus(v)}>
                    <SelectTrigger id="status" className="saas-dialog-input text-left h-11"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="approved">Approved</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="flex items-center justify-between bg-muted/20 border border-border/40 p-3 rounded-xl">
                <div className="space-y-0.5">
                  <Label htmlFor="active" className="text-xs font-bold text-foreground cursor-pointer">Active Status</Label>
                  <p className="text-[10px] text-muted-foreground">Whether this seva is currently active.</p>
                </div>
                <Switch id="active" checked={isActive} onCheckedChange={setIsActive} className="ios-switch-modern" />
              </div>
            </div>
            <DialogFooter className="mt-4">
              <Button onClick={save} className="w-full saas-btn-primary h-11">
                Save Changes
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      
      {/* Main Dashboard Card with search & filter */}
      <div className="saas-dashboard-card p-6">
        <div className="space-y-6">
          {/* Controls: Search and filter dropdown */}
          <div className="saas-controls-row">
            <div className="saas-search-wrapper">
              <Input 
                className="saas-search-input" 
                placeholder="Search by name, description, assigned user..." 
                value={search} 
                onChange={(e) => setSearch(e.target.value)} 
              />
              <Search className="saas-search-icon" />
            </div>
            <div className="w-full sm:w-[220px] shrink-0">
              <Select value={filterStatus} onValueChange={(v: any) => setFilterStatus(v)}>
                <SelectTrigger className="saas-select-trigger w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* List Section Grid */}
          <div className="seva-types-grid pt-2">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-center bg-muted/10 border border-dashed border-border/60 rounded-2xl p-4">
                <Search className="h-8 w-8 text-muted-foreground/35 mb-2 animate-pulse" />
                <p className="text-xs text-muted-foreground">No Sevak Seva items found.</p>
              </div>
            ) : (
              filtered.map((it) => {
                const creatorProfile = it.created_by ? profilesById[it.created_by] : null;
                const creatorIsMySubUser = !!creatorProfile && creatorProfile.parent_user_id === user?.id;
                const canEdit = isAdmin || it.created_by === user?.id || creatorIsMySubUser;
                const canApprove = !isSubUser && it.status === "pending" && (isAdmin || creatorIsMySubUser);
                
                const assigneeNames = it.assigned_users
                  .map((id) => profilesById[id]?.display_name ?? profilesById[id]?.username)
                  .filter(Boolean);

                return (
                  <div key={it.id} className={cn("seva-card-modern", !it.is_active && "opacity-60")}>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="seva-card-title truncate max-w-[250px] md:max-w-[400px]">
                          {it.name}
                        </span>
                        <StatusBadge s={it.status} />
                        {!it.is_active && (
                          <span className="saas-status-badge shadow-sm saas-badge-rejected">
                            <span className="saas-status-dot" />
                            <span>Inactive</span>
                          </span>
                        )}
                      </div>
                      {it.description && (
                        <p className="seva-card-subtitle text-[13px] font-normal leading-relaxed text-muted-foreground line-clamp-2">
                          {it.description}
                        </p>
                      )}
                      <div className="seva-card-subtitle flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-1">
                        <span className="flex items-center gap-1.5 bg-muted/40 px-2.5 py-0.5 rounded-lg border border-border/30 w-fit">
                          {assigneeNames.length > 0 ? (
                            <>👥 <span className="font-semibold text-foreground/80">Assigned to: {assigneeNames.join(", ")}</span></>
                          ) : (
                            <>🔒 <span className="font-semibold text-muted-foreground/80 text-[10px] uppercase tracking-wider">Unassigned</span></>
                          )}
                        </span>
                        {it.status === "rejected" && it.rejected_reason && (
                          <span className="text-red-500 font-semibold flex items-center gap-1">
                            ⚠️ Rejection Reason: <span className="font-bold underline text-foreground/90">{it.rejected_reason}</span>
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="saas-actions-wrapper">
                      {canApprove && (
                        <>
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            title="Approve" 
                            onClick={() => approve(it)} 
                            className="saas-action-btn-ghost approve text-green-600 hover:text-green-700 hover:bg-green-50"
                          >
                            <Check className="h-4.5 w-4.5" />
                          </Button>
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            title="Reject" 
                            onClick={() => reject(it)} 
                            className="saas-action-btn-ghost text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <XCircle className="h-4.5 w-4.5" />
                          </Button>
                        </>
                      )}
                      {canEdit && (
                        <>
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            title="Edit" 
                            onClick={() => startEdit(it)} 
                            className="saas-action-btn-ghost"
                          >
                            <Pencil className="h-4.5 w-4.5" />
                          </Button>
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            title="Delete" 
                            onClick={() => remove(it)} 
                            className="saas-action-btn-ghost delete text-destructive/80 hover:text-destructive"
                          >
                            <Trash2 className="h-4.5 w-4.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
