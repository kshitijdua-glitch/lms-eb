import { agents, getDispositionLabel, getProductLabel, getStageLabel, teams } from "@/data/mockData";
import { buildCsv, dateStamp, downloadCsv } from "@/lib/csv";
import { formatDate, leadCode } from "@/lib/format";
import type { Lead } from "@/types/lms";

/**
 * Lead list export without personal data: no name, mobile, email or PAN.
 * Leads are identified by their lead ID only.
 */
export function exportLeadsWithoutPii(leads: Lead[], filePrefix: string): number {
  const csv = buildCsv<Lead>(
    [
      { key: "id", label: "Lead ID", value: l => leadCode(l.id) },
      { key: "product", label: "Product", value: l => getProductLabel(l.productType) },
      { key: "amount", label: "Loan Amount", value: l => l.loanAmount },
      { key: "stage", label: "Stage", value: l => getStageLabel(l.stage) },
      { key: "disposition", label: "Last Disposition", value: l => (l.callLogs.length ? getDispositionLabel(l.disposition) : "") },
      { key: "priority", label: "Priority", value: l => l.priority.charAt(0).toUpperCase() + l.priority.slice(1) },
      { key: "agent", label: "Agent", value: l => agents.find(a => a.id === l.assignedAgentId)?.name ?? "" },
      { key: "team", label: "Team", value: l => teams.find(t => t.id === l.assignedTeamId)?.name ?? "" },
      { key: "source", label: "Source", value: l => l.leadSource },
      { key: "city", label: "City", value: l => l.city },
      { key: "allocated", label: "Allocated On", value: l => formatDate(l.allocatedAt) },
      { key: "activity", label: "Last Activity", value: l => formatDate(l.lastActivityAt) },
    ],
    leads,
  );
  downloadCsv(`${filePrefix}_${dateStamp()}`, csv);
  return leads.length;
}
