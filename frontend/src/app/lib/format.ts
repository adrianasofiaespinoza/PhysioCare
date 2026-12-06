import type { Appointment, Patient, Therapist, TreatmentPlan } from "../../services/api";

type Person = Pick<Patient, "first_name" | "last_name"> | Pick<Therapist, "first_name" | "last_name">;

export const fullName = (person?: Person | null) => (person ? `${person.first_name} ${person.last_name}` : "Unknown");

export const initials = (person?: Person | null) =>
  person ? `${person.first_name[0] ?? ""}${person.last_name[0] ?? ""}`.toUpperCase() : "?";

/** Short therapist name, e.g. "L. Medina". */
export const shortName = (person?: Person | null) => (person ? `${person.first_name[0]}. ${person.last_name}` : "Unknown");

// ── Dates (all local, without time zones: the API sends plain dates) ─────────────

export const parseDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const toISODate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const todayISO = () => toISODate(new Date());

export const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

export const startOfWeek = (date: Date) => addDays(date, -((date.getDay() + 6) % 7));

export const daysBetween = (from: string, to: string) =>
  Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / 86_400_000);

export const formatDate = (iso: string, options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) =>
  parseDate(iso).toLocaleDateString("en-US", options);

export const formatShortDate = (iso: string) => formatDate(iso, { weekday: "short", month: "short", day: "numeric" });

export const formatTime = (time: string) => time.slice(0, 5);

export const age = (birthDate: string) => {
  const birth = parseDate(birthDate);
  const now = new Date();
  const years = now.getFullYear() - birth.getFullYear();
  const beforeBirthday =
    now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate());
  return beforeBirthday ? years - 1 : years;
};

export const relativeDay = (iso: string) => {
  const diff = daysBetween(todayISO(), iso);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return diff > 0 ? `In ${diff} days` : formatDate(iso, { month: "short", day: "numeric" });
};

// ── Money ────────────────────────────────────────────────────────────────────────

export const money = (value: number | string, currency = "USD", digits = 0) =>
  Number(value).toLocaleString("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

export const percent = (value: number | null | undefined, digits = 0) =>
  value === null || value === undefined ? "—" : `${(value * 100).toFixed(digits)}%`;

/** Relative change between two values, or null when there is nothing to compare with. */
export const change = (current: number, previous: number) => (previous ? (current - previous) / previous : null);

// ── Domain helpers ───────────────────────────────────────────────────────────────

export const sortAppointments = (a: Appointment, b: Appointment) =>
  a.app_date.localeCompare(b.app_date) || a.app_time.localeCompare(b.app_time);

export type PatientStatus = "In treatment" | "Paused" | "Discharged" | "New";

/** A patient's status, deduced from their treatment plans. */
export function patientStatus(plans: TreatmentPlan[]): PatientStatus {
  if (plans.some((p) => p.plan_status === "Active")) return "In treatment";
  if (plans.some((p) => p.plan_status === "Paused")) return "Paused";
  if (plans.some((p) => p.plan_status === "Completed")) return "Discharged";
  return "New";
}

/** The plan that best describes a patient right now: active, then paused, then the latest. */
export function currentPlan(plans: TreatmentPlan[]): TreatmentPlan | undefined {
  const order = { Active: 0, Paused: 1, Completed: 2, Cancelled: 3 };
  return [...plans].sort((a, b) => order[a.plan_status] - order[b.plan_status] || b.start_date.localeCompare(a.start_date))[0];
}

export const planProgress = (plan?: TreatmentPlan) =>
  plan && plan.total_sessions ? plan.completed_sessions / plan.total_sessions : 0;

/** One color per therapist, used in the agenda. */
export const THERAPIST_COLORS = [
  { bg: "bg-[#dff3ee]", border: "border-l-[#2a9d8f]", dot: "bg-[#2a9d8f]" },
  { bg: "bg-[#e3effb]", border: "border-l-[#4a90d9]", dot: "bg-[#4a90d9]" },
  { bg: "bg-[#eeeafb]", border: "border-l-[#8b7fd6]", dot: "bg-[#8b7fd6]" },
  { bg: "bg-[#fdf1dc]", border: "border-l-[#e0a43a]", dot: "bg-[#e0a43a]" },
  { bg: "bg-[#fbe7e9]", border: "border-l-[#d9707c]", dot: "bg-[#d9707c]" },
];

export const therapistColor = (therapists: Therapist[], therapistId: number) => {
  const index = therapists.findIndex((t) => t.therapist_id === therapistId);
  return THERAPIST_COLORS[(index < 0 ? 0 : index) % THERAPIST_COLORS.length];
};

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
