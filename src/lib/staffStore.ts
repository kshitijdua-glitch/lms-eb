import { useSyncExternalStore } from "react";
import { agents, teams } from "@/data/mockData";
import type { Agent } from "@/types/lms";

/**
 * Staff directory. Agents live in the shared `agents` list so every screen
 * (allocation, reassignment, reports) sees new and deactivated staff.
 */
export interface ManagerStaff {
  id: string;
  name: string;
  email: string;
  phone: string;
  teamIds: string[];
  status: "active" | "inactive";
}

export interface ClusterHeadStaff {
  id: string;
  name: string;
  email: string;
  phone: string;
  scope: string;
  status: "active" | "inactive";
}

const KEY = "lms.staff.v1";

const baseManagers: ManagerStaff[] = [
  { id: "mgr-1", name: "Vikram Mehta", email: "vikram.mehta@rupeeq.com", phone: "9810476325", teamIds: ["team-1"], status: "active" },
  { id: "mgr-2", name: "Anjali Kapoor", email: "anjali.kapoor@rupeeq.com", phone: "9833062714", teamIds: ["team-2"], status: "active" },
];

export const clusterHeads: ClusterHeadStaff[] = [
  { id: "ch-1", name: "Rohit Kapoor", email: "rohit.kapoor@rupeeq.com", phone: "9899154607", scope: "All India", status: "active" },
];

interface Persisted {
  addedAgents: Agent[];
  agentEdits: Record<string, Partial<Agent>>;
  addedManagers: ManagerStaff[];
}

let persisted: Persisted = { addedAgents: [], agentEdits: {}, addedManagers: [] };
let managers: ManagerStaff[] = [...baseManagers];
let version = 0;
const listeners = new Set<() => void>();

function applyToAgents() {
  for (const added of persisted.addedAgents) {
    if (!agents.some(a => a.id === added.id)) agents.push({ ...added });
  }
  for (const [id, patch] of Object.entries(persisted.agentEdits)) {
    const idx = agents.findIndex(a => a.id === id);
    if (idx !== -1) agents[idx] = { ...agents[idx], ...patch };
  }
  managers = [...baseManagers, ...persisted.addedManagers];
}

try {
  const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
  if (raw) persisted = { ...persisted, ...(JSON.parse(raw) as Partial<Persisted>) };
} catch {
  /* ignore unreadable data */
}
applyToAgents();

function commit() {
  applyToAgents();
  version += 1;
  try {
    localStorage.setItem(KEY, JSON.stringify(persisted));
  } catch {
    /* storage full or unavailable */
  }
  listeners.forEach(l => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export interface NewStaffInput {
  role: "agent" | "manager";
  name: string;
  email: string;
  phone: string;
  teamId: string;
}

/** Returns an error message, or null when the details are valid. */
export function validateStaff(input: NewStaffInput, ignoreId?: string): string | null {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (name.length < 3) return "Enter the staff member's full name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email address.";
  if (input.phone && !/^[6-9]\d{9}$/.test(input.phone.trim())) return "Enter a valid 10-digit mobile number.";
  if (!input.teamId) return "Select a team.";
  const taken =
    agents.some(a => a.id !== ignoreId && a.email.toLowerCase() === email) ||
    managers.some(m => m.id !== ignoreId && m.email.toLowerCase() === email) ||
    clusterHeads.some(c => c.email.toLowerCase() === email);
  if (taken) return "This email is already in use by another staff member.";
  return null;
}

export function addStaff(input: NewStaffInput): string {
  const team = teams.find(t => t.id === input.teamId);
  const base = { name: input.name.trim(), email: input.email.trim().toLowerCase(), phone: input.phone.trim() };
  if (input.role === "manager") {
    const id = `mgr-${Date.now()}`;
    persisted = { ...persisted, addedManagers: [...persisted.addedManagers, { id, ...base, teamIds: [input.teamId], status: "active" }] };
    commit();
    return id;
  }
  const id = `agent-${Date.now()}`;
  const manager = managers.find(m => m.teamIds.includes(input.teamId));
  const agent: Agent = {
    id,
    ...base,
    teamId: input.teamId,
    teamName: team?.name ?? "",
    managerId: manager?.id ?? team?.managerId ?? "",
    managerName: manager?.name ?? team?.managerName ?? "",
    status: "active",
    joinedAt: new Date().toISOString().slice(0, 10),
    leadsAssigned: 0,
    leadsConverted: 0,
  };
  persisted = { ...persisted, addedAgents: [...persisted.addedAgents, agent] };
  commit();
  return id;
}

export function updateAgent(id: string, patch: Partial<Agent>) {
  const withTeam = patch.teamId
    ? { ...patch, teamName: teams.find(t => t.id === patch.teamId)?.name ?? "", managerName: managers.find(m => m.teamIds.includes(patch.teamId!))?.name ?? "" }
    : patch;
  persisted = { ...persisted, agentEdits: { ...persisted.agentEdits, [id]: { ...persisted.agentEdits[id], ...withTeam } } };
  commit();
}

export function clearStaffChanges() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function useStaff() {
  useSyncExternalStore(subscribe, () => version, () => version);
  return { agents: [...agents], managers, clusterHeads };
}
