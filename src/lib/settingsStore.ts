import { defaultLeadSources } from "@/data/mockData";

/** System settings saved by the Cluster Head and Data Admin; kept across sessions. */
const KEY = "lms.settings.v1";

export interface LeadSourceSetting { name: string; active: boolean }

type Saved = Record<string, unknown>;

function readAll(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Saved) : {};
  } catch {
    return {};
  }
}

export function loadSetting<T>(section: string, fallback: T): T {
  const value = readAll()[section];
  if (value === undefined || value === null) return fallback;
  if (Array.isArray(fallback) || typeof fallback !== "object") return value as T;
  return { ...fallback, ...(value as object) } as T;
}

export function saveSetting<T>(section: string, value: T): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [section]: value }));
  } catch {
    // Storage unavailable: the setting still applies for this session.
  }
}

export function clearSettings(): void {
  try { localStorage.removeItem(KEY); } catch { /* nothing saved */ }
}

export function loadLeadSources(): LeadSourceSetting[] {
  return loadSetting<LeadSourceSetting[]>("leadSources", defaultLeadSources.map(name => ({ name, active: true })));
}

/** Sources that can be picked when uploading or creating leads. */
export function activeLeadSources(): string[] {
  return loadLeadSources().filter(s => s.active).map(s => s.name);
}
