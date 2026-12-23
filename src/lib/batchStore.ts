import { useSyncExternalStore } from "react";
import type { Lead, ProductType } from "@/types/lms";
import { calculatePriority } from "@/utils/priorityEngine";

/** A customer row read from an uploaded file, ready to become a lead. */
export interface UploadedRow {
  name: string;
  mobile: string;
  email: string;
  city: string;
  state: string;
  pinCode: string;
  productType: ProductType;
  monthlyIncome: number;
  loanAmount: number;
  companyName: string;
  employmentType: Lead["employmentType"];
  pan: string;
}

export type BatchStatus = "Unallocated" | "Partial" | "Allocated";

export interface LeadBatch {
  id: string;
  name: string;
  fileName: string;
  source: string;
  product: string;
  uploadDate: string;
  uploadedBy: string;
  total: number;
  valid: number;
  rejected: number;
  /** Leads still waiting to be allocated. */
  pending: number;
  status: BatchStatus;
  allocatedTo: string;
  allocDate: string;
  rows?: UploadedRow[];
}

const KEY = "lms.batches.v1";

const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() - offset);
  return d.toISOString().slice(0, 10);
};

const seed = (): LeadBatch[] => [
  { id: "batch-1", name: "RupeeQ_PL_GoogleAds_Dec18", fileName: "RupeeQ_PL_GoogleAds_Dec18.csv", source: "Google Ads", product: "Personal Loan", uploadDate: day(1), uploadedBy: "Priya Shah", total: 250, valid: 238, rejected: 12, pending: 238, status: "Unallocated", allocatedTo: "—", allocDate: "" },
  { id: "batch-2", name: "Partner_HL_Leads_Q3", fileName: "Partner_HL_Leads_Q3.csv", source: "Partner", product: "Home Loan", uploadDate: day(2), uploadedBy: "Priya Shah", total: 90, valid: 85, rejected: 5, pending: 85, status: "Unallocated", allocatedTo: "—", allocDate: "" },
  { id: "batch-3", name: "Meta_PL_Campaign_Nov", fileName: "Meta_PL_Campaign_Nov.csv", source: "Facebook", product: "Personal Loan", uploadDate: day(3), uploadedBy: "Priya Shah", total: 150, valid: 142, rejected: 8, pending: 42, status: "Partial", allocatedTo: "Delhi NCR Team", allocDate: day(2) },
  { id: "batch-4", name: "IVR_CC_Dec_Week2", fileName: "IVR_CC_Dec_Week2.csv", source: "IVR", product: "Credit Card", uploadDate: day(4), uploadedBy: "Priya Shah", total: 20, valid: 18, rejected: 2, pending: 18, status: "Unallocated", allocatedTo: "—", allocDate: "" },
  { id: "batch-5", name: "Website_BL_Organic_Dec", fileName: "Website_BL_Organic_Dec.csv", source: "Website", product: "Business Loan", uploadDate: day(5), uploadedBy: "Priya Shah", total: 34, valid: 31, rejected: 3, pending: 31, status: "Unallocated", allocatedTo: "—", allocDate: "" },
  { id: "batch-6", name: "RupeeQ_PL_GoogleAds_Dec10", fileName: "RupeeQ_PL_GoogleAds_Dec10.csv", source: "Google Ads", product: "Personal Loan", uploadDate: day(13), uploadedBy: "Priya Shah", total: 250, valid: 238, rejected: 12, pending: 0, status: "Allocated", allocatedTo: "Vikram Mehta's group", allocDate: day(12) },
  { id: "batch-7", name: "Meta_CC_Campaign_Dec04", fileName: "Meta_CC_Campaign_Dec04.csv", source: "Facebook", product: "Credit Card", uploadDate: day(19), uploadedBy: "Priya Shah", total: 150, valid: 142, rejected: 8, pending: 0, status: "Allocated", allocatedTo: "Anjali Kapoor's group", allocDate: day(18) },
  { id: "batch-8", name: "Referral_PL_Nov_Week4", fileName: "Referral_PL_Nov_Week4.csv", source: "Referral", product: "Personal Loan", uploadDate: day(24), uploadedBy: "Priya Shah", total: 200, valid: 195, rejected: 5, pending: 0, status: "Allocated", allocatedTo: "Round robin · all active agents", allocDate: day(24) },
];

let batches: LeadBatch[] = seed();
try {
  const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
  if (raw) batches = JSON.parse(raw) as LeadBatch[];
} catch {
  /* keep the default list */
}

const listeners = new Set<() => void>();
function commit(next: LeadBatch[]) {
  batches = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(batches));
  } catch {
    /* storage full or unavailable */
  }
  listeners.forEach(l => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useBatches(): LeadBatch[] {
  return useSyncExternalStore(subscribe, () => batches, () => batches);
}

export function addBatch(batch: Omit<LeadBatch, "id" | "uploadDate" | "pending" | "status" | "allocatedTo" | "allocDate">): LeadBatch {
  const created: LeadBatch = {
    ...batch,
    id: `batch-${Date.now()}`,
    uploadDate: new Date().toISOString().slice(0, 10),
    pending: batch.valid,
    status: "Unallocated",
    allocatedTo: "—",
    allocDate: "",
  };
  commit([created, ...batches]);
  return created;
}

export function markBatchAllocated(id: string, allocatedTo: string) {
  commit(batches.map(b => (b.id === id ? { ...b, pending: 0, status: "Allocated", allocatedTo, allocDate: new Date().toISOString().slice(0, 10) } : b)));
}

export function clearBatchChanges() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** Turns an uploaded row into a new, uncontacted lead owned by the given agent. */
export function leadFromRow(row: UploadedRow, opts: { id: string; source: string; agentId: string; teamId: string }): Lead {
  const now = new Date();
  const expires = new Date(now.getTime() + 90 * 86400000);
  const lead: Lead = {
    id: opts.id,
    name: row.name,
    mobile: row.mobile,
    email: row.email,
    pan: row.pan ? `${row.pan.slice(0, 4)}XXXX${row.pan.slice(-2)}` : "",
    dob: "",
    city: row.city,
    state: row.state,
    pinCode: row.pinCode,
    companyName: row.companyName,
    employmentType: row.employmentType,
    monthlyIncome: row.monthlyIncome,
    existingObligations: 0,
    foir: 0,
    productType: row.productType,
    loanAmount: row.loanAmount,
    stage: "new",
    disposition: "no_response",
    priority: "cold",
    source: opts.source,
    leadSource: opts.source,
    assignedAgentId: opts.agentId,
    assignedTeamId: opts.teamId,
    creditScore: null,
    existingLoans: [],
    selectedBanks: [],
    stbSubmissions: [],
    callLogs: [],
    followUps: [],
    notes: [],
    createdAt: now.toISOString(),
    lastActivityAt: now.toISOString(),
    allocatedAt: now.toISOString(),
    consentStatus: "not_sent",
    retryCount: 0,
    expiresAt: expires.toISOString(),
  };
  return { ...lead, priority: calculatePriority(lead) };
}
