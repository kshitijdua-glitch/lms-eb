import { useState, useMemo } from "react";
import { formatDateTime } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Shield, Search, Download } from "lucide-react";
import { useRole } from "@/contexts/RoleContext";
import { toast } from "sonner";
import { useAudit, buildActor } from "@/contexts/AuditContext";
import { buildCsv, downloadCsv, dateStamp } from "@/lib/csv";
import { ConfigurableTable } from "@/components/ConfigurableTable";
import type { ColumnDef } from "@/types/table";

type AuditEntry = {
  id: string; timestamp: string; actor: string; actorRole: string;
  actionType: string; target: string; before: string; after: string; reason: string;
};

const ago = (days: number, hour: number, minute = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

/** Earlier history, before this device started recording. */
const historicalLog: AuditEntry[] = [
  { id: "a1", timestamp: ago(2, 10, 30), actor: "Rohit Kapoor", actorRole: "cluster_head", actionType: "disposition_override", target: "Lead: Basant Kumar", before: "Closed Lost", after: "Contacted", reason: "Customer called back, interested" },
  { id: "a2", timestamp: ago(2, 9, 15), actor: "Rohit Kapoor", actorRole: "cluster_head", actionType: "config_change", target: "Allocation Rules", before: "Manual", after: "Round Robin", reason: "Even distribution across agents" },
  { id: "a3", timestamp: ago(3, 16, 0), actor: "Priya Shah", actorRole: "data_admin", actionType: "staff_deactivate", target: "Agent: Karan Singh", before: "Active", after: "Inactive", reason: "Resigned" },
  { id: "a4", timestamp: ago(3, 14, 20), actor: "Vikram Mehta", actorRole: "manager", actionType: "disposition_override", target: "Lead: Arjun Rao", before: "Declined", after: "Interested", reason: "Wrong lender selected, retry with ICICI Bank" },
  { id: "a5", timestamp: ago(3, 11, 0), actor: "Vikram Mehta", actorRole: "manager", actionType: "reassignment", target: "Lead: Sunita Devi", before: "Agent: Amit Verma", after: "Agent: Sneha Gupta", reason: "Agent on leave" },
  { id: "a6", timestamp: ago(4, 17, 30), actor: "Priya Shah", actorRole: "data_admin", actionType: "batch_upload", target: "Batch: RupeeQ_PL_GoogleAds_Dec18", before: "—", after: "238 valid rows", reason: "" },
  { id: "a7", timestamp: ago(4, 10, 0), actor: "Rahul Jain", actorRole: "agent", actionType: "log_call", target: "Lead: Mohd Irfan", before: "Contacted", after: "Hot Follow-Up", reason: "" },
  { id: "a8", timestamp: ago(5, 15, 0), actor: "Rohit Kapoor", actorRole: "cluster_head", actionType: "config_change", target: "Lead Sources", before: "—", after: "Added: Email Campaign", reason: "New channel onboarded" },
  { id: "a9", timestamp: ago(5, 9, 30), actor: "Priya Shah", actorRole: "data_admin", actionType: "mis_export", target: "Report: Lead Pipeline", before: "—", after: "130 rows", reason: "Monthly review" },
  { id: "a10", timestamp: ago(6, 14, 0), actor: "Anjali Kapoor", actorRole: "manager", actionType: "reassignment", target: "Lead: Kavita Mishra", before: "Agent: Deepak Nair", after: "Agent: Ravi Kumar", reason: "Workload balancing" },
];

const actionLabel = (a: string) => a.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
const ENTITY_LABEL: Record<string, string> = { lead: "Lead", batch: "Batch", stb: "Application", agent: "Staff", config: "Settings", report: "Report", follow_up: "Follow-up" };

const describe = (value?: Record<string, unknown>) => {
  if (!value) return "—";
  const parts = Object.entries(value)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => {
      const text = typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v) ? formatDateTime(v) : typeof v === "object" ? JSON.stringify(v) : String(v).replace(/_/g, " ");
      return `${actionLabel(k.replace(/([a-z])([A-Z])/g, "$1 $2"))}: ${text}`;
    });
  return parts.length ? parts.join(" · ") : "—";
};

const AuditTrailPage = () => {
  const { role } = useRole();
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("All");
  const [roleFilter, setRoleFilter] = useState("All");

  const { entries, logAudit } = useAudit();
  const canExport = role === "cluster_head" || role === "data_admin";

  // Everything recorded while working, newest first, followed by earlier history.
  const allEntries = useMemo<AuditEntry[]>(() => {
    const live: AuditEntry[] = entries.map(e => ({
      id: e.id,
      timestamp: e.timestamp,
      actor: e.actorName,
      actorRole: e.actorRole,
      actionType: e.action,
      target: `${ENTITY_LABEL[e.entityType] ?? "Record"}: ${e.entityLabel ?? e.entityId}`,
      before: describe(e.before),
      after: describe(e.after),
      reason: e.reason || e.notes || "",
    }));
    return [...live, ...historicalLog].sort((x, y) => new Date(y.timestamp).getTime() - new Date(x.timestamp).getTime());
  }, [entries]);

  const actionTypes = useMemo(() => ["All", ...Array.from(new Set(allEntries.map(e => e.actionType))).sort()], [allEntries]);
  const roles = useMemo(() => ["All", ...Array.from(new Set(allEntries.map(e => e.actorRole)))], [allEntries]);

  const handleExport = () => {
    const csv = buildCsv<AuditEntry>(
      [
        { key: "timestamp", label: "Timestamp", value: e => formatDateTime(e.timestamp) },
        { key: "actor", label: "User", value: e => e.actor },
        { key: "role", label: "Role", value: e => actionLabel(e.actorRole) },
        { key: "action", label: "Action", value: e => actionLabel(e.actionType) },
        { key: "target", label: "Record", value: e => e.target },
        { key: "before", label: "Before", value: e => e.before },
        { key: "after", label: "After", value: e => e.after },
        { key: "reason", label: "Reason / notes", value: e => e.reason },
      ],
      filtered,
    );
    downloadCsv(`RupeeQ_Audit_Trail_${dateStamp()}`, csv);
    logAudit({ ...buildActor(role), action: "audit_trail_export", entityType: "report", entityId: "audit-trail", entityLabel: "Audit Trail", after: { rows: filtered.length } });
    toast.success(`Audit trail downloaded · ${filtered.length} entries`);
  };

  const filtered = useMemo(() => {
    return allEntries.filter(e => {
      if (actionFilter !== "All" && e.actionType !== actionFilter) return false;
      if (roleFilter !== "All" && e.actorRole !== roleFilter) return false;
      if (search && !e.target.toLowerCase().includes(search.toLowerCase()) && !e.actor.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [allEntries, search, actionFilter, roleFilter]);

  const columns: ColumnDef<AuditEntry>[] = [
    { id: "timestamp", label: "Timestamp", render: (e) => <span className="text-xs text-muted-foreground whitespace-nowrap">{formatDateTime(e.timestamp)}</span> },
    { id: "actor", label: "Actor", render: (e) => <span className="font-medium text-sm">{e.actor}</span> },
    { id: "role", label: "Role", render: (e) => (
      <Badge variant="default" className="text-[10px]">{actionLabel(e.actorRole)}</Badge>
    )},
    { id: "action", label: "Action", render: (e) => <Badge variant="outline" className="text-[10px]">{actionLabel(e.actionType)}</Badge> },
    { id: "target", label: "Target", render: (e) => <span className="text-sm">{e.target}</span> },
    { id: "before", label: "Before", render: (e) => <span className="text-xs text-muted-foreground max-w-[220px] truncate block" title={e.before}>{e.before}</span> },
    { id: "after", label: "After", render: (e) => <span className="text-xs font-medium max-w-[260px] truncate block" title={e.after}>{e.after}</span> },
    { id: "reason", label: "Reason", render: (e) => <span className="text-xs text-muted-foreground max-w-[220px] truncate block" title={e.reason}>{e.reason || "—"}</span> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-2"><Shield className="h-6 w-6" /> Audit Trail</h1>
          <p className="text-muted-foreground text-sm">Every action taken in the system, with who did it and when. Entries cannot be edited or deleted.</p>
        </div>
        {canExport && (
          <Button variant="outline" onClick={handleExport}>
            <Download className="h-4 w-4 mr-1" /> Export CSV
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search actor or target..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={actionFilter} onValueChange={setActionFilter}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Action Type" /></SelectTrigger>
          <SelectContent>
            {actionTypes.map(a => <SelectItem key={a} value={a}>{a === "All" ? "All Actions" : actionLabel(a)}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Role" /></SelectTrigger>
          <SelectContent>
            {roles.map(r => <SelectItem key={r} value={r}>{r === "All" ? "All Roles" : actionLabel(r)}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <ConfigurableTable tableId="audit-trail" columns={columns} data={filtered} pageSize={25} />
        </CardContent>
      </Card>

      <div className="text-xs text-muted-foreground text-center">
        {filtered.length} of {allEntries.length} entries{!canExport && " · Export is limited to Cluster Head and Data Admin"}
      </div>
    </div>
  );
};

export default AuditTrailPage;
