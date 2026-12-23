import { useMemo, useState } from "react";
import { teams } from "@/data/mockData";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { KeyRound, Pencil, Plus, Search, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { ConfigurableTable } from "@/components/ConfigurableTable";
import { useLmsData } from "@/contexts/LmsDataContext";
import { useRole } from "@/contexts/RoleContext";
import { useAudit, buildActor } from "@/contexts/AuditContext";
import { addStaff, updateAgent, useStaff, validateStaff, type ClusterHeadStaff, type ManagerStaff, type NewStaffInput } from "@/lib/staffStore";
import type { ColumnDef } from "@/types/table";
import type { Agent } from "@/types/lms";

type AgentRow = Agent & { liveLeads: number; disbursed: number };
const emptyForm: NewStaffInput = { role: "agent", name: "", email: "", phone: "", teamId: "" };
const OPEN_STAGES = ["new", "contacted", "interested", "bank_selected", "stb_submitted", "approved"];

function IconAction({ label, onClick, children, tone }: { label: string; onClick: () => void; children: React.ReactNode; tone?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" className={`h-8 w-8 ${tone ?? ""}`} aria-label={label} onClick={onClick}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** One staff directory for Cluster Head and Data Admin: create, edit, deactivate and reactivate staff. */
export function StaffDirectory({ title = "Staff Management" }: { title?: string }) {
  const { agents, managers, clusterHeads } = useStaff();
  const { leads } = useLmsData();
  const { role } = useRole();
  const { logAudit } = useAudit();
  const actor = buildActor(role);

  const [search, setSearch] = useState("");
  const [form, setForm] = useState<NewStaffInput>(emptyForm);
  const [formError, setFormError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Agent | null>(null);
  const [deactivating, setDeactivating] = useState<Agent | null>(null);

  const q = search.trim().toLowerCase();
  const matches = (s: { name: string; email: string }) => !q || s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q);

  const agentRows = useMemo<AgentRow[]>(
    () =>
      agents.filter(matches).map(a => {
        const book = leads.filter(l => l.assignedAgentId === a.id);
        return { ...a, liveLeads: book.length, disbursed: book.filter(l => l.stage === "disbursed").length };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [agents.length, agents.map(a => `${a.status}${a.name}${a.teamId}${a.phone}`).join("|"), leads, q],
  );

  const openCreate = () => { setForm(emptyForm); setFormError(""); setShowCreate(true); };
  const openEdit = (a: Agent) => { setForm({ role: "agent", name: a.name, email: a.email, phone: a.phone, teamId: a.teamId }); setFormError(""); setEditing(a); };

  const submitCreate = () => {
    const error = validateStaff(form);
    if (error) { setFormError(error); return; }
    const id = addStaff(form);
    logAudit({ ...actor, action: "staff_create", entityType: "agent", entityId: id, entityLabel: form.name.trim(), after: { role: form.role, team: teams.find(t => t.id === form.teamId)?.name, status: "active" } });
    toast.success(`${form.name.trim()} added as ${form.role === "agent" ? "an agent" : "a manager"}`, { description: `A sign-in invitation was sent to ${form.email.trim().toLowerCase()}` });
    setShowCreate(false);
  };

  const submitEdit = () => {
    if (!editing) return;
    const error = validateStaff(form, editing.id);
    if (error) { setFormError(error); return; }
    updateAgent(editing.id, { name: form.name.trim(), phone: form.phone.trim(), teamId: form.teamId });
    logAudit({ ...actor, action: "staff_update", entityType: "agent", entityId: editing.id, entityLabel: form.name.trim(), before: { team: editing.teamName, phone: editing.phone }, after: { team: teams.find(t => t.id === form.teamId)?.name, phone: form.phone.trim() } });
    toast.success(`${form.name.trim()}'s details updated`);
    setEditing(null);
  };

  const setStatus = (a: Agent, status: "active" | "inactive") => {
    updateAgent(a.id, { status });
    logAudit({ ...actor, action: status === "active" ? "staff_reactivate" : "staff_deactivate", entityType: "agent", entityId: a.id, entityLabel: a.name, before: { status: a.status }, after: { status } });
    toast.success(status === "active" ? `${a.name} reactivated` : `${a.name} deactivated`, {
      description: status === "inactive" ? "Reassign their open leads from the leads screen." : undefined,
    });
    setDeactivating(null);
  };

  const resetPassword = (s: { name: string; email: string; id: string }) => {
    logAudit({ ...actor, action: "password_reset", entityType: "agent", entityId: s.id, entityLabel: s.name });
    toast.success(`Password reset link sent to ${s.email}`);
  };

  const agentCols: ColumnDef<AgentRow>[] = [
    { id: "name", label: "Name", render: a => <span className="font-medium">{a.name}</span> },
    { id: "email", label: "Email", render: a => <span className="text-sm text-muted-foreground">{a.email}</span> },
    { id: "phone", label: "Mobile", render: a => <span className="text-sm text-muted-foreground tabular-nums">{a.phone || "—"}</span> },
    { id: "team", label: "Team", render: a => <Badge variant="outline">{a.teamName}</Badge> },
    { id: "manager", label: "Manager", render: a => <span className="text-sm">{a.managerName || "—"}</span> },
    { id: "leads", label: "Leads", headerClassName: "text-right", render: a => <span className="block text-right tabular-nums">{a.liveLeads}</span> },
    { id: "disbursed", label: "Disbursed", headerClassName: "text-right", render: a => <span className="block text-right tabular-nums">{a.disbursed}</span> },
    { id: "status", label: "Status", render: a => <Badge>{a.status}</Badge> },
    { id: "actions", label: "Actions", locked: "end", render: a => (
      <div className="flex gap-0.5" onClick={e => e.stopPropagation()}>
        <IconAction label={`Edit ${a.name}`} onClick={() => openEdit(a)}><Pencil className="h-4 w-4" /></IconAction>
        <IconAction label={`Send password reset to ${a.name}`} onClick={() => resetPassword(a)}><KeyRound className="h-4 w-4" /></IconAction>
        {a.status === "active" ? (
          <IconAction label={`Deactivate ${a.name}`} tone="text-destructive hover:text-destructive" onClick={() => setDeactivating(a)}><UserX className="h-4 w-4" /></IconAction>
        ) : (
          <IconAction label={`Reactivate ${a.name}`} tone="text-success hover:text-success" onClick={() => setStatus(a, "active")}><UserCheck className="h-4 w-4" /></IconAction>
        )}
      </div>
    )},
  ];

  const managerCols: ColumnDef<ManagerStaff>[] = [
    { id: "name", label: "Name", render: m => <span className="font-medium">{m.name}</span> },
    { id: "email", label: "Email", render: m => <span className="text-sm text-muted-foreground">{m.email}</span> },
    { id: "phone", label: "Mobile", render: m => <span className="text-sm text-muted-foreground tabular-nums">{m.phone || "—"}</span> },
    { id: "teams", label: "Teams", render: m => <span className="text-sm">{m.teamIds.map(id => teams.find(t => t.id === id)?.name).filter(Boolean).join(", ") || "—"}</span> },
    { id: "agents", label: "Agents", headerClassName: "text-right", render: m => <span className="block text-right tabular-nums">{agents.filter(a => m.teamIds.includes(a.teamId) && a.status === "active").length}</span> },
    { id: "leads", label: "Leads", headerClassName: "text-right", render: m => <span className="block text-right tabular-nums">{leads.filter(l => m.teamIds.includes(l.assignedTeamId)).length}</span> },
    { id: "status", label: "Status", render: m => <Badge>{m.status}</Badge> },
    { id: "actions", label: "Actions", locked: "end", render: m => (
      <IconAction label={`Send password reset to ${m.name}`} onClick={() => resetPassword(m)}><KeyRound className="h-4 w-4" /></IconAction>
    )},
  ];

  const chCols: ColumnDef<ClusterHeadStaff>[] = [
    { id: "name", label: "Name", render: c => <span className="font-medium">{c.name}</span> },
    { id: "email", label: "Email", render: c => <span className="text-sm text-muted-foreground">{c.email}</span> },
    { id: "phone", label: "Mobile", render: c => <span className="text-sm text-muted-foreground tabular-nums">{c.phone}</span> },
    { id: "scope", label: "Scope", render: c => <span className="text-sm">{c.scope}</span> },
    { id: "status", label: "Status", render: c => <Badge>{c.status}</Badge> },
  ];

  const openBook = deactivating ? leads.filter(l => l.assignedAgentId === deactivating.id) : [];
  const openLeads = openBook.filter(l => OPEN_STAGES.includes(l.stage)).length;
  const openFollowUps = openBook.reduce((n, l) => n + l.followUps.filter(f => f.status === "pending").length, 0);
  const openApplications = openBook.reduce((n, l) => n + l.stbSubmissions.filter(s => ["submitted", "under_review", "approved"].includes(s.status)).length, 0);

  const staffForm = (isEdit: boolean) => (
    <div className="space-y-4">
      {!isEdit && (
        <div className="space-y-1.5">
          <Label htmlFor="staff-role">Role</Label>
          <Select value={form.role} onValueChange={v => setForm({ ...form, role: v as NewStaffInput["role"] })}>
            <SelectTrigger id="staff-role"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="agent">Agent</SelectItem>
              <SelectItem value="manager">Manager</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="staff-name">Full name</Label>
        <Input id="staff-name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Nikhil Bansal" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="staff-email">Work email</Label>
        <Input id="staff-email" type="email" value={form.email} disabled={isEdit} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="name@rupeeq.com" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="staff-phone">Mobile number</Label>
        <Input id="staff-phone" inputMode="numeric" maxLength={10} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value.replace(/\D/g, "") })} placeholder="10-digit mobile" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="staff-team">Team</Label>
        <Select value={form.teamId} onValueChange={v => setForm({ ...form, teamId: v })}>
          <SelectTrigger id="staff-team"><SelectValue placeholder="Select team" /></SelectTrigger>
          <SelectContent>
            {teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {formError && <p className="text-sm text-destructive" role="alert">{formError}</p>}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-muted-foreground text-sm">
            {agents.filter(a => a.status === "active").length} active agents · {managers.length} managers · {teams.length} teams
          </p>
        </div>
        <Button onClick={openCreate}><Plus className="h-4 w-4 mr-1" /> Add Staff</Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search by name or email" aria-label="Search staff" className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <Tabs defaultValue="agents">
        <TabsList>
          <TabsTrigger value="agents">Agents ({agentRows.length})</TabsTrigger>
          <TabsTrigger value="managers">Managers ({managers.filter(matches).length})</TabsTrigger>
          <TabsTrigger value="chs">Cluster Heads ({clusterHeads.filter(matches).length})</TabsTrigger>
        </TabsList>
        <TabsContent value="agents">
          <Card><CardContent className="p-0"><ConfigurableTable tableId="staff-agents-v2" columns={agentCols} data={agentRows} emptyMessage="No agents match your search" /></CardContent></Card>
        </TabsContent>
        <TabsContent value="managers">
          <Card><CardContent className="p-0"><ConfigurableTable tableId="staff-managers-v2" columns={managerCols} data={managers.filter(matches)} emptyMessage="No managers match your search" /></CardContent></Card>
        </TabsContent>
        <TabsContent value="chs">
          <Card><CardContent className="p-0"><ConfigurableTable tableId="staff-chs-v2" columns={chCols} data={clusterHeads.filter(matches)} emptyMessage="No cluster heads match your search" /></CardContent></Card>
        </TabsContent>
      </Tabs>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add staff member</DialogTitle>
            <DialogDescription>They receive a sign-in invitation on their work email.</DialogDescription>
          </DialogHeader>
          {staffForm(false)}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={submitCreate}>Add staff member</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={open => { if (!open) setEditing(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit {editing?.name}</DialogTitle>
            <DialogDescription>Update contact details or move the agent to another team.</DialogDescription>
          </DialogHeader>
          {staffForm(true)}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={submitEdit}>Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deactivating} onOpenChange={open => { if (!open) setDeactivating(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Deactivate {deactivating?.name}?</DialogTitle>
            <DialogDescription>They will no longer be able to sign in or receive new leads.</DialogDescription>
          </DialogHeader>
          <dl className="grid grid-cols-3 gap-3 text-center">
            {[["Open leads", openLeads], ["Pending follow-ups", openFollowUps], ["Open applications", openApplications]].map(([label, value]) => (
              <div key={label as string} className="rounded-md border border-border p-3">
                <dd className="text-xl font-semibold tabular-nums">{value}</dd>
                <dt className="text-xs text-muted-foreground mt-0.5">{label}</dt>
              </div>
            ))}
          </dl>
          {openLeads > 0 && <p className="text-sm text-muted-foreground">Reassign these leads after deactivation so no customer is left without an owner.</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeactivating(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deactivating && setStatus(deactivating, "inactive")}>Deactivate</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
