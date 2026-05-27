import { useEffect, useMemo, useState } from "react";
import { dbDelete, dbDeleteMany, dbInsert, dbSelect, dbUpdate, TableName } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useConfirm } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Pencil, Trash2, Plus, Search, ChevronDown, X, Check, XCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useSyncReload } from "@/context/SyncContext";

type Status = "pending" | "approved" | "rejected";
interface Item {
  id: string;
  name: string;
  is_global: boolean;
  owner_id: string | null;
  created_by: string | null;
  status: Status;
  rejected_reason: string | null;
}
interface Profile { id: string; username: string | null; display_name: string | null; parent_user_id: string | null }

export default function NamedItems({ table, title }: { table: "seva_types" | "projects"; title: string }) {
  const { user, roles } = useAuth();
  const confirm = useConfirm();
  const isAdmin = roles.includes("admin");
  const isUser = roles.includes("user");
  const isSubUser = roles.includes("sub_user") || (!isAdmin && !isUser);
  const assignTable = table === "projects" ? "project_assignments" : "seva_type_assignments";
  const fkCol = table === "projects" ? "project_id" : "seva_type_id";

  const [items, setItems] = useState<Item[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [assignmentsByItem, setAssignmentsByItem] = useState<Record<string, string[]>>({});
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "global" | "mine" | "assigned" | "pending" | "approved" | "rejected">("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [name, setName] = useState("");
  const [isGlobal, setIsGlobal] = useState(false);
  // Assignment selection — multi-select
  const [assignToUserIds, setAssignToUserIds] = useState<string[]>([]);
  const [assignSearch, setAssignSearch] = useState("");
  const [assignOpen, setAssignOpen] = useState(false);

  const load = async () => {
    try {
      const [it, pr, asn] = await Promise.all([
        dbSelect<Item>(table, { order: "name" }),
        dbSelect<Profile>("profiles"),
        dbSelect<Record<string, string>>(assignTable as TableName),
      ]);
      setItems(it);
      setProfiles(pr);
      const map: Record<string, string[]> = {};
      asn.forEach((row) => {
        const k = row[fkCol];
        if (k) (map[k] ||= []).push(row.assigned_to);
      });
      setAssignmentsByItem(map);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Load failed");
    }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);
  useSyncReload(load);

  const profilesById = useMemo(() => Object.fromEntries(profiles.map((p) => [p.id, p])), [profiles]);

  // Users to whom an admin can assign (top-level users only — sub-users inherit)
  const assignableUsers = useMemo(() => {
    if (isAdmin) return profiles.filter((p) => !p.parent_user_id);
    if (isUser) return profiles.filter((p) => p.parent_user_id === user?.id);
    return [];
  }, [profiles, isAdmin, isUser, user]);

  const filtered = useMemo(() => {
    return items.filter((it) => {
      if (search && !it.name.toLowerCase().includes(search.toLowerCase())) return false;
      if (filter === "global" && !it.is_global) return false;
      if (filter === "mine" && it.owner_id !== user?.id) return false;
      if (filter === "assigned" && !(assignmentsByItem[it.id]?.length)) return false;
      if (filter === "pending" && it.status !== "pending") return false;
      if (filter === "approved" && it.status !== "approved") return false;
      if (filter === "rejected" && it.status !== "rejected") return false;
      return true;
    });
  }, [items, search, filter, user, assignmentsByItem]);

  const startNew = () => {
    setEditing(null); setName(""); setIsGlobal(false); setAssignToUserIds([]); setAssignSearch(""); setOpen(true);
  };
  const startEdit = (it: Item) => {
    setEditing(it); setName(it.name); setIsGlobal(it.is_global);
    // Pre-fill with all current assignments that are within the actor's assignable scope
    const current = (assignmentsByItem[it.id] ?? []).filter((id) =>
      assignableUsers.some((u) => u.id === id)
    );
    setAssignToUserIds(current);
    setAssignSearch("");
    setOpen(true);
  };

  const syncAssignments = async (itemId: string, targetUserIds: string[]) => {
    const existing = assignmentsByItem[itemId] ?? [];
    // Only manage assignees within the actor's scope; leave others (e.g. admin-made) untouched
    const scopeIds = new Set(assignableUsers.map((u) => u.id));
    const targetSet = new Set(targetUserIds);
    const toRemove = existing.filter((aid) => scopeIds.has(aid) && !targetSet.has(aid));
    const toAdd = targetUserIds.filter((tid) => !existing.includes(tid));
    const allRows = await dbSelect<{ id: string; assigned_to: string; project_id?: string; seva_type_id?: string }>(
      assignTable as TableName
    );
    const removeIds = allRows
      .filter((r) => (r as Record<string, string>)[fkCol] === itemId && toRemove.includes(r.assigned_to))
      .map((r) => r.id);
    if (removeIds.length) await dbDeleteMany(assignTable as TableName, removeIds);
    for (const tid of toAdd) {
      await dbInsert(assignTable as TableName, {
        [fkCol]: itemId,
        assigned_to: tid,
        assigned_by: user!.id,
      });
    }
  };

  const save = async () => {
    if (!name.trim()) return;
    let itemId = editing?.id;
    if (editing) {
      const creatorProfile = editing.created_by ? profilesById[editing.created_by] : null;
      const creatorIsMySubUser = !!creatorProfile && creatorProfile.parent_user_id === user?.id;
      const updatePayload: Record<string, unknown> = {
        name,
        is_global: isAdmin ? isGlobal : editing.is_global,
      };
      // Parent reassigning away from creator: transfer ownership so item vanishes from creator's tab
      if (
        isUser &&
        creatorIsMySubUser &&
        editing.created_by &&
        assignToUserIds.length > 0 &&
        !assignToUserIds.includes(editing.created_by)
      ) {
        updatePayload.owner_id = user!.id;
      }
      try {
        await dbUpdate(table, editing.id, updatePayload);
      } catch (e: unknown) {
        return toast.error(e instanceof Error ? e.message : "Update failed");
      }
    } else {
      const payload: Record<string, unknown> = {
        name,
        is_global: isAdmin ? isGlobal : false,
      };
      if (!(isAdmin && isGlobal)) payload.owner_id = user!.id;
      try {
        const row = await dbInsert<{ id: string }>(table, payload);
        itemId = row.id;
      } catch (e: unknown) {
        return toast.error(e instanceof Error ? e.message : "Insert failed");
      }
    }
    // Manage user assignment (only when not global and user is admin or a parent user)
    if (itemId && !(isAdmin && isGlobal) && assignableUsers.length > 0) {
      try { await syncAssignments(itemId, assignToUserIds); }
      catch (e: any) { toast.error(e.message ?? "Assignment failed"); }
    }
    toast.success("Saved");
    setOpen(false); load();
  };

  const remove = async (it: Item) => {
    const ok = await confirm({
      title: "Confirm Delete",
      description: `Are you sure you want to delete "${it.name}"? This action cannot be undone.`,
    });
    if (!ok) return;
    try {
      await dbDelete(table, it.id);
      toast.success("Deleted");
      load();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Delete failed");
    }
  };

  const approve = async (it: Item) => {
    try {
      await dbUpdate(table, it.id, {
        status: "approved",
        rejected_reason: null,
        approved_by: user!.id,
        approved_at: new Date().toISOString(),
      });
      toast.success("Approved");
      load();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed");
    }
  };
  const reject = async (it: Item) => {
    const reason = window.prompt("Reason for rejection (optional):") ?? "";
    try {
      await dbUpdate(table, it.id, { status: "rejected", rejected_reason: reason || null });
      toast.success("Rejected");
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

  const showAssignField = !isGlobal && assignableUsers.length > 0;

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
            {title}
            <span className="text-2xl leading-none">{table === "projects" ? "📁" : "✨"}</span>
          </h1>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Management & Assignments
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/30" />
            <span className="saas-page-subtitle">
              {table === "projects" 
                ? "Configure project channels and align supervisor allocations" 
                : "Manage organization service scopes and seva categories"}
            </span>
          </div>
        </div>

        {/* Dialog for Add/Edit */}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="saas-btn-primary" onClick={startNew}>
              <Plus className="h-5 w-5" /> Add {title.replace(/s$/, "")}
            </Button>
          </DialogTrigger>
          <DialogContent className="saas-dialog-content text-left max-w-md">
            <DialogHeader>
              <DialogTitle className="text-xl font-extrabold text-foreground tracking-tight">
                {editing ? "Edit" : "Create"} {title.replace(/s$/, "")}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">Name</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} className="saas-dialog-input" autoFocus />
              </div>
              {isAdmin && (
                <div className="flex items-center justify-between bg-muted/20 border border-border/40 p-3 rounded-xl">
                  <div className="space-y-0.5">
                    <Label htmlFor="g" className="text-xs font-bold text-foreground cursor-pointer">Global</Label>
                    <p className="text-[10px] text-muted-foreground">Visible to everyone in the organization</p>
                  </div>
                  <Switch id="g" checked={isGlobal} onCheckedChange={setIsGlobal} className="ios-switch-modern" />
                </div>
              )}
              {showAssignField && (
                <div className="space-y-2">
                  <Label className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">Assign to users</Label>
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
                            return (
                              <label
                                key={u.id}
                                className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-muted/40 cursor-pointer transition-colors"
                              >
                                <Checkbox
                                  checked={checked}
                                  onCheckedChange={() => toggleAssignee(u.id)}
                                />
                                <span className="text-xs font-semibold truncate text-foreground">{u.display_name ?? u.username}</span>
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
                  <p className="text-[10px] text-muted-foreground/80 leading-normal">
                    Selected users (and their sub-users) will be able to see this {title.replace(/s$/, "").toLowerCase()}.
                  </p>
                </div>
              )}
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
                placeholder="Search name or keywords..." 
                value={search} 
                onChange={(e) => setSearch(e.target.value)} 
              />
              <Search className="saas-search-icon" />
            </div>
            <div className="w-full sm:w-[220px] shrink-0">
              <Select value={filter} onValueChange={(v: any) => setFilter(v)}>
                <SelectTrigger className="saas-select-trigger w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Items</SelectItem>
                  <SelectItem value="global">Global Scope</SelectItem>
                  <SelectItem value="mine">Created By Me</SelectItem>
                  <SelectItem value="assigned">Assigned Scope</SelectItem>
                  <SelectItem value="pending">Pending Approval</SelectItem>
                  <SelectItem value="approved">Approved Scope</SelectItem>
                  <SelectItem value="rejected">Rejected Scope</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* List Section Grid */}
          <div className="seva-types-grid pt-2">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-center bg-muted/10 border border-dashed border-border/60 rounded-2xl p-4">
                <Search className="h-8 w-8 text-muted-foreground/35 mb-2 animate-pulse" />
                <p className="text-xs text-muted-foreground">No records found matching search filters.</p>
              </div>
            ) : (
              filtered.map((it) => {
                const ownerProfile = it.owner_id ? profilesById[it.owner_id] : null;
                const ownerIsMySubUser = !!ownerProfile && ownerProfile.parent_user_id === user?.id;
                const creatorProfile = it.created_by ? profilesById[it.created_by] : null;
                const creatorIsMySubUser = !!creatorProfile && creatorProfile.parent_user_id === user?.id;
                const canEdit =
                  isAdmin ||
                  it.owner_id === user?.id ||
                  ownerIsMySubUser ||
                  it.created_by === user?.id ||
                  creatorIsMySubUser ||
                  (isSubUser && it.created_by === user?.id && (it.status === "pending" || it.status === "rejected"));
                const canDelete = isAdmin || creatorIsMySubUser || ownerIsMySubUser || it.owner_id === user?.id || it.created_by === user?.id;
                const canApprove = !isSubUser && it.status === "pending" && (isAdmin || creatorIsMySubUser || ownerIsMySubUser);
                const assigneeIds = assignmentsByItem[it.id] ?? [];
                const assigneeNames = assigneeIds
                  .map((id) => profilesById[id]?.display_name ?? profilesById[id]?.username)
                  .filter(Boolean);

                return (
                  <div key={it.id} className="seva-card-modern">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="seva-card-title truncate max-w-[250px] md:max-w-[400px]">
                          {it.name}
                        </span>
                        <StatusBadge s={it.status} />
                      </div>
                      
                      <div className="seva-card-subtitle flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-1">
                        <span className="flex items-center gap-1.5 bg-muted/40 px-2.5 py-0.5 rounded-lg border border-border/30 w-fit">
                          {it.is_global ? (
                            <>🌎 <span className="font-semibold text-primary/95 text-[10px] uppercase tracking-wider">Global</span></>
                          ) : assigneeNames.length ? (
                            <>👥 <span className="font-semibold text-foreground/80">Assigned to: {assigneeNames.join(", ")}</span></>
                          ) : (
                            <>🔒 <span className="font-semibold text-muted-foreground/80 text-[10px] uppercase tracking-wider">Private</span></>
                          )}
                        </span>
                        
                        {it.status === "rejected" && it.rejected_reason && (
                          <span className="text-red-500 font-semibold flex items-center gap-1">
                            ⚠️ Rejection Reason: <span className="font-bold underline text-foreground/90">{it.rejected_reason}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions and Controls */}
                    <div className="saas-actions-wrapper">
                      {canApprove && (
                        <>
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            title="Approve" 
                            onClick={() => approve(it)}
                            className="saas-action-btn-ghost approve text-green-600 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-950/20"
                          >
                            <Check className="h-4.5 w-4.5" />
                          </Button>
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            title="Reject" 
                            onClick={() => reject(it)}
                            className="saas-action-btn-ghost text-red-600 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
                          >
                            <XCircle className="h-4.5 w-4.5" />
                          </Button>
                        </>
                      )}
                      {canEdit && (
                        <Button 
                          size="icon" 
                          variant="ghost" 
                          title="Edit"
                          onClick={() => startEdit(it)}
                          className="saas-action-btn-ghost"
                        >
                          <Pencil className="h-4.5 w-4.5" />
                        </Button>
                      )}
                      {canDelete && (
                        <Button 
                          size="icon" 
                          variant="ghost" 
                          title="Delete"
                          onClick={() => remove(it)}
                          className="saas-action-btn-ghost delete"
                        >
                          <Trash2 className="h-4.5 w-4.5" />
                        </Button>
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
