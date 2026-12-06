import { Check, CheckCircle2, Clock, PauseCircle, RefreshCw, UserX, XCircle } from "lucide-react";
import type { Priority } from "../../services/api";
import type { PatientStatus } from "../lib/format";
import { Badge, type Tone } from "./common";

const APPOINTMENT: Record<string, { tone: Tone; label: string; icon: typeof Check }> = {
  scheduled: { tone: "blue", label: "Scheduled", icon: Clock },
  completed: { tone: "green", label: "Completed", icon: Check },
  cancelled: { tone: "gray", label: "Cancelled", icon: XCircle },
  "no-show": { tone: "red", label: "No-show", icon: UserX },
};

export function AppointmentStatus({ status }: { status: string }) {
  const style = APPOINTMENT[status.toLowerCase()] ?? { tone: "gray" as Tone, label: status, icon: Clock };
  return (
    <Badge tone={style.tone} icon={style.icon}>
      {style.label}
    </Badge>
  );
}

const PLAN: Record<string, { tone: Tone; label: string; icon: typeof Check }> = {
  Active: { tone: "green", label: "In progress", icon: CheckCircle2 },
  Paused: { tone: "amber", label: "Paused", icon: PauseCircle },
  Completed: { tone: "blue", label: "Completed", icon: Check },
  Cancelled: { tone: "gray", label: "Cancelled", icon: XCircle },
};

export function PlanStatus({ status }: { status: string }) {
  const style = PLAN[status] ?? { tone: "gray" as Tone, label: status, icon: Clock };
  return (
    <Badge tone={style.tone} icon={style.icon}>
      {style.label}
    </Badge>
  );
}

const PAYMENT: Record<string, { tone: Tone; icon: typeof Check }> = {
  paid: { tone: "green", icon: Check },
  pending: { tone: "amber", icon: Clock },
  "in process": { tone: "blue", icon: RefreshCw },
};

export function PaymentStatus({ status }: { status: string }) {
  const style = PAYMENT[status.toLowerCase()] ?? { tone: "gray" as Tone, icon: Clock };
  return (
    <Badge tone={style.tone} icon={style.icon}>
      {status}
    </Badge>
  );
}

const PATIENT: Record<PatientStatus, { tone: Tone; icon: typeof Check }> = {
  "In treatment": { tone: "green", icon: Check },
  Paused: { tone: "amber", icon: PauseCircle },
  Discharged: { tone: "blue", icon: CheckCircle2 },
  New: { tone: "purple", icon: Clock },
};

export function PatientStatusBadge({ status }: { status: PatientStatus }) {
  return (
    <Badge tone={PATIENT[status].tone} icon={PATIENT[status].icon}>
      {status}
    </Badge>
  );
}

const PRIORITY: Record<Priority, Tone> = { high: "red", medium: "amber", low: "green" };

export function PriorityBadge({ priority }: { priority: Priority }) {
  return <Badge tone={PRIORITY[priority]}>{priority[0].toUpperCase() + priority.slice(1)}</Badge>;
}
