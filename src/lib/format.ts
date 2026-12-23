/** Display helpers shared across screens (Indian date and ID conventions). */

export function formatDate(value: string | number | Date): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(value: string | number | Date): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true }).replace(/\b(am|pm)\b/, m => m.toUpperCase());
}

/** Customer-facing lead reference, e.g. lead-12 → RQL-100012. */
export function leadCode(id: string): string {
  const n = Number(id.replace(/\D/g, ""));
  return Number.isFinite(n) && n > 0 ? `RQL-${100000 + n}` : id.toUpperCase();
}

const followUpTypeLabels: Record<string, string> = {
  call: "Call",
  document_collection: "Document Collection",
  stb_follow_up: "Partner Follow-Up",
};

export function followUpTypeLabel(type: string): string {
  return followUpTypeLabels[type] ?? type.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}
