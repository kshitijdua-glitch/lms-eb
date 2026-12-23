import { buildCsv, dateStamp, downloadCsv } from "@/lib/csv";
import { useState, useMemo } from "react";
import { agents, teams, getDispositionLabel, dispositionConfigs } from "@/data/mockData";
import { useLmsData } from "@/contexts/LmsDataContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { ConfigurableTable } from "@/components/ConfigurableTable";
import type { ColumnDef } from "@/types/table";

const managers = [
  { id: "mgr-1", name: "Vikram Mehta", teams: ["team-1"] },
  { id: "mgr-2", name: "Anjali Kapoor", teams: ["team-2"] },
];

type OrgReportRow = { manager: string; agent: string; category: string; disposition: string; count: number };

const OrgReportsPage = () => {
  const { leads } = useLmsData();
  const [managerFilter, setManagerFilter] = useState("all");
  const [agentFilter, setAgentFilter] = useState("all");

  const availableAgents = useMemo(() => {
    if (managerFilter !== "all") {
      const mgr = managers.find(m => m.id === managerFilter);
      return mgr ? agents.filter(a => mgr.teams.includes(a.teamId)) : [];
    }
    return agents;
  }, [managerFilter]);

  const reportData = useMemo(() => {
    let filtered = leads;
    if (managerFilter !== "all") {
      const mgr = managers.find(m => m.id === managerFilter);
      if (mgr) filtered = filtered.filter(l => mgr.teams.includes(l.assignedTeamId));
    }
    if (agentFilter !== "all") filtered = filtered.filter(l => l.assignedAgentId === agentFilter);

    const rows: OrgReportRow[] = [];
    const grouped = new Map<string, number>();

    filtered.forEach(l => {
      const agent = agents.find(a => a.id === l.assignedAgentId);
      const mgr = managers.find(m => m.teams.includes(l.assignedTeamId));
      const dc = dispositionConfigs.find(d => d.type === l.disposition);
      const key = `${mgr?.name || "—"}|${agent?.name || "—"}|${dc?.group || "Other"}|${dc?.label || l.disposition}`;
      grouped.set(key, (grouped.get(key) || 0) + 1);
    });

    grouped.forEach((count, key) => {
      const [manager, agent, category, disposition] = key.split("|");
      rows.push({ manager, agent, category, disposition, count });
    });

    return rows.sort((a, b) => a.manager.localeCompare(b.manager) || a.agent.localeCompare(b.agent));
  }, [leads, managerFilter, agentFilter]);

  const totalLeads = reportData.reduce((s, r) => s + r.count, 0);
  const mgrSummary = new Map<string, number>();
  reportData.forEach(r => mgrSummary.set(r.manager, (mgrSummary.get(r.manager) || 0) + r.count));

  const columns: ColumnDef<OrgReportRow>[] = [
    { id: "manager", label: "Manager", render: (r) => <span className="text-xs">{r.manager}</span> },
    { id: "agent", label: "Agent", render: (r) => <span className="text-xs">{r.agent}</span> },
    { id: "category", label: "Category", render: (r) => <span className="text-xs font-medium">{r.category}</span> },
    { id: "disposition", label: "Disposition", render: (r) => <span className="text-xs">{r.disposition}</span> },
    { id: "count", label: "Count", headerClassName: "text-right", render: (r) => <span className="text-right font-medium block">{r.count}</span> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Organisation Lead Count Report</h1>
          <p className="text-muted-foreground text-sm">{totalLeads} leads across organisation</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => {
          downloadCsv(`RupeeQ_Org_Lead_Report_${dateStamp()}`, buildCsv<OrgReportRow>([
            { key: "manager", label: "Manager", value: r => r.manager },
            { key: "agent", label: "Agent", value: r => r.agent },
            { key: "category", label: "Category", value: r => r.category },
            { key: "disposition", label: "Disposition", value: r => r.disposition },
            { key: "count", label: "Leads", value: r => r.count },
          ], reportData));
          toast.success(`${reportData.length} rows exported`);
        }}>
          <Download className="h-4 w-4 mr-1" /> Export CSV
        </Button>
      </div>

      <div className="flex gap-2 flex-wrap">
        <Select value={managerFilter} onValueChange={v => { setManagerFilter(v); setAgentFilter("all"); }}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Manager" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Managers</SelectItem>
            {managers.map(m => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={agentFilter} onValueChange={setAgentFilter}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Agent" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Agents</SelectItem>
            {availableAgents.map(a => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Card><CardContent className="p-4"><div className="text-2xl font-semibold tracking-tight">{totalLeads}</div><div className="text-xs text-muted-foreground">Total Leads</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-2xl font-semibold tracking-tight">{mgrSummary.size}</div><div className="text-xs text-muted-foreground">Managers</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-2xl font-semibold tracking-tight">{new Set(reportData.map(r => r.category)).size}</div><div className="text-xs text-muted-foreground">Disposition Categories</div></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Detailed Breakdown</CardTitle></CardHeader>
        <CardContent className="p-0">
          <ConfigurableTable tableId="org-reports" columns={columns} data={reportData} pageSize={25} />
        </CardContent>
      </Card>
    </div>
  );
};

export default OrgReportsPage;
