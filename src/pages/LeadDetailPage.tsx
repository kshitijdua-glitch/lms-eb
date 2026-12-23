import { useParams, useNavigate } from "react-router-dom";
import { formatDate, formatDateTime, leadCode, followUpTypeLabel } from "@/lib/format";
import { leads, getLeadsForAgent, getDispositionLabel, getStageLabel, getProductLabel, dispositionGroups, lendingPartners, getAgentsForTeam, agents, teams } from "@/data/mockData";
import { useRole } from "@/contexts/RoleContext";
import { usePriorityConfig } from "@/contexts/PriorityConfigContext";
import { calculatePriorityScore, calculatePriority } from "@/utils/priorityEngine";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import {
  ArrowLeft, Phone, Send, Calculator, Clock, AlertTriangle,
  User, Edit2, Lock, FileText, Shield, CalendarIcon, Shuffle, Search, ChevronLeft, ChevronRight, RefreshCw,
  Building2, StickyNote, Plus, X, IndianRupee, Percent, CalendarDays, TrendingDown
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Slider } from "@/components/ui/slider";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from "recharts";
import { useAudit, buildActor } from "@/contexts/AuditContext";
import { getLeadLockState, can } from "@/lib/permissions";
import { evaluateAllPartners, DISPOSITION_BY_OUTCOME } from "@/lib/partnerEligibility";
import { usePartners } from "@/contexts/PartnersContext";
import { CheckCircle2, XCircle, Info, ShieldAlert, Loader2, List } from "lucide-react";
import { useLmsData } from "@/contexts/LmsDataContext";
import { useAuth } from "@/contexts/AuthContext";
import { CreditReportPanel } from "@/components/CreditReportPanel";
import { BureauError, fetchCreditReport } from "@/services/experianSandbox";
import { SubmissionHistoryPanel } from "@/components/SubmissionHistoryPanel";
import { PartnerApiError, STB_STATUS_LABEL, submitApplication } from "@/services/partnerApi";
import type { LeadStage, ProductType, STBSubmission } from "@/types/lms";

// Soft pill color map — clean tinted backgrounds for status chips
const SOFT_PILL: Record<string, string> = {
  new: "bg-blue-50 text-blue-700 border border-blue-100",
  contacted: "bg-amber-50 text-amber-700 border border-amber-100",
  interested: "bg-emerald-50 text-emerald-700 border border-emerald-100",
  bank_selected: "bg-primary-glow/10 text-primary border border-primary-glow/25",
  stb_submitted: "bg-primary/10 text-primary border border-primary/20",
  approved: "bg-emerald-50 text-emerald-700 border border-emerald-100",
  declined: "bg-rose-50 text-rose-700 border border-rose-100",
  disbursed: "bg-emerald-50 text-emerald-700 border border-emerald-100",
  closed_lost: "bg-slate-100 text-slate-600 border border-slate-200",
  hot: "bg-rose-50 text-rose-700 border border-rose-100",
  warm: "bg-amber-50 text-amber-700 border border-amber-100",
  cold: "bg-cyan-50 text-cyan-700 border border-cyan-100",
  submitted: "bg-primary/10 text-primary border border-primary/20",
  pending: "bg-amber-50 text-amber-700 border border-amber-100",
  completed: "bg-emerald-50 text-emerald-700 border border-emerald-100",
  missed: "bg-rose-50 text-rose-700 border border-rose-100",
};
const statusLabel = (status: string) => status.replace(/_/g, " ").replace(/^\w/, c => c.toUpperCase());
/** A pending follow-up whose time has passed is overdue, not pending. */
const followUpPill = (fu: { status: string; scheduledAt: string }) =>
  fu.status === "completed" ? { tone: "completed", label: "Completed" }
  : fu.status === "missed" ? { tone: "missed", label: "Missed" }
  : new Date(fu.scheduledAt).getTime() < Date.now() ? { tone: "missed", label: "Overdue" }
  : { tone: "pending", label: "Pending" };

const SoftPill = ({ tone, children, className }: { tone: string; children: React.ReactNode; className?: string }) => (
  <span className={cn(
    "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium",
    SOFT_PILL[tone] || "bg-slate-100 text-slate-700 border border-slate-200",
    className,
  )}>
    {children}
  </span>
);

const LeadDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { role, currentAgentId, currentTeamId } = useRole();
  const { config } = usePriorityConfig();
  const { logAudit, forLead } = useAudit();
  const { partners } = usePartners();
  const { user } = useAuth();
  const { leads: allStoreLeads, updateLead, setCreditReport, addSubmissions } = useLmsData();
  const lead = allStoreLeads.find(l => l.id === id);
  const [showCallLog, setShowCallLog] = useState(false);
  const [showEMI, setShowEMI] = useState(false);
  const [showReassign, setShowReassign] = useState(false);
  const [showOverride, setShowOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [reassignAgent, setReassignAgent] = useState("");
  const [reassignTL, setReassignTL] = useState("");
  const [reassignReason, setReassignReason] = useState("");
  const [emiAmount, setEmiAmount] = useState("500000");
  const [emiRate, setEmiRate] = useState("12");
  const [emiTenure, setEmiTenure] = useState("36");
  const [isEditing, setIsEditing] = useState(false);
  const [newNote, setNewNote] = useState("");
  const [selectedProduct, setSelectedProduct] = useState("");
  const [selectedBank, setSelectedBank] = useState("");

  // Call log form state
  const [callDate, setCallDate] = useState<Date | undefined>(new Date());
  const [callTime, setCallTime] = useState(new Date().toTimeString().slice(0, 5));
  const [callOutcome, setCallOutcome] = useState<string>("");
  const [callDuration, setCallDuration] = useState("120");
  const [callDisposition, setCallDisposition] = useState("");
  const [callNotes, setCallNotes] = useState("");
  const [callNextAction, setCallNextAction] = useState("");
  const [followUpDate, setFollowUpDate] = useState<Date | undefined>();
  const [followUpTime, setFollowUpTime] = useState("");
  const [showAddLoan, setShowAddLoan] = useState(false);
  const [newLoan, setNewLoan] = useState({ bankName: "", loanType: "", outstandingAmount: "", emi: "", tenure: "" });

  const [creditLoading, setCreditLoading] = useState(false);
  const [creditError, setCreditError] = useState<string | null>(null);
  const [stbLoading, setStbLoading] = useState(false);

  const [leadSidebarOpen, setLeadSidebarOpen] = useState(true);
  const [leadListSearch, setLeadListSearch] = useState("");
  const [railLimit, setRailLimit] = useState(30);
  const [priorityOverride, setPriorityOverride] = useState<string | null>(null);

  if (!lead) return <div className="p-8 text-center text-muted-foreground">Lead not found</div>;

  const allLeads = role === "agent"
    ? allStoreLeads.filter(l => l.assignedAgentId === currentAgentId)
    : role === "manager"
      ? allStoreLeads.filter(l => l.assignedTeamId === currentTeamId)
      : allStoreLeads;
  const matchingLeads = allLeads.filter(l =>
    l.name.toLowerCase().includes(leadListSearch.toLowerCase())
  );
  // Render a window of the list and extend on demand — keeps the rail cheap
  // for large books of business without layout jumps.
  const filteredLeads = matchingLeads.slice(0, railLimit);
  const railRemaining = matchingLeads.length - filteredLeads.length;

  // Derived, persisted state — everything reads from the store
  const localStbSubmissions = lead.stbSubmissions ?? [];
  const localLoans = lead.existingLoans ?? [];
  const selectedPairs = (lead.selectedBanks ?? []).map(b => ({
    partnerId: b.partnerId,
    partnerName: b.partnerName,
    productType: b.productType as string,
  }));
  const consentStatus = lead.consentStatus;
  const creditReport = lead.creditReport ?? null;

  const daysSinceAlloc = Math.floor((Date.now() - new Date(lead.allocatedAt).getTime()) / 86400000);
  const lockState = getLeadLockState({ stbSubmissions: localStbSubmissions });
  const isProfileLocked = lockState.locked;
  const actor = buildActor(role, "agent-1");

  const emiCalc = (() => {
    const p = parseFloat(emiAmount) || 0;
    const annualRate = parseFloat(emiRate) || 0;
    const r = annualRate / 12 / 100;
    const n = parseInt(emiTenure) || 0;
    if (!p || !r || !n) return { emi: 0, totalInterest: 0, totalPayment: 0, schedule: [] as { month: number; balance: number; principalPaid: number; interestPaid: number }[] };
    const emiVal = (p * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    let balance = p;
    let cumPrincipal = 0;
    let cumInterest = 0;
    const schedule = [{ month: 0, balance: p, principalPaid: 0, interestPaid: 0 }];
    for (let m = 1; m <= n; m++) {
      const interest = balance * r;
      const principal = emiVal - interest;
      balance = Math.max(0, balance - principal);
      cumPrincipal += principal;
      cumInterest += interest;
      schedule.push({ month: m, balance: Math.round(balance), principalPaid: Math.round(cumPrincipal), interestPaid: Math.round(cumInterest) });
    }
    return {
      emi: Math.round(emiVal),
      totalInterest: Math.round(cumInterest),
      totalPayment: Math.round(emiVal * n),
      schedule,
    };
  })();
  const emi = emiCalc.emi;

  const actorName = user?.name ?? actor.actorName;

  const handleLogCall = () => {
    if (!callOutcome || !callDisposition) {
      toast.error("Outcome and Disposition are required");
      return;
    }
    if (!callNotes.trim()) {
      toast.error("Call notes are required");
      return;
    }
    if (!callNextAction) {
      toast.error("Next action is required");
      return;
    }
    // Validate backdating per role
    if (callDate) {
      const diff = Date.now() - callDate.getTime();
      if (diff > 24 * 3600000 && !can.backdateBeyond24h(role)) {
        toast.error("Cannot backdate call more than 24 hours");
        return;
      }
    }
    if (callNextAction === "follow_up" && !followUpDate) {
      toast.error("Follow-up date is required");
      return;
    }

    const at = (() => {
      const base = callDate ? new Date(callDate) : new Date();
      const [h, m] = (callTime || "00:00").split(":").map(Number);
      base.setHours(h || 0, m || 0, 0, 0);
      return base.toISOString();
    })();

    const followUpAt = (() => {
      if (!followUpDate) return null;
      const base = new Date(followUpDate);
      const [h, m] = (followUpTime || "10:00").split(":").map(Number);
      base.setHours(h || 10, m || 0, 0, 0);
      return base.toISOString();
    })();

    const callId = `call-${Date.now()}`;
    updateLead(lead.id, current => {
      const nextStage: LeadStage = current.stage === "new" ? "contacted" : current.stage;
      const isNotConnected = callOutcome !== "connected";
      return {
        callLogs: [
          ...current.callLogs,
          {
            id: callId,
            timestamp: at,
            outcome: (callOutcome === "connected" ? "connected" : "not_connected") as "connected" | "not_connected",
            duration: Number(callDuration) || 0,
            disposition: callDisposition as never,
            notes: callNotes.trim(),
            agentId: actor.actorId,
            agentName: actorName,
            nextAction: (callNextAction || "none") as "follow_up" | "stb" | "close" | "none",
            followUpDate: followUpAt,
          },
        ],
        followUps: followUpAt
          ? [
              ...current.followUps,
              {
                id: `fu-${Date.now()}`,
                scheduledAt: followUpAt,
                type: callDisposition === "document_follow_up" ? "document_collection" as const : "call" as const,
                status: "pending" as const,
                notes: callNotes.trim(),
                subType: callDisposition,
              },
            ]
          : current.followUps,
        disposition: callDisposition as never,
        stage: callNextAction === "close" ? "closed_lost" : nextStage,
        retryCount: isNotConnected ? current.retryCount + 1 : current.retryCount,
      };
    });

    logAudit({
      ...actor,
      actorName,
      action: "log_call",
      entityType: "lead",
      entityId: lead.id,
      entityLabel: lead.name,
      after: {
        outcome: callOutcome,
        disposition: callDisposition,
        duration: callDuration,
        nextAction: callNextAction,
        followUpAt,
      },
      notes: callNotes || undefined,
    });
    setShowCallLog(false);
    toast.success("Call logged", { description: followUpAt ? `Follow-up scheduled for ${formatDateTime(followUpAt)}` : undefined });
    setCallOutcome(""); setCallDisposition(""); setCallNotes(""); setCallNextAction(""); setCallDuration("120"); setFollowUpDate(undefined); setFollowUpTime("");
  };

  const handleAddNote = () => {
    if (!newNote.trim()) return;
    const text = newNote.trim();
    updateLead(lead.id, current => ({
      notes: [
        ...(current.notes ?? []),
        { id: `note-${Date.now()}`, text, createdAt: new Date().toISOString(), agentId: actor.actorId, agentName: actorName },
      ],
    }));
    logAudit({
      ...actor,
      actorName,
      action: "add_note",
      entityType: "lead",
      entityId: lead.id,
      entityLabel: lead.name,
      notes: text,
    });
    toast.success("Note added");
    setNewNote("");
  };

  const handleFetchCreditReport = async () => {
    setCreditLoading(true);
    setCreditError(null);
    try {
      const report = await fetchCreditReport({ lead, pulledBy: actorName, pulledByRole: role });
      setCreditReport(lead.id, report);
      logAudit({
        ...actor,
        actorName,
        action: "bureau_pull",
        entityType: "lead",
        entityId: lead.id,
        entityLabel: lead.name,
        before: { creditScore: lead.creditScore },
        after: { bureau: report.bureau, ref: report.referenceId, score: report.score, obligations: report.totalObligations },
        notes: `Experian Griffith bureau enquiry · ${report.tradeLines.length} trade lines`,
      });
      toast.success(`Bureau report fetched — score ${report.score}`, {
        description: `Ref ${report.referenceId} · obligations ₹${report.totalObligations.toLocaleString("en-IN")} · FOIR recalculated`,
      });
    } catch (e) {
      const msg = e instanceof BureauError ? e.message : "Bureau enquiry failed. Please retry.";
      setCreditError(msg);
      toast.error("Credit report unavailable", { description: msg });
    } finally {
      setCreditLoading(false);
    }
  };



  const handleAddPair = () => {
    if (isProfileLocked) {
      toast.error("STB locked — cannot modify bank selection");
      return;
    }
    if (!selectedProduct || !selectedBank) {
      toast.error("Select both product and bank");
      return;
    }
    const partner = partners.find(lp => lp.id === selectedBank);
    if (!partner) return;
    const exists = selectedPairs.some(p => p.partnerId === selectedBank && p.productType === selectedProduct);
    if (exists) {
      toast.error("This product + bank combination already added");
      return;
    }
    updateLead(lead.id, current => ({
      selectedBanks: [
        ...(current.selectedBanks ?? []),
        {
          partnerId: partner.id,
          partnerName: partner.name,
          productType: selectedProduct as ProductType,
          selectedAt: new Date().toISOString(),
          selectedBy: actor.actorId,
        },
      ],
      stage: current.stage === "new" || current.stage === "contacted" || current.stage === "interested"
        ? "bank_selected"
        : current.stage,
    }));
    setSelectedProduct("");
    setSelectedBank("");
    logAudit({
      ...actor,
      actorName,
      action: "select_bank",
      entityType: "lead",
      entityId: lead.id,
      entityLabel: lead.name,
      after: { partner: partner.name, product: selectedProduct },
    });
    toast.success("Bank added");
  };

  const handleRemovePair = (index: number) => {
    if (isProfileLocked) {
      toast.error("STB locked — cannot remove bank");
      return;
    }
    const removed = selectedPairs[index];
    updateLead(lead.id, current => ({
      selectedBanks: (current.selectedBanks ?? []).filter((_, i) => i !== index),
    }));
    logAudit({
      ...actor,
      actorName,
      action: "remove_bank",
      entityType: "lead",
      entityId: lead.id,
      entityLabel: lead.name,
      before: { partner: removed?.partnerName, product: removed?.productType },
    });
    toast.success("Bank removed");
  };


  const consentReceived = consentStatus === "received";

  const handleTriggerConsent = () => {
    updateLead(lead.id, { consentStatus: "sent" });
    logAudit({
      ...actor,
      actorName,
      action: "trigger_sms_consent",
      entityType: "lead",
      entityId: lead.id,
      entityLabel: lead.name,
      after: { channel: "sms", status: "sent" },
    });
    toast.success("Consent SMS triggered", { description: `Sent to ${lead.mobile}` });
  };

  const handleMarkConsentReceived = () => {
    updateLead(lead.id, { consentStatus: "received" });
    logAudit({
      ...actor,
      actorName,
      action: "mark_consent_received",
      entityType: "lead",
      entityId: lead.id,
      entityLabel: lead.name,
      before: { consentStatus },
      after: { consentStatus: "received" },
    });
    toast.success("Consent marked as received");
  };

  const handleClearConsent = () => {
    updateLead(lead.id, { consentStatus: "not_sent" });
    logAudit({
      ...actor,
      actorName,
      action: "clear_consent_flag",
      entityType: "lead",
      entityId: lead.id,
      entityLabel: lead.name,
      before: { consentStatus },
      after: { consentStatus: "not_sent" },
    });
    toast.success("Consent flag cleared");
  };

  const handleSendToBank = async () => {
    if (isProfileLocked) {
      toast.error("Already submitted — cannot resubmit", { description: lockState.reason });
      return;
    }
    if (!can.sendToBank(role)) {
      toast.error("Your role cannot submit applications to lending partners");
      return;
    }
    if (!consentReceived) {
      toast.error("Customer consent required", { description: "Trigger SMS consent and mark as received before submitting." });
      return;
    }
    if (!creditReport) {
      toast.error("Bureau report required", { description: "Fetch the Experian Griffith credit report before submitting." });
      return;
    }
    if (selectedPairs.length === 0) {
      toast.error("Pre-submission checklist failed", { description: "No lending partners selected" });
      return;
    }

    setStbLoading(true);
    try {
      const results = await Promise.all(
        selectedPairs.map(async pair => {
          const partner = partners.find(p => p.id === pair.partnerId);
          if (!partner) throw new PartnerApiError(`${pair.partnerName} is no longer configured.`);
          const res = await submitApplication({
            lead,
            partner,
            productType: pair.productType as ProductType,
            report: creditReport,
          });
          const submission: STBSubmission = {
            id: `stb-${Date.now()}-${pair.partnerId}`,
            leadId: lead.id,
            partnerId: partner.id,
            partnerName: partner.name,
            productType: pair.productType as ProductType,
            submittedAt: new Date().toISOString(),
            status: res.status,
            applicationRef: res.applicationRef,
            approvedAmount: null,
            sanctionAmount: res.sanctionAmount,
            disbursedAmount: null,
            disbursementDate: null,
            roi: res.roi,
            tenureMonths: res.tenureMonths,
            decisionReasons: res.decisionReasons,
            remarks: res.status === "declined" ? "Declined at submission (BRE)" : "Application accepted by partner",
            integrationType: partner.integrationType,
            statusHistory: [{
              status: res.status,
              at: new Date().toISOString(),
              note: res.status === "declined"
                ? `${partner.name} declined at submission`
                : `${partner.name} accepted application ${res.applicationRef}`,
            }],
          };
          return submission;
        }),
      );

      const anyAccepted = results.some(r => r.status !== "declined");
      addSubmissions(lead.id, results, anyAccepted ? "stb_submitted" : "declined");

      results.forEach(s => {
        logAudit({
          ...actor,
          actorName,
          action: "submit_to_lending_partner",
          entityType: "stb",
          entityId: s.id,
          entityLabel: `${lead.name} → ${s.partnerName}`,
          after: { partner: s.partnerName, status: s.status, ref: s.applicationRef, sanction: s.sanctionAmount },
          notes: s.decisionReasons?.join(" | "),
        });
      });

      toast.success(`Submitted to ${results.length} lending partner(s)`, {
        description: results.map(r => `${r.partnerName}: ${STB_STATUS_LABEL[r.status]}`).join(" · "),
      });
    } catch (e) {
      const msg = e instanceof PartnerApiError ? e.message : "Partner API submission failed. Please retry.";
      toast.error("Submission failed", { description: msg });
    } finally {
      setStbLoading(false);
    }
  };


  // Build unified timeline (call logs + follow-ups + STB + notes + audit entries)
  const auditEntries = forLead(lead.id);
  const timelineEvents = [
    ...lead.callLogs.map(cl => ({ type: "call" as const, timestamp: cl.timestamp, data: cl })),
    ...lead.followUps.map(fu => ({ type: "followup" as const, timestamp: fu.scheduledAt, data: fu })),
    ...lead.stbSubmissions.map(s => ({ type: "stb" as const, timestamp: s.submittedAt, data: s })),
    ...(lead.notes || []).map(n => ({ type: "note" as const, timestamp: n.createdAt, data: n })),
    ...auditEntries.map(a => ({ type: "audit" as const, timestamp: a.timestamp, data: a })),
  ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const groups = dispositionGroups();
  const filteredGroups = (() => {
    if (!callOutcome) return [];
    const key = (callOutcome as "connected" | "not_connected" | "invalid");
    const items = DISPOSITION_BY_OUTCOME[key] || [];
    return [{ group: key === "connected" ? "Connected" : key === "not_connected" ? "Not connected" : "Invalid / Compliance", items: items.map(i => ({ ...i, type: i.type as any, category: "connected" as any, group: "x", requiresFollowUp: false })) }];
  })();

  const leadListItems = (onPick?: () => void) => (
    <div className="divide-y divide-border">
      {filteredLeads.map(l => {
        const daysSince = Math.floor((Date.now() - new Date(l.lastActivityAt || l.allocatedAt).getTime()) / 86400000);
        const isCurrent = l.id === id;
        return (
          <button
            key={l.id}
            className={cn(
              "w-full text-left px-4 py-3.5 hover:bg-muted/40 transition-colors relative",
              isCurrent && "bg-primary/5"
            )}
            onClick={() => { navigate(`/leads/${l.id}`); onPick?.(); }}
          >
            {isCurrent && <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-primary" />}
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-sm font-semibold text-foreground truncate">{l.name}</span>
              <SoftPill tone={l.stage}>{getStageLabel(l.stage)}</SoftPill>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{getProductLabel(l.productType)}</span>
              <span>{daysSince}d</span>
            </div>
          </button>
        );
      })}
      {railRemaining > 0 && (
        <button
          className="w-full px-4 py-3 text-xs font-medium text-primary hover:bg-muted/40 transition-colors"
          onClick={() => setRailLimit(n => n + 30)}
        >
          Show {Math.min(30, railRemaining)} more · {railRemaining} remaining
        </button>
      )}
      {filteredLeads.length === 0 && (
        <div className="p-6 text-xs text-muted-foreground text-center">No leads found</div>
      )}
    </div>
  );

  const leadSearchInput = (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
      <Input
        placeholder="Search leads"
        value={leadListSearch}
        onChange={e => { setLeadListSearch(e.target.value); setRailLimit(30); }}
        className="h-9 text-xs pl-8 bg-background"
      />
    </div>
  );

  return (
    <div className="flex gap-0 -m-4 sm:-m-6 min-h-screen">
      {/* Lead List Sidebar — desktop only */}
      <div className={cn(
        "border-r border-border bg-card shrink-0 hidden lg:flex flex-col transition-all duration-200",
        leadSidebarOpen ? "w-80" : "w-12"
      )}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          {leadSidebarOpen && <span className="text-sm font-semibold">Leads</span>}
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => setLeadSidebarOpen(!leadSidebarOpen)}
            aria-label={leadSidebarOpen ? "Collapse lead list" : "Expand lead list"}
          >
            {leadSidebarOpen ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </Button>
        </div>
        {leadSidebarOpen && (
          <>
            <div className="p-3 border-b border-border">{leadSearchInput}</div>
            <ScrollArea className="flex-1">{leadListItems()}</ScrollArea>
          </>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 min-w-0 p-4 sm:p-6 xl:p-8 overflow-auto space-y-5 sm:space-y-6">

      {/* Action Bar */}
      <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
        <Button variant="ghost" size="sm" onClick={() => navigate("/leads")} className="text-muted-foreground hover:text-foreground -ml-2">
          <ArrowLeft className="h-4 w-4 mr-1.5" /> <span className="hidden sm:inline">Back to Leads</span><span className="sm:hidden">Leads</span>
        </Button>
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" size="sm" className="h-9 lg:hidden" aria-label="Browse leads">
              <List className="h-4 w-4 mr-1.5" /> Browse
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-[85vw] max-w-sm flex flex-col">
            <SheetHeader className="px-4 py-3 border-b border-border text-left">
              <SheetTitle className="text-sm">Leads</SheetTitle>
            </SheetHeader>
            <div className="p-3 border-b border-border">{leadSearchInput}</div>
            <ScrollArea className="flex-1">{leadListItems()}</ScrollArea>
          </SheetContent>
        </Sheet>
        <div className="flex-1" />
        <Button size="sm" onClick={() => setShowCallLog(true)} className="h-9 flex-1 sm:flex-none"><Phone className="h-4 w-4 mr-1.5" /> Log Call</Button>

        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0}>
              <Button
                size="sm"
                variant="outline"
                onClick={handleSendToBank}
                disabled={isProfileLocked || !consentReceived || !creditReport || stbLoading}
                className="h-9"
                aria-label="Submit to Lending Partner"
              >
                {stbLoading
                  ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  : <Send className="h-4 w-4 mr-1.5" />}
                {stbLoading ? "Submitting…" : "Submit to Lending Partner"}
              </Button>
            </span>
          </TooltipTrigger>
          {!isProfileLocked && (!consentReceived || !creditReport) && (
            <TooltipContent>
              {!consentReceived ? "Customer consent required before submission" : "Fetch the bureau credit report before submission"}
            </TooltipContent>
          )}
        </Tooltip>
        <Button size="sm" variant="outline" onClick={() => setShowEMI(true)} className="h-9"><Calculator className="h-4 w-4 mr-1.5" /> EMI Calculator</Button>
        {(role === "manager" || role === "cluster_head") && (
          <Button size="sm" variant="outline" onClick={() => setShowReassign(true)} className="h-9">
            <Shuffle className="h-4 w-4 mr-1.5" /> Reassign
          </Button>
        )}
        {(role === "manager" || role === "cluster_head") && (lead.stage === "closed_lost" || lead.stage === "declined") && (
          <Button size="sm" variant="secondary" onClick={() => setShowOverride(true)} className="h-9">
            Override
          </Button>
        )}
      </div>

      {/* Compliance Banner */}
      {!consentReceived ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-4 py-3 flex flex-col lg:flex-row lg:items-start gap-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className="h-8 w-8 rounded-md bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <ShieldAlert className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-amber-900">Consent required</span>
                <SoftPill tone={consentStatus === "sent" ? "pending" : consentStatus === "expired" ? "missed" : "warm"}>
                  {consentStatus.replace(/_/g, " ")}
                </SoftPill>
              </div>
              <p className="text-xs text-amber-900/80 mt-0.5">
                {consentStatus === "sent"
                  ? <>SMS consent sent to <strong>{lead.mobile}</strong>. Awaiting customer response.</>
                  : <>Customer consent must be captured before sharing data with partner banks. Submission is disabled until consent is received.</>}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <Button
              size="sm"
              variant="outline"
              onClick={handleTriggerConsent}
              className="h-8 bg-white border-amber-300 text-amber-900 hover:bg-amber-100"
              aria-label="Trigger SMS consent"
            >
              <Send className="h-3.5 w-3.5 mr-1.5" />
              {consentStatus === "sent" ? "Resend SMS" : "Trigger SMS Consent"}
            </Button>
            {consentStatus === "sent" && (
              <Button
                size="sm"
                onClick={handleMarkConsentReceived}
                className="h-8 bg-amber-700 hover:bg-amber-800 text-white"
                aria-label="Mark consent received"
              >
                <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                Mark Received
              </Button>
            )}
          </div>
        </div>

      ) : (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-4 py-3 flex items-center gap-3">
          <div className="h-8 w-8 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-semibold text-emerald-900">Consent received</div>
            <p className="text-xs text-emerald-900/80 mt-0.5">Customer has authorized data sharing with partner banks. STB is unlocked.</p>
          </div>
          {(role === "manager" || role === "cluster_head" || role === "data_admin") && (
            <Button
              size="sm"
              variant="ghost"
              onClick={handleClearConsent}
              className="h-8 text-emerald-900 hover:bg-emerald-100"
              aria-label="Clear consent flag"
            >
              Clear flag
            </Button>
          )}
        </div>
      )}

      {/* STB Lock Banner */}
      {isProfileLocked && lockState.submission && (
        <div className="rounded-lg border border-primary/25 bg-primary/5 px-4 py-3 flex items-start gap-3">
          <div className="h-8 w-8 rounded-md bg-primary/15 text-primary flex items-center justify-center shrink-0">
            <Lock className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-foreground">STB Locked</span>
              <SoftPill tone={lockState.submission.status === "approved" || lockState.submission.status === "disbursed" ? "completed" : lockState.submission.status === "declined" ? "missed" : "submitted"}>
                {statusLabel(lockState.submission.status)}
              </SoftPill>
            </div>
            <p className="text-xs text-foreground/80 mt-1">
              Submitted to <strong>{lockState.submission.partnerName}</strong> on {formatDate(lockState.submission.submittedAt)}.
              Profile, obligations, bank selection and resubmission are locked.
            </p>
            <p className="text-[11px] text-primary mt-1">Next: {lockState.allowedNextAction}</p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-start gap-4">
        <div className="flex-1 space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight break-words">{lead.name}</h1>
            {isProfileLocked && <Lock className="h-4 w-4 text-muted-foreground" />}
            
            {role !== "agent" && (
              <span className="text-xs text-muted-foreground">
                <span className="opacity-60">·</span> Source: <span className="font-medium text-foreground">{lead.leadSource}</span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <SoftPill tone={lead.stage}>{getStageLabel(lead.stage)}</SoftPill>
            {(() => {
              const currentPriority = (priorityOverride || lead.priority) as "hot" | "warm" | "cold";
              const { reasons } = calculatePriorityScore(lead, config);
              return (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button className="cursor-help">
                      <SoftPill tone={currentPriority}>
                        {currentPriority.charAt(0).toUpperCase() + currentPriority.slice(1)}
                        {priorityOverride && <span className="ml-1 text-[9px] opacity-70">(manual)</span>}
                      </SoftPill>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="max-w-xs">
                    <p className="font-semibold text-xs mb-1">Priority Scoring Breakdown</p>
                    {reasons.length > 0 ? reasons.map((r, i) => (
                      <p key={i} className="text-[11px]">{r}</p>
                    )) : <p className="text-[11px] text-muted-foreground">No scoring factors matched</p>}
                  </TooltipContent>
                </Tooltip>
              );
            })()}
            <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground" onClick={() => {
              const newP = calculatePriority(lead, config);
              setPriorityOverride(null);
              updateLead(lead.id, { priority: newP });
              toast.success(`Priority recalculated: ${newP.charAt(0).toUpperCase() + newP.slice(1)}`);
            }}>
              <RefreshCw className="h-3 w-3" />
            </Button>
            {(role === "manager" || role === "cluster_head" || role === "data_admin") && (
              <Select value={priorityOverride || ""} onValueChange={v => { setPriorityOverride(v); updateLead(lead.id, { priority: v as "hot" | "warm" | "cold" }); toast.success(`Priority set to ${v.charAt(0).toUpperCase() + v.slice(1)}`); }}>
                <SelectTrigger className="h-7 w-24 text-[11px]">
                  <SelectValue placeholder="Override" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hot">Hot</SelectItem>
                  <SelectItem value="warm">Warm</SelectItem>
                  <SelectItem value="cold">Cold</SelectItem>
                </SelectContent>
              </Select>
            )}
            <span className="text-xs text-muted-foreground ml-1">Lead ID: <span className="font-medium tabular-nums text-foreground/80">{leadCode(lead.id)}</span></span>
          </div>
        </div>
        {(role === "agent" || role === "manager" || role === "cluster_head") && (
          <Button variant="outline" size="sm" onClick={() => setIsEditing(!isEditing)} disabled={isProfileLocked} className="h-9">
            <Edit2 className="h-4 w-4 mr-1.5" /> {isEditing ? "Done" : "Edit"}
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 2xl:grid-cols-12 gap-4 sm:gap-6 [&>*:nth-child(1)]:2xl:col-span-4 [&>*:nth-child(2)]:2xl:col-span-5 [&>*:nth-child(3)]:xl:col-span-2 [&>*:nth-child(3)]:2xl:col-span-3">
        {/* Customer Profile */}
        <Card className="shadow-none">
          <CardHeader className="pb-3 border-b">
            <CardTitle className="text-sm flex items-center gap-2.5">
              <span className="h-7 w-7 rounded-md bg-primary/10 text-primary flex items-center justify-center">
                <User className="h-4 w-4" />
              </span>
              Customer Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 text-sm">
            {(() => {
              const fields: [string, string, boolean][] = [
                ["Mobile", lead.mobile, true],
                ["PAN", lead.pan, false],
                ["DOB", formatDate(lead.dob), true],
                ["City", lead.city, true],
                ["State", lead.state, true],
                ["PIN Code", lead.pinCode, true],
                ["Company", lead.companyName, true],
                ["Employment", lead.employmentType.replace(/_/g, " "), true],
                ["Monthly Income", `₹${lead.monthlyIncome.toLocaleString("en-IN")}`, true],
                ["Obligation", `₹${lead.existingObligations.toLocaleString("en-IN")}`, true],
                ["FOIR", `${lead.foir}%`, true],
                ["Product", getProductLabel(lead.productType), true],
                ["Loan Amount", `₹${lead.loanAmount.toLocaleString("en-IN")}`, true],
                ["Days Since Alloc", `${daysSinceAlloc} days`, false],
              ];
              return (
                <div className="divide-y divide-border/60">
                  {fields.map(([label, value, editable]) => (
                    <div key={label} className="flex justify-between items-center gap-4 px-5 py-3">
                      <span className="text-muted-foreground text-sm shrink-0">{label}</span>
                      {isEditing && editable ? (
                        <Input className="w-36 h-8 text-sm" defaultValue={value} />
                      ) : (
                        <span className="font-medium text-sm text-foreground capitalize text-right min-w-0">{value}</span>
                      )}
                    </div>
                  ))}
                </div>
              );
            })()}
            {isEditing && (
              <div className="p-4 border-t">
                <Button className="w-full h-10" onClick={() => {
                  setIsEditing(false);
                  logAudit({ ...actor, action: "edit_profile", entityType: "lead", entityId: lead.id, entityLabel: lead.name, notes: "Profile fields edited" });
                  toast.success("Profile saved");
                }}>
                  Save
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Credit & Obligations + Bank Selection */}
        <div className="space-y-6">
          <Card className="shadow-none">
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-sm flex items-center gap-2.5">
                <span className="h-7 w-7 rounded-md bg-primary/10 text-primary flex items-center justify-center">
                  <Shield className="h-4 w-4" />
                </span>
                Credit &amp; Obligations
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-5">
              <CreditReportPanel
                report={creditReport}
                loading={creditLoading}
                errorMessage={creditError}
                canFetch={!isProfileLocked}
                onFetch={handleFetchCreditReport}
              />
              <div>
                <div className="text-sm font-medium mb-2">Existing Loans</div>
                {localLoans.length > 0 ? (
                  <div className="space-y-2">
                    {localLoans.map(loan => (
                      <div key={loan.id} className="p-3 rounded-lg border border-border bg-muted/30 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-foreground">{loan.bankName} — {loan.loanType}</div>
                          <div className="text-xs text-muted-foreground mt-1">
                            Outstanding: ₹{loan.outstandingAmount.toLocaleString("en-IN")} · EMI: ₹{loan.emi.toLocaleString("en-IN")} · {loan.tenure}mo
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0"
                          onClick={() => {
                            updateLead(lead.id, current => ({ existingLoans: (current.existingLoans ?? []).filter(l => l.id !== loan.id) }));
                            toast.success("Loan removed");
                          }}
                          aria-label="Remove loan"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No existing loans recorded</p>
                )}
              </div>
              <Button variant="outline" className="w-full h-10 border-dashed" disabled={isProfileLocked} onClick={() => setShowAddLoan(true)}>
                <Plus className="h-4 w-4 mr-1.5" /> Add Existing Loan
              </Button>
            </CardContent>
          </Card>

          <Card className="shadow-none">
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-sm flex items-center gap-2.5">
                <span className="h-7 w-7 rounded-md bg-primary/10 text-primary flex items-center justify-center">
                  <Building2 className="h-4 w-4" />
                </span>
                Bank / NBFC Selection
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-5">
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Product Type</Label>
                  <Select value={selectedProduct} onValueChange={(v) => { setSelectedProduct(v); setSelectedBank(""); }}>
                    <SelectTrigger className="h-10">
                      <SelectValue placeholder="Select…" />
                    </SelectTrigger>
                    <SelectContent>
                      {[...new Set(lendingPartners.filter(lp => lp.status === "active").flatMap(lp => lp.products))].map(p => (
                        <SelectItem key={p} value={p}>{getProductLabel(p)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Bank / NBFC</Label>
                  <Select value={selectedBank} onValueChange={setSelectedBank} disabled={!selectedProduct}>
                    <SelectTrigger className="h-10">
                      <SelectValue placeholder={selectedProduct ? "Pick bank…" : "Pick product first"} />
                    </SelectTrigger>
                    <SelectContent>
                      {selectedProduct && evaluateAllPartners(partners, lead, selectedProduct).map(({ partner, eligible, summary }) => (
                        <SelectItem key={partner.id} value={partner.id} disabled={!eligible}>
                          <span className="flex items-center gap-2">
                            {eligible
                              ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              : <XCircle className="h-3.5 w-3.5 text-rose-500 shrink-0" />}
                            <span>{partner.name}</span>
                            <span className="text-[10px] text-muted-foreground truncate max-w-[200px]">— {summary}</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {selectedProduct && selectedBank && (() => {
                  const r = evaluateAllPartners(partners, lead, selectedProduct).find(p => p.partner.id === selectedBank);
                  if (!r) return null;
                  return (
                    <div className={cn("rounded-md border px-3 py-2 text-[11px] space-y-0.5",
                      r.eligible ? "border-emerald-200 bg-emerald-50/60 text-emerald-800" : "border-rose-200 bg-rose-50/60 text-rose-800")}>
                      <div className="flex items-center gap-1.5 font-medium">
                        <Info className="h-3 w-3" /> {r.eligible ? "Eligible" : "Ineligible"} — {r.partner.name}
                      </div>
                      {r.reasons.map((reason, i) => <div key={i} className="opacity-80">• {reason}</div>)}
                    </div>
                  );
                })()}
                <Button variant="outline" className="w-full h-10" onClick={handleAddPair} disabled={isProfileLocked} aria-label="Add lending partner">
                  <Plus className="h-4 w-4 mr-1.5" /> Add Partner
                </Button>
              </div>
              {selectedPairs.length > 0 ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  {selectedPairs.map((pair, i) => (
                    <span
                      key={`${pair.partnerId}-${pair.productType}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-medium"
                    >
                      {getProductLabel(pair.productType as any)} → {pair.partnerName}
                      <button
                        onClick={() => handleRemovePair(i)}
                        className="ml-0.5 rounded-full hover:bg-primary/20 p-0.5"
                        aria-label="Remove"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No banks selected yet</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* STB + Notes + Retry */}
        <div className="space-y-6">
          <Card className="shadow-none">
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-sm flex items-center gap-2.5">
                <span className="h-7 w-7 rounded-md bg-primary/10 text-primary flex items-center justify-center">
                  <Send className="h-4 w-4" />
                </span>
                STB Status
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-5">
              {localStbSubmissions.length > 0 ? (
                <div className="divide-y divide-border/60 -my-1">
                  {localStbSubmissions.map(s => (
                    <div key={s.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-foreground">{s.partnerName}</span>
                        <SoftPill tone={s.status === "disbursed" || s.status === "approved" ? "completed" : s.status === "declined" ? "missed" : "submitted"}>
                          {statusLabel(s.status)}
                        </SoftPill>
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{s.remarks || "—"}</span>
                        <span>{formatDate(s.submittedAt)}</span>
                      </div>
                      {s.sanctionAmount && <div className="text-xs">Sanction: ₹{s.sanctionAmount.toLocaleString("en-IN")}</div>}
                      {s.disbursedAmount && <div className="text-xs text-success">Disbursed: ₹{s.disbursedAmount.toLocaleString("en-IN")}</div>}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No STB submissions yet</p>
              )}
            </CardContent>
          </Card>

          {/* Notes (immutable timestamped) */}
          <Card className="shadow-none">
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-sm flex items-center gap-2.5">
                <span className="h-7 w-7 rounded-md bg-primary/10 text-primary flex items-center justify-center">
                  <StickyNote className="h-4 w-4" />
                </span>
                Notes
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-5">
              <Textarea
                placeholder="Add a note…"
                value={newNote}
                onChange={e => setNewNote(e.target.value)}
                className="text-sm min-h-[80px] resize-none"
              />
              <Button className="w-full h-10" onClick={handleAddNote}>
                <Plus className="h-4 w-4 mr-1.5" /> Add
              </Button>
              <div className="space-y-3 max-h-64 overflow-y-auto pt-1">
                {(lead.notes || []).map(n => (
                  <div key={n.id} className="space-y-1">
                    <p className="text-sm font-medium text-foreground">{n.text}</p>
                    <p className="text-xs text-muted-foreground">{n.agentName} · {formatDateTime(n.createdAt)}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {lead.retryCount > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-warning" /> Retry Status</CardTitle></CardHeader>
              <CardContent>
                <div className="text-xs">Retry Count: <strong>{lead.retryCount}</strong>/5</div>
                {lead.retryCount >= 5 && <Badge variant="destructive" className="mt-1 text-[10px]">Escalated to Manager</Badge>}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Unified History Timeline */}
      <Card className="shadow-none">
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-sm flex items-center gap-2.5">
            <span className="h-7 w-7 rounded-md bg-primary/10 text-primary flex items-center justify-center">
              <Clock className="h-4 w-4" />
            </span>
            Activity History
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Tabs defaultValue="all">
            <div className="px-5 pt-4">
              <TabsList className="bg-transparent p-0 h-auto gap-6 border-b border-border w-full justify-start rounded-none">
                {[
                  { v: "all", label: "All", count: timelineEvents.length },
                  { v: "calls", label: "Call", count: lead.callLogs.length },
                  { v: "followups", label: "Follow-up", count: lead.followUps.length },
                  { v: "stb", label: "STB", count: lead.stbSubmissions.length },
                ].map(t => (
                  <TabsTrigger
                    key={t.v}
                    value={t.v}
                    className="data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-0 pb-3 -mb-px text-sm font-medium text-muted-foreground"
                  >
                    {t.label}
                    <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground tabular-nums">
                      {String(t.count).padStart(2, "0")}
                    </span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            <TabsContent value="all" className="mt-0">
              <div className="divide-y divide-border/60">
                {timelineEvents.map((ev, idx) => {
                  const iconBg = ev.type === "call" ? "bg-blue-50 text-blue-600"
                    : ev.type === "stb" ? "bg-primary/10 text-primary"
                    : ev.type === "note" ? "bg-slate-100 text-slate-600"
                    : ev.type === "audit" ? "bg-primary-glow/10 text-primary"
                    : "bg-amber-50 text-amber-600";
                  const Icon = ev.type === "call" ? Phone : ev.type === "stb" ? Send : ev.type === "note" ? StickyNote : ev.type === "audit" ? Shield : Clock;
                  const typeLabel = ev.type === "call" ? "Call" : ev.type === "stb" ? "STB" : ev.type === "note" ? "Note" : "Follow-up";
                  const typeTone = ev.type === "call" ? "tone=\"new\"" : ev.type === "stb" ? "tone=\"submitted\"" : ev.type === "note" ? "tone=\"closed_lost\"" : "tone=\"pending\"";
                  return (
                    <div key={idx} className="flex items-start gap-4 px-5 py-4">
                      <div className={cn("h-9 w-9 rounded-full flex items-center justify-center shrink-0", iconBg)}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        {ev.type === "call" && (() => {
                          const cl = ev.data as typeof lead.callLogs[0];
                          return <>
                            <div className="flex items-center gap-2 flex-wrap">
                              <SoftPill tone="new">Call</SoftPill>
                              <span className="text-sm font-semibold text-foreground">{cl.outcome === "connected" ? "Connected" : "Not Connected"}</span>
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">{cl.notes || getDispositionLabel(cl.disposition)}</p>
                          </>;
                        })()}
                        {ev.type === "followup" && (() => {
                          const fu = ev.data as typeof lead.followUps[0];
                          return <>
                            <div className="flex items-center gap-2 flex-wrap">
                              <SoftPill tone="pending">Follow-up</SoftPill>
                              <span className="text-sm font-semibold text-foreground capitalize">{followUpTypeLabel(fu.type)}</span>
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">Scheduled for {formatDateTime(fu.scheduledAt)}</p>
                          </>;
                        })()}
                        {ev.type === "stb" && (() => {
                          const s = ev.data as typeof lead.stbSubmissions[0];
                          return <>
                            <div className="flex items-center gap-2 flex-wrap">
                              <SoftPill tone="submitted">STB</SoftPill>
                              <span className="text-sm font-semibold text-foreground">{s.partnerName}</span>
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">{s.remarks || "Submission update"}</p>
                          </>;
                        })()}
                        {ev.type === "note" && (() => {
                          const n = ev.data as typeof lead.notes[0];
                          return <>
                            <div className="flex items-center gap-2 flex-wrap">
                              <SoftPill tone="closed_lost">Note</SoftPill>
                              <span className="text-sm font-semibold text-foreground">{n.text}</span>
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">{n.agentName}</p>
                          </>;
                        })()}
                        {ev.type === "audit" && (() => {
                          const a = ev.data as typeof auditEntries[0];
                          const label = a.action.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
                          return <>
                            <div className="flex items-center gap-2 flex-wrap">
                              <SoftPill tone="bank_selected">Activity</SoftPill>
                              <span className="text-sm font-semibold text-foreground">{label}</span>
                              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{a.actorRole.replace(/_/g, " ")}</span>
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">
                              {a.actorName}
                              {a.reason ? ` · ${a.reason}` : ""}
                              {a.notes ? ` · ${a.notes}` : ""}
                            </p>
                          </>;
                        })()}
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        {ev.type === "followup" && (() => {
                          const fu = ev.data as typeof lead.followUps[0];
                          return <SoftPill tone={followUpPill(fu).tone}>{followUpPill(fu).label}</SoftPill>;
                        })()}
                        {ev.type === "stb" && (() => {
                          const s = ev.data as typeof lead.stbSubmissions[0];
                          return <SoftPill tone={s.status === "approved" || s.status === "disbursed" ? "completed" : s.status === "declined" ? "missed" : "submitted"}>
                            {statusLabel(s.status)}
                          </SoftPill>;
                        })()}
                        <div className="text-xs text-muted-foreground tabular-nums">
                          {formatDateTime(ev.timestamp)}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {timelineEvents.length === 0 && (
                  <div className="px-5 py-12 text-center text-sm text-muted-foreground">No activity yet</div>
                )}
              </div>
            </TabsContent>
            <TabsContent value="calls" className="mt-0">
              <div className="divide-y divide-border/60">
                {lead.callLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).map(cl => (
                  <div key={cl.id} className="flex items-start gap-4 px-5 py-4">
                    <div className="h-9 w-9 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                      <Phone className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <SoftPill tone="new">Call</SoftPill>
                        <span className="text-sm font-semibold">{cl.outcome === "connected" ? "Connected" : "Not Connected"}</span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">{cl.notes || getDispositionLabel(cl.disposition)}</p>
                    </div>
                    <div className="text-xs text-muted-foreground tabular-nums shrink-0">{formatDateTime(cl.timestamp)}</div>
                  </div>
                ))}
                {lead.callLogs.length === 0 && (
                  <div className="px-5 py-12 text-center text-sm text-muted-foreground">No calls logged</div>
                )}
              </div>
            </TabsContent>
            <TabsContent value="followups" className="mt-0">
              <div className="divide-y divide-border/60">
                {lead.followUps.map(fu => (
                  <div key={fu.id} className="flex items-start gap-4 px-5 py-4">
                    <div className="h-9 w-9 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                      <Clock className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <SoftPill tone="pending">Follow-up</SoftPill>
                        <span className="text-sm font-semibold capitalize">{followUpTypeLabel(fu.type)}</span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">{formatDateTime(fu.scheduledAt)}</p>
                    </div>
                    <SoftPill tone={followUpPill(fu).tone}>{followUpPill(fu).label}</SoftPill>
                  </div>
                ))}
                {lead.followUps.length === 0 && (
                  <div className="px-5 py-12 text-center text-sm text-muted-foreground">No follow-ups</div>
                )}
              </div>
            </TabsContent>
            <TabsContent value="stb" className="mt-0">
              <div className="divide-y divide-border/60">
                {lead.stbSubmissions.map(s => (
                  <div key={s.id} className="px-5 py-4 space-y-4">
                    <div className="flex items-start gap-4">
                      <div className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <Send className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <SoftPill tone="submitted">Application</SoftPill>
                          <span className="text-sm font-semibold">{s.partnerName}</span>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          Submitted {formatDate(s.submittedAt)}
                          {s.applicationRef ? ` · Ref ${s.applicationRef}` : ""}
                        </p>
                      </div>
                      <SoftPill tone={s.status === "approved" || s.status === "disbursed" ? "completed" : s.status === "declined" ? "missed" : "submitted"}>
                        {s.status.charAt(0).toUpperCase() + s.status.slice(1).replace("_", " ")}
                      </SoftPill>
                    </div>
                    <div className="rounded-lg border bg-muted/20 p-4">
                      <SubmissionHistoryPanel submission={s} leadName={lead.name} dense />
                    </div>
                  </div>
                ))}
                {lead.stbSubmissions.length === 0 && (
                  <div className="px-5 py-12 text-center text-sm text-muted-foreground">
                    No partner applications yet
                  </div>
                )}
              </div>
            </TabsContent>

          </Tabs>
        </CardContent>
      </Card>

      {/* Add Existing Loan Dialog */}
      <Dialog open={showAddLoan} onOpenChange={setShowAddLoan}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="text-base">Add Existing Loan</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Bank / NBFC</Label>
                <Input
                  placeholder="e.g. HDFC Bank"
                  value={newLoan.bankName}
                  onChange={e => setNewLoan({ ...newLoan, bankName: e.target.value })}
                  className="h-9"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Loan Type</Label>
                <Select value={newLoan.loanType} onValueChange={v => setNewLoan({ ...newLoan, loanType: v })}>
                  <SelectTrigger className="h-9"><SelectValue placeholder="Select…" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Personal Loan">Personal Loan</SelectItem>
                    <SelectItem value="Home Loan">Home Loan</SelectItem>
                    <SelectItem value="Auto Loan">Auto Loan</SelectItem>
                    <SelectItem value="Business Loan">Business Loan</SelectItem>
                    <SelectItem value="Credit Card">Credit Card</SelectItem>
                    <SelectItem value="Education Loan">Education Loan</SelectItem>
                    <SelectItem value="Gold Loan">Gold Loan</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Outstanding (₹)</Label>
                <Input
                  type="number"
                  placeholder="0"
                  value={newLoan.outstandingAmount}
                  onChange={e => setNewLoan({ ...newLoan, outstandingAmount: e.target.value })}
                  className="h-9"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">EMI (₹)</Label>
                <Input
                  type="number"
                  placeholder="0"
                  value={newLoan.emi}
                  onChange={e => setNewLoan({ ...newLoan, emi: e.target.value })}
                  className="h-9"
                />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label className="text-xs">Tenure Remaining (months)</Label>
                <Input
                  type="number"
                  placeholder="0"
                  value={newLoan.tenure}
                  onChange={e => setNewLoan({ ...newLoan, tenure: e.target.value })}
                  className="h-9"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddLoan(false)}>Cancel</Button>
            <Button onClick={() => {
              if (!newLoan.bankName.trim() || !newLoan.loanType) {
                toast.error("Bank name and loan type are required");
                return;
              }
              const loan = {
                id: `loan-${Date.now()}`,
                bankName: newLoan.bankName.trim(),
                loanType: newLoan.loanType,
                outstandingAmount: Number(newLoan.outstandingAmount) || 0,
                emi: Number(newLoan.emi) || 0,
                tenure: Number(newLoan.tenure) || 0,
              };
              updateLead(lead.id, current => ({ existingLoans: [...(current.existingLoans ?? []), loan] }));
              setNewLoan({ bankName: "", loanType: "", outstandingAmount: "", emi: "", tenure: "" });
              setShowAddLoan(false);
              toast.success("Loan added");
            }}>Add Loan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revamped Call Log Dialog */}
      <Dialog open={showCallLog} onOpenChange={setShowCallLog}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="text-base">Log Call — {lead.name}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Date (max 24hr back)</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start text-left font-normal h-8 text-xs", !callDate && "text-muted-foreground")}>
                      <CalendarIcon className="mr-1 h-3 w-3" />
                      {callDate ? format(callDate, "PPP") : "Pick date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={callDate}
                      onSelect={setCallDate}
                      disabled={(d) => d > new Date() || d < new Date(Date.now() - 86400000)}
                      className={cn("p-3 pointer-events-auto")}
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div>
                <Label className="text-xs">Time</Label>
                <Input type="time" value={callTime} onChange={e => setCallTime(e.target.value)} className="h-8 text-xs" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Outcome *</Label>
                <Select value={callOutcome} onValueChange={(v) => {
                  setCallOutcome(v);
                  setCallDisposition("");
                  if (v === "not_connected") setCallDuration("0");
                }}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="connected">Connected</SelectItem>
                    <SelectItem value="not_connected">Not Connected</SelectItem>
                    <SelectItem value="invalid">Invalid / Compliance</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Duration (sec)</Label>
                <Input type="number" value={callDuration} onChange={e => setCallDuration(e.target.value)} disabled={callOutcome === "not_connected"} className="h-8 text-xs" />
              </div>
            </div>
            <div>
              <Label className="text-xs">Disposition *</Label>
              <Select value={callDisposition} onValueChange={setCallDisposition} disabled={!callOutcome}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder={callOutcome ? "Select disposition" : "Select outcome first"} />
                </SelectTrigger>
                <SelectContent>
                  {filteredGroups.map(g => (
                    <SelectGroup key={g.group}>
                      <SelectLabel className="text-[10px] font-bold">{g.group}</SelectLabel>
                      {g.items.map(d => (
                        <SelectItem key={d.type} value={d.type} className="text-xs">{d.label}</SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">Notes</Label><Textarea placeholder="Call notes..." value={callNotes} onChange={e => setCallNotes(e.target.value)} className="text-xs min-h-[60px]" /></div>
            <div>
              <Label className="text-xs">Next Action</Label>
              <Select value={callNextAction} onValueChange={setCallNextAction}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="follow_up">Schedule Follow-Up</SelectItem>
                  <SelectItem value="stb">Initiate STB</SelectItem>
                  <SelectItem value="close">Close Lead</SelectItem>
                  <SelectItem value="none">No Action</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {callNextAction === "follow_up" && (
              <>
                <div>
                  <Label className="text-xs">Follow-Up Date</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className={cn("w-full justify-start text-left font-normal h-8 text-xs", !followUpDate && "text-muted-foreground")}>
                        <CalendarIcon className="mr-1 h-3 w-3" />
                        {followUpDate ? format(followUpDate, "PPP") : "Pick follow-up date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={followUpDate}
                        onSelect={setFollowUpDate}
                        disabled={(d) => d < new Date()}
                        className={cn("p-3 pointer-events-auto")}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div>
                  <Label className="text-xs">Follow-Up Time (optional)</Label>
                  <Input
                    type="time"
                    value={followUpTime}
                    onChange={e => setFollowUpTime(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowCallLog(false)}>Cancel</Button>
            <Button size="sm" onClick={handleLogCall}>Save Call Log</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* EMI Calculator */}
      <Dialog open={showEMI} onOpenChange={setShowEMI}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-border">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Calculator className="h-4 w-4 text-primary" />
              </div>
              <div>
                <DialogTitle className="text-base font-semibold">EMI Calculator</DialogTitle>
                <p className="text-xs text-muted-foreground mt-0.5">Estimate monthly payments and outstanding balance</p>
              </div>
            </div>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-0">
            {/* Inputs */}
            <div className="md:col-span-2 p-6 space-y-5 border-r border-border bg-muted/20">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs flex items-center gap-1.5 text-muted-foreground"><IndianRupee className="h-3 w-3" /> Loan Amount</Label>
                  <span className="text-sm font-semibold tabular-nums">₹{(parseFloat(emiAmount) || 0).toLocaleString("en-IN")}</span>
                </div>
                <Input type="number" value={emiAmount} onChange={e => setEmiAmount(e.target.value)} className="h-9 text-sm" />
                <Slider value={[parseFloat(emiAmount) || 0]} min={50000} max={10000000} step={10000} onValueChange={(v) => setEmiAmount(String(v[0]))} />
                <div className="flex justify-between text-[10px] text-muted-foreground"><span>₹50K</span><span>₹1Cr</span></div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs flex items-center gap-1.5 text-muted-foreground"><Percent className="h-3 w-3" /> Interest Rate</Label>
                  <span className="text-sm font-semibold tabular-nums">{emiRate || 0}% p.a.</span>
                </div>
                <Input type="number" step="0.1" value={emiRate} onChange={e => setEmiRate(e.target.value)} className="h-9 text-sm" />
                <Slider value={[parseFloat(emiRate) || 0]} min={5} max={30} step={0.1} onValueChange={(v) => setEmiRate(String(v[0]))} />
                <div className="flex justify-between text-[10px] text-muted-foreground"><span>5%</span><span>30%</span></div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs flex items-center gap-1.5 text-muted-foreground"><CalendarDays className="h-3 w-3" /> Tenure</Label>
                  <span className="text-sm font-semibold tabular-nums">{emiTenure || 0} mo</span>
                </div>
                <Input type="number" value={emiTenure} onChange={e => setEmiTenure(e.target.value)} className="h-9 text-sm" />
                <Slider value={[parseInt(emiTenure) || 0]} min={6} max={360} step={6} onValueChange={(v) => setEmiTenure(String(v[0]))} />
                <div className="flex justify-between text-[10px] text-muted-foreground"><span>6 mo</span><span>30 yr</span></div>
              </div>
            </div>

            {/* Results */}
            <div className="md:col-span-3 p-6 space-y-4">
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
                <div className="text-[11px] uppercase tracking-wide text-muted-foreground font-medium">Monthly EMI</div>
                <div className="text-3xl font-bold text-primary tabular-nums mt-1">₹{emiCalc.emi.toLocaleString("en-IN")}</div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-border p-3">
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground font-medium">Principal</div>
                  <div className="text-sm font-semibold tabular-nums mt-0.5">₹{(parseFloat(emiAmount) || 0).toLocaleString("en-IN")}</div>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground font-medium">Total Interest</div>
                  <div className="text-sm font-semibold tabular-nums mt-0.5 text-amber-600">₹{emiCalc.totalInterest.toLocaleString("en-IN")}</div>
                </div>
                <div className="rounded-lg border border-border p-3 col-span-2">
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground font-medium">Total Payment</div>
                  <div className="text-sm font-semibold tabular-nums mt-0.5">₹{emiCalc.totalPayment.toLocaleString("en-IN")}</div>
                </div>
              </div>

              {/* Trend chart */}
              <div className="rounded-lg border border-border p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <TrendingDown className="h-3.5 w-3.5 text-primary" />
                    <span className="text-xs font-medium">Outstanding Balance Over Time</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground">{emiCalc.schedule.length - 1} months</span>
                </div>
                <div className="h-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={emiCalc.schedule} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="balanceGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                          <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} tickFormatter={(v) => v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : `₹${(v / 1000).toFixed(0)}K`} width={50} />
                      <RTooltip
                        contentStyle={{ fontSize: 11, borderRadius: 8, border: "1px solid hsl(var(--border))", background: "hsl(var(--background))" }}
                        formatter={(val: number, name: string) => [`₹${val.toLocaleString("en-IN")}`, name === "balance" ? "Balance" : name]}
                        labelFormatter={(l) => `Month ${l}`}
                      />
                      <Area type="monotone" dataKey="balance" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#balanceGrad)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reassign Dialog (Manager: cross-team) */}
      <Dialog open={showReassign} onOpenChange={setShowReassign}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reassign Lead — {lead.name}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            {lead.stbSubmissions.length > 0 && (
              <div className="p-2 rounded border border-destructive/30 text-xs text-destructive">
                ⚠ This lead has active STB submissions. Reassignment is blocked.
              </div>
            )}
            {(role === "manager" || role === "cluster_head") && (
              <div>
                <Label>Target Team</Label>
                <Select value={reassignTL} onValueChange={v => { setReassignTL(v); setReassignAgent(""); }}>
                  <SelectTrigger><SelectValue placeholder="Select team (for cross-team)" /></SelectTrigger>
                  <SelectContent>
                    {teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div>
              <Label>Assign to Agent *</Label>
              <Select value={reassignAgent} onValueChange={setReassignAgent}>
                <SelectTrigger><SelectValue placeholder="Select agent" /></SelectTrigger>
                <SelectContent>
                  {((role === "manager" || role === "cluster_head") && reassignTL
                    ? getAgentsForTeam(reassignTL).filter(a => a.id !== lead.assignedAgentId)
                    : getAgentsForTeam(lead.assignedTeamId).filter(a => a.id !== lead.assignedAgentId)
                  ).map(a => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Reason (optional)</Label>
              <Textarea placeholder="Reason for reassignment..." value={reassignReason} onChange={e => setReassignReason(e.target.value)} />
            </div>
            <div className="text-xs text-muted-foreground">
              Current Agent: {agents.find(a => a.id === lead.assignedAgentId)?.name} · Team: {teams.find(t => t.id === lead.assignedTeamId)?.name}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowReassign(false)}>Cancel</Button>
            <Button
              disabled={!reassignAgent || lead.stbSubmissions.length > 0}
              onClick={() => {
                const newAgent = agents.find(a => a.id === reassignAgent);
                logAudit({
                  ...actor,
                  action: "reassign_lead",
                  entityType: "lead",
                  entityId: lead.id,
                  entityLabel: lead.name,
                  before: { agentId: lead.assignedAgentId, agentName: agents.find(a => a.id === lead.assignedAgentId)?.name },
                  after: { agentId: reassignAgent, agentName: newAgent?.name, teamId: reassignTL || lead.assignedTeamId },
                  reason: reassignReason || undefined,
                });
                if (newAgent) updateLead(lead.id, { assignedAgentId: newAgent.id, assignedTeamId: newAgent.teamId });
                toast.success(`Lead reassigned to ${newAgent?.name}`);
                setShowReassign(false);
                setReassignAgent(""); setReassignTL(""); setReassignReason("");
              }}
            >
              Reassign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manager Override Dialog */}
      <Dialog open={showOverride} onOpenChange={setShowOverride}>
        <DialogContent>
          <DialogHeader><DialogTitle>Override Disposition — {lead.name}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="p-2 rounded border text-xs">
              <span className="text-muted-foreground">Current Stage:</span> <strong>{getStageLabel(lead.stage)}</strong>
              <br />
              <span className="text-muted-foreground">Current Disposition:</span> <strong>{getDispositionLabel(lead.disposition)}</strong>
            </div>
            <p className="text-xs text-muted-foreground">
              Overriding will reset the lead to its previous active stage, notify the agent, and log this action in the history.
            </p>
            <div>
              <Label>Reason *</Label>
              <Textarea placeholder="Why are you overriding this disposition?" value={overrideReason} onChange={e => setOverrideReason(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowOverride(false)}>Cancel</Button>
            <Button
              disabled={!overrideReason.trim()}
              onClick={() => {
                logAudit({
                  ...actor,
                  action: "override_disposition",
                  entityType: "lead",
                  entityId: lead.id,
                  entityLabel: lead.name,
                  before: { stage: lead.stage, disposition: lead.disposition },
                  reason: overrideReason,
                });
                const reopenedStage: LeadStage = lead.stage === "declined" ? "interested" : "contacted";
                updateLead(lead.id, { stage: reopenedStage });
                toast.success(`Lead reopened and moved to ${getStageLabel(reopenedStage)}`);
                setShowOverride(false);
                setOverrideReason("");
              }}
            >
              Confirm Override
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      </div>
    </div>
  );
};

export default LeadDetailPage;
