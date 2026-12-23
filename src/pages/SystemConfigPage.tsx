import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Slider } from "@/components/ui/slider";
import { Plus, Save, Settings, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { usePriorityConfig } from "@/contexts/PriorityConfigContext";
import { calculatePriority } from "@/utils/priorityEngine";
import { loadLeadSources, loadSetting, saveSetting } from "@/lib/settingsStore";
import { useAudit, buildActor } from "@/contexts/AuditContext";
import { useRole } from "@/contexts/RoleContext";

const NOTIFICATION_TYPES = ["Follow-Up Due", "Follow-Up Missed", "Lead Expiry", "NC Escalation", "STB Status Update", "New Allocation", "Agent Not Logged In", "Consent Required"];
import { useLmsData } from "@/contexts/LmsDataContext";

const PriorityRulesTab = () => {
  const { leads } = useLmsData();
  const { config, updateConfig } = usePriorityConfig();
  const { logAudit } = useAudit();
  const { role } = useRole();
  const [localFactors, setLocalFactors] = useState(config.factors.map(f => ({ ...f })));
  const [hotThreshold, setHotThreshold] = useState(config.thresholds.hot);
  const [warmThreshold, setWarmThreshold] = useState(config.thresholds.warm);

  const handleSave = () => {
    const newConfig = { factors: localFactors, thresholds: { hot: hotThreshold, warm: warmThreshold } };
    if (warmThreshold >= hotThreshold) { toast.error("The Hot threshold must be higher than the Warm threshold"); return; }
    updateConfig(newConfig);
    logAudit({ ...buildActor(role), action: "config_change", entityType: "config", entityId: "priority", entityLabel: "Priority Rules", before: { hot: config.thresholds.hot, warm: config.thresholds.warm }, after: { hot: hotThreshold, warm: warmThreshold } });
    toast.success("Priority rules saved");
  };

  // Preview distribution
  const preview = { hot: 0, warm: 0, cold: 0 };
  const previewConfig = { factors: localFactors, thresholds: { hot: hotThreshold, warm: warmThreshold } };
  leads.forEach(lead => {
    const p = calculatePriority(lead, previewConfig);
    preview[p]++;
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle className="text-base">Scoring Factors</CardTitle></CardHeader>
        <CardContent>
          <div className="w-full overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Factor</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="w-32">Weight</TableHead>
                <TableHead className="w-20">Enabled</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {localFactors.map((factor, i) => (
                <TableRow key={factor.key}>
                  <TableCell className="font-medium text-sm">{factor.label}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{factor.description}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Slider
                        value={[factor.weight]}
                        min={-5}
                        max={5}
                        step={1}
                        onValueChange={([v]) => {
                          const updated = [...localFactors];
                          updated[i] = { ...updated[i], weight: v };
                          setLocalFactors(updated);
                        }}
                        className="w-20"
                      />
                      <span className="text-xs font-mono w-6 text-right">{factor.weight > 0 ? `+${factor.weight}` : factor.weight}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={factor.enabled}
                      onCheckedChange={v => {
                        const updated = [...localFactors];
                        updated[i] = { ...updated[i], enabled: v };
                        setLocalFactors(updated);
                      }}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Score Thresholds</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Hot Threshold (score ≥)</Label>
              <Input type="number" value={hotThreshold} onChange={e => setHotThreshold(Number(e.target.value))} />
            </div>
            <div>
              <Label>Warm Threshold (score ≥)</Label>
              <Input type="number" value={warmThreshold} onChange={e => setWarmThreshold(Number(e.target.value))} />
            </div>
          </div>
          <div className="text-xs text-muted-foreground">Leads scoring below the Warm threshold are marked Cold.</div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><RefreshCw className="h-4 w-4" /> Distribution Preview</CardTitle></CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="flex items-center gap-2">
              <Badge variant="destructive">Hot</Badge>
              <span className="text-sm font-semibold">{preview.hot}</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge>Warm</Badge>
              <span className="text-sm font-semibold">{preview.warm}</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary">Cold</Badge>
              <span className="text-sm font-semibold">{preview.cold}</span>
            </div>
            <span className="text-xs text-muted-foreground self-center ml-2">of {leads.length} total leads</span>
          </div>
        </CardContent>
      </Card>

      <Button onClick={handleSave}><Save className="h-4 w-4 mr-1" /> Save Priority Rules</Button>
    </div>
  );
};

const SystemConfigPage = () => {
  const { logAudit } = useAudit();
  const { role } = useRole();
  const [leadSources, setLeadSourcesState] = useState(loadLeadSources);
  const setLeadSources = (next: { name: string; active: boolean }[]) => { setLeadSourcesState(next); saveSetting("leadSources", next); };
  const [saved] = useState(() => ({
    allocation: loadSetting("allocation", { mode: "round_robin", leadsPerDay: "25", productMatching: true, activeOnly: true }),
    retry: loadSetting("retry", { maxNC: "5", retryHours: "4" }),
    aging: loadSetting("aging", { alertDays: "7", expiryDays: "90" }),
    notifications: loadSetting<Record<string, { realtime: boolean; summary: boolean }>>("notifications", {}),
  }));
  const [productMatching, setProductMatching] = useState(saved.allocation.productMatching);
  const [activeOnly, setActiveOnly] = useState(saved.allocation.activeOnly);
  const [retryHours, setRetryHours] = useState(saved.retry.retryHours);
  const [notifications, setNotifications] = useState(() =>
    Object.fromEntries(NOTIFICATION_TYPES.map(n => [n, saved.notifications[n] ?? { realtime: true, summary: false }])) as Record<string, { realtime: boolean; summary: boolean }>,
  );

  /** Saves one settings section and records who changed it. */
  const saveSection = (section: string, label: string, value: Record<string, unknown>, numeric: Record<string, string> = {}) => {
    const bad = Object.entries(numeric).find(([, v]) => !/^\d+$/.test(v.trim()) || Number(v) <= 0);
    if (bad) { toast.error(`${bad[0]} must be a whole number above zero`); return; }
    const before = loadSetting<Record<string, unknown> | null>(section, null);
    saveSetting(section, value);
    logAudit({ ...buildActor(role), action: "config_change", entityType: "config", entityId: section, entityLabel: label, before: before ?? undefined, after: value });
    toast.success(`${label} saved`);
  };
  const [newSource, setNewSource] = useState("");
  const [allocMode, setAllocMode] = useState(saved.allocation.mode);
  const [leadsPerDay, setLeadsPerDay] = useState(saved.allocation.leadsPerDay);
  const [maxNC, setMaxNC] = useState(saved.retry.maxNC);
  const [expiryDays, setExpiryDays] = useState(saved.aging.expiryDays);
  const [agingAlertDays, setAgingAlertDays] = useState(saved.aging.alertDays);
  const [bureauWindow, setBureauWindow] = useState("30");
  const [consentExpiry, setConsentExpiry] = useState("7");

  const addSource = () => {
    const name = newSource.trim();
    if (!name) { toast.error("Enter a source name"); return; }
    if (leadSources.some(s => s.name.toLowerCase() === name.toLowerCase())) { toast.error(`"${name}" is already a lead source`); return; }
    setLeadSources([...leadSources, { name, active: true }]);
    setNewSource("");
    logAudit({ ...buildActor(role), action: "config_change", entityType: "config", entityId: "leadSources", entityLabel: "Lead Sources", after: { added: name } });
    toast.success(`Lead source "${name}" added`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">System Configuration</h1>
          <p className="text-muted-foreground text-sm">Configure system-wide rules and settings. All changes are audit-logged.</p>
        </div>
        <Settings className="h-5 w-5 text-muted-foreground" />
      </div>

      <Tabs defaultValue="sources">
        <TabsList className="flex-wrap">
          <TabsTrigger value="sources">Lead Sources</TabsTrigger>
          <TabsTrigger value="allocation">Allocation Rules</TabsTrigger>
          <TabsTrigger value="retry">Retry Logic</TabsTrigger>
          <TabsTrigger value="aging">Aging & Expiry</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="priority">Priority Rules</TabsTrigger>
        </TabsList>

        <TabsContent value="sources" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Lead Sources</CardTitle></CardHeader>
            <CardContent>
              <div className="flex gap-2 mb-4">
                <Input placeholder="New source name" value={newSource} onChange={e => setNewSource(e.target.value)} className="max-w-xs" />
                <Button onClick={addSource}><Plus className="h-4 w-4 mr-1" /> Add</Button>
              </div>
              <div className="w-full overflow-x-auto">
              <Table>
                <TableHeader><TableRow><TableHead>Source</TableHead><TableHead>Status</TableHead><TableHead>Action</TableHead></TableRow></TableHeader>
                <TableBody>
                  {leadSources.map((s, i) => (
                    <TableRow key={s.name}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell><Badge variant={s.active ? "default" : "secondary"}>{s.active ? "Active" : "Inactive"}</Badge></TableCell>
                      <TableCell>
                        <Switch checked={s.active} onCheckedChange={v => {
                          setLeadSources(leadSources.map((x, j) => (j === i ? { ...x, active: v } : x)));
                          logAudit({ ...buildActor(role), action: "config_change", entityType: "config", entityId: "leadSources", entityLabel: "Lead Sources", before: { [s.name]: s.active ? "Active" : "Inactive" }, after: { [s.name]: v ? "Active" : "Inactive" } });
                          toast.success(`Source "${s.name}" ${v ? "activated" : "deactivated"}`);
                        }} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="allocation" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Allocation Rules</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Allocation Mode</Label>
                  <Select value={allocMode} onValueChange={setAllocMode}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="round_robin">Round Robin</SelectItem>
                      <SelectItem value="weighted">Weighted (by capacity)</SelectItem>
                      <SelectItem value="manual">Manual Only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Max Leads per Agent per Day</Label>
                  <Input type="number" value={leadsPerDay} onChange={e => setLeadsPerDay(e.target.value)} />
                </div>
              </div>
              <div className="flex gap-4 items-center">
                <div className="flex items-center gap-2">
                  <Switch checked={productMatching} onCheckedChange={setProductMatching} aria-label="Product matching enabled" /><Label className="text-sm">Product matching enabled</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={activeOnly} onCheckedChange={setActiveOnly} aria-label="Active agent only" /><Label className="text-sm">Active agent only (logged in within 24h)</Label>
                </div>
              </div>
              <Button onClick={() => saveSection("allocation", "Allocation Rules", { mode: allocMode, leadsPerDay, productMatching, activeOnly }, { "Max leads per agent per day": leadsPerDay })}><Save className="h-4 w-4 mr-1" /> Save</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="retry" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Retry Logic</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><Label>Max Consecutive NC before Escalation</Label><Input type="number" value={maxNC} onChange={e => setMaxNC(e.target.value)} /></div>
                <div><Label>Default Retry Interval (hours)</Label><Input type="number" value={retryHours} onChange={e => setRetryHours(e.target.value)} /></div>
              </div>
              <Button onClick={() => saveSection("retry", "Retry Logic", { maxNC, retryHours }, { "Max consecutive NC": maxNC, "Retry interval": retryHours })}><Save className="h-4 w-4 mr-1" /> Save</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="aging" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Lead Aging & Expiry</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><Label>Inactivity Alert (days)</Label><Input type="number" value={agingAlertDays} onChange={e => setAgingAlertDays(e.target.value)} /></div>
                <div><Label>Lead Expiry Threshold (days)</Label><Input type="number" value={expiryDays} onChange={e => setExpiryDays(e.target.value)} /></div>
              </div>
              <Button onClick={() => {
                if (Number(agingAlertDays) >= Number(expiryDays)) { toast.error("The inactivity alert must come before the expiry threshold"); return; }
                saveSection("aging", "Aging & Expiry", { alertDays: agingAlertDays, expiryDays }, { "Inactivity alert": agingAlertDays, "Lead expiry threshold": expiryDays });
              }}><Save className="h-4 w-4 mr-1" /> Save</Button>
            </CardContent>
          </Card>
        </TabsContent>


        <TabsContent value="notifications" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Notification Settings</CardTitle></CardHeader>
            <CardContent>
              <div className="w-full overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow><TableHead>Notification Type</TableHead><TableHead>Real-time</TableHead><TableHead>Summary</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {NOTIFICATION_TYPES.map(n => (
                    <TableRow key={n}>
                      <TableCell className="font-medium text-sm">{n}</TableCell>
                      <TableCell><Switch checked={notifications[n].realtime} onCheckedChange={v => setNotifications(prev => ({ ...prev, [n]: { ...prev[n], realtime: v } }))} aria-label={`${n} real-time`} /></TableCell>
                      <TableCell><Switch checked={notifications[n].summary} onCheckedChange={v => setNotifications(prev => ({ ...prev, [n]: { ...prev[n], summary: v } }))} aria-label={`${n} summary`} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>
              <Button className="mt-4" onClick={() => {
                saveSetting("notifications", notifications);
                logAudit({ ...buildActor(role), action: "config_change", entityType: "config", entityId: "notifications", entityLabel: "Notification Settings", after: { realTime: Object.values(notifications).filter(n => n.realtime).length, summary: Object.values(notifications).filter(n => n.summary).length } });
                toast.success("Notification settings saved");
              }}><Save className="h-4 w-4 mr-1" /> Save</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="priority" className="mt-4">
          <PriorityRulesTab />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default SystemConfigPage;
