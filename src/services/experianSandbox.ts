import type { CreditBand, CreditReport, CreditScoreFactor, CreditTradeLine, Lead, UserRole } from "@/types/lms";

/**
 * Experian Griffith — SANDBOX simulator.
 *
 * No network calls and no credentials: this reproduces the shape and latency of
 * a bureau pull so the full credit workflow can be demonstrated end to end.
 * Results are deterministic per PAN, so re-pulling the same customer is stable.
 */

export const BUREAU_NAME = "Experian Griffith";

export class BureauError extends Error {
  code: "NO_HIT" | "UPSTREAM_TIMEOUT" | "INVALID_PAN";
  constructor(code: BureauError["code"], message: string) {
    super(message);
    this.code = code;
    this.name = "BureauError";
  }
}

function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function seeded(seed: number) {
  let s = seed || 1;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

export function bandForScore(score: number): CreditBand {
  if (score >= 780) return "excellent";
  if (score >= 720) return "good";
  if (score >= 650) return "fair";
  return "poor";
}

export const BAND_LABEL: Record<CreditBand, string> = {
  excellent: "Excellent",
  good: "Good",
  fair: "Fair",
  poor: "Poor",
  no_history: "No History",
};

const LENDERS = ["HDFC Bank", "ICICI Bank", "State Bank of India", "Axis Bank", "Kotak Mahindra", "Bajaj Finserv", "IDFC First"];
const ACCOUNT_TYPES = ["Personal Loan", "Auto Loan", "Credit Card", "Consumer Durable Loan", "Home Loan"];

export interface BureauPullInput {
  lead: Pick<Lead, "id" | "name" | "pan" | "mobile" | "dob" | "monthlyIncome" | "creditScore"> & Partial<Pick<Lead, "existingLoans">>;
  pulledBy: string;
  pulledByRole: UserRole;
  /** Force a specific failure for demo purposes */
  simulate?: "no_hit" | "timeout";
}

const LATENCY_MS = 1600;

export async function fetchCreditReport({ lead, pulledBy, pulledByRole, simulate }: BureauPullInput): Promise<CreditReport> {
  await new Promise(r => setTimeout(r, LATENCY_MS));

  if (simulate === "no_hit") {
    throw new BureauError("NO_HIT", `No bureau record found for PAN ${lead.pan}. Capture full PAN and retry.`);
  }
  if (simulate === "timeout") {
    throw new BureauError("UPSTREAM_TIMEOUT", "Experian Griffith did not respond in time. Retry the pull.");
  }
  if (!lead.pan) {
    throw new BureauError("INVALID_PAN", "PAN is required for a bureau enquiry.");
  }

  return buildCreditReport({ lead, pulledBy, pulledByRole });
}

/** Builds the bureau file for a customer. Deterministic per PAN. */
export function buildCreditReport({ lead, pulledBy, pulledByRole, pulledAt }: Omit<BureauPullInput, "simulate"> & { pulledAt?: string }): CreditReport {

  const seed = hash(`${lead.pan}|${lead.id}`);
  const rnd = seeded(seed);

  // Anchor on the seeded score when present so downstream demo data stays coherent.
  const score = lead.creditScore ?? 560 + Math.floor(rnd() * 290);
  const band = bandForScore(score);

  const monthsAgo = (m: number) => {
    const d = new Date();
    d.setMonth(d.getMonth() - m);
    return d.toISOString();
  };
  const dpdFor = () => (score >= 720 ? 0 : rnd() > 0.7 ? [15, 30, 60, 90][Math.floor(rnd() * 4)] : 0);

  // Active accounts mirror the customer's running loans so the bureau file,
  // the obligations and FOIR on the profile always agree.
  const running = lead.existingLoans ?? [];
  const tradeLines: CreditTradeLine[] = running.map((loan, i) => {
    const repaid = 0.15 + rnd() * 0.45;
    return {
      id: `tl-${lead.id}-${i}`,
      lender: loan.bankName,
      accountType: loan.loanType,
      sanctionedAmount: Math.round(loan.outstandingAmount / (1 - repaid) / 1000) * 1000,
      outstandingAmount: loan.outstandingAmount,
      emi: loan.emi,
      tenure: loan.tenure,
      openedAt: monthsAgo(4 + Math.floor(rnd() * 40)),
      status: "active" as const,
      maxDpd: dpdFor(),
    };
  });
  // Most customers also carry a credit card and an older, closed account.
  if (rnd() > 0.35) {
    const limit = Math.max(30000, Math.round((lead.monthlyIncome * (1.5 + rnd() * 2)) / 10000) * 10000);
    tradeLines.push({
      id: `tl-${lead.id}-cc`,
      lender: LENDERS[Math.floor(rnd() * LENDERS.length)],
      accountType: "Credit Card",
      sanctionedAmount: limit,
      outstandingAmount: Math.round((limit * (0.05 + rnd() * 0.4)) / 100) * 100,
      emi: 0,
      tenure: 0,
      openedAt: monthsAgo(12 + Math.floor(rnd() * 60)),
      status: "active",
      maxDpd: dpdFor(),
    });
  }
  if (rnd() > 0.4) {
    tradeLines.push({
      id: `tl-${lead.id}-closed`,
      lender: LENDERS[Math.floor(rnd() * LENDERS.length)],
      accountType: ACCOUNT_TYPES[Math.floor(rnd() * 2) === 0 ? 0 : 3],
      sanctionedAmount: 50000 + Math.floor(rnd() * 30) * 10000,
      outstandingAmount: 0,
      emi: 0,
      tenure: 12 + Math.floor(rnd() * 36),
      openedAt: monthsAgo(40 + Math.floor(rnd() * 40)),
      status: "closed",
      maxDpd: 0,
    });
  }

  const active = tradeLines.filter(t => t.status === "active");
  const totalObligations = active.reduce((sum, t) => sum + t.emi, 0);
  const maxDpd = tradeLines.reduce((m, t) => Math.max(m, t.maxDpd), 0);
  const enquiries6m = Math.floor(rnd() * 5);
  const enquiries12m = enquiries6m + Math.floor(rnd() * 5);
  const writeOff = score < 620 && rnd() > 0.7;

  const scoreFactors: CreditScoreFactor[] = [];
  if (maxDpd === 0) {
    scoreFactors.push({ label: "Clean repayment history", impact: "positive", detail: "No days-past-due reported in the last 24 months" });
  } else {
    scoreFactors.push({ label: "Delinquency reported", impact: "negative", detail: `Worst delinquency of ${maxDpd} DPD in last 24 months` });
  }
  if (enquiries6m >= 3) {
    scoreFactors.push({ label: "High recent enquiries", impact: "negative", detail: `${enquiries6m} credit enquiries in the last 6 months` });
  } else {
    scoreFactors.push({ label: "Low enquiry velocity", impact: "positive", detail: `${enquiries6m} enquiries in the last 6 months` });
  }
  const utilisation = active.length
    ? Math.round((active.reduce((s, t) => s + t.outstandingAmount, 0) / active.reduce((s, t) => s + t.sanctionedAmount, 0)) * 100)
    : 0;
  scoreFactors.push({
    label: utilisation > 60 ? "High credit utilisation" : "Healthy credit utilisation",
    impact: utilisation > 60 ? "negative" : "positive",
    detail: `${utilisation}% of sanctioned limits currently utilised`,
  });
  if (active.length > 3) {
    scoreFactors.push({ label: "Multiple active obligations", impact: "negative", detail: `${active.length} active credit accounts` });
  }
  if (writeOff) {
    scoreFactors.push({ label: "Write-off reported", impact: "negative", detail: "A settled/written-off account exists on the bureau file" });
  }

  const ref = `EXP-GRF-${String(seed).slice(0, 8)}`;

  return {
    referenceId: ref,
    bureau: BUREAU_NAME,
    environment: "sandbox",
    pulledAt: pulledAt ?? new Date().toISOString(),
    pulledBy,
    pulledByRole,
    pan: lead.pan,
    score,
    band,
    scoreFactors,
    tradeLines,
    enquiries6m,
    enquiries12m,
    totalObligations,
    activeAccounts: active.length,
    maxDpd,
    writeOff,
  };
}

/** Bureau pulls are throttled to one every 15 minutes per customer in production. */
export const REPULL_COOLDOWN_MINUTES = 15;

export function repullAvailableAt(report: CreditReport | null | undefined): Date | null {
  if (!report) return null;
  return new Date(new Date(report.pulledAt).getTime() + REPULL_COOLDOWN_MINUTES * 60000);
}
