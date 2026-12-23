import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDateTime } from "@/lib/format";

export interface RescheduleTarget {
  id: string;
  leadId: string;
  leadName: string;
  scheduledAt: string;
}

const toLocalInput = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** Pick a new date and time for a follow-up. The new time must be in the future. */
export function RescheduleFollowUpDialog({
  target,
  onClose,
  onConfirm,
}: {
  target: RescheduleTarget | null;
  onClose: () => void;
  onConfirm: (target: RescheduleTarget, scheduledAt: string) => void;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!target) return;
    const next = new Date();
    next.setDate(next.getDate() + 1);
    next.setHours(11, 0, 0, 0);
    setValue(toLocalInput(next));
    setError("");
  }, [target]);

  const submit = () => {
    if (!target) return;
    const when = new Date(value);
    if (!value || Number.isNaN(when.getTime())) {
      setError("Choose a date and time.");
      return;
    }
    if (when.getTime() <= Date.now()) {
      setError("Choose a time in the future.");
      return;
    }
    onConfirm(target, when.toISOString());
  };

  return (
    <Dialog open={!!target} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reschedule follow-up</DialogTitle>
          <DialogDescription>
            {target ? `${target.leadName} · currently ${formatDateTime(target.scheduledAt)}` : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="reschedule-at">New date and time</Label>
          <Input
            id="reschedule-at"
            type="datetime-local"
            value={value}
            min={toLocalInput(new Date())}
            onChange={e => { setValue(e.target.value); setError(""); }}
          />
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit}>Save new time</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
