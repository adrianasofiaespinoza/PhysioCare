// Base URL of the PhysioCare API. Set VITE_API_URL at build time; an empty value means
// "same origin" (used when Flask serves the built frontend).
export const API_URL: string = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:5000";

export interface Patient {
  patient_id: number;
  first_name: string;
  last_name: string;
  birth_date: string;
  gender: string;
  phone_number: string;
  email: string;
  address: string;
  registered_on: string | null;
}

export interface Therapist {
  therapist_id: number;
  first_name: string;
  last_name: string;
  specialization: string;
  phone_number: string;
  email: string;
  hire_date: string;
  license_no: string;
  active: boolean;
  gender?: string | null;
}

export interface TreatmentPlan {
  plan_id: number;
  patient_id: number;
  therapist_id: number;
  diagnosis: string;
  start_date: string;
  end_date: string;
  frequency: string;
  plan_status: PlanStatus;
  phase: string | null;
  goal: string | null;
  body_area: BodyArea | null;
  milestones: PlanMilestone[];
  tasks: PlanTask[];
  completed_sessions: number;
  total_sessions: number;
  next_appointment: { date: string; time: string } | null;
}

export interface PlanMilestone {
  milestone_id?: number;
  title: string;
  start_week: number;
  end_week: number;
}

export interface PlanTask {
  task_id?: number;
  text: string;
  done: boolean;
}

export const BODY_AREAS = {
  neck: "Neck",
  shoulder: "Shoulder",
  upper_back: "Upper back",
  lower_back: "Lower back",
  elbow: "Elbow",
  wrist: "Wrist",
  hip: "Hip",
  knee: "Knee",
  ankle: "Ankle",
} as const;
export type BodyArea = keyof typeof BODY_AREAS;

export type PlanStatus = "Active" | "Paused" | "Completed" | "Cancelled";
export const PLAN_STATUSES: PlanStatus[] = ["Active", "Paused", "Completed", "Cancelled"];

export interface Appointment {
  appointment_id: number;
  patient_id: number;
  therapist_id: number;
  plan_id: number | null;
  room_id: number | null;
  app_date: string;
  app_time: string;
  app_status: string;
  notes: string;
}

export const APPOINTMENT_STATUSES = ["scheduled", "completed", "cancelled", "no-show"] as const;

export interface SessionMeasurement {
  measurement_id?: number;
  movement: string;
  degrees: number;
}

export interface SessionExercise {
  exercise_id?: number;
  name: string;
  sets: number;
  reps: string;
  done: boolean;
}

export interface TherapySession {
  session_id: number;
  appointment_id: number;
  session_date: string;
  techniques: string;
  pain_before: number | null;
  pain_level: number;
  duration_min: number | null;
  progress_notes: string;
  measurements: SessionMeasurement[];
  exercises: SessionExercise[];
}

export interface Billing {
  billing_id: number;
  invoice_number: string;
  appointment_id: number;
  amount: string;
  payment_date: string;
  due_date: string | null;
  concept: string | null;
  method: string;
  payment_status: string;
  notes: string;
}

export const PAYMENT_METHODS = ["Card", "Cash", "Transfer", "Insurance"];
export const PAYMENT_STATUSES = ["Paid", "Pending", "In process"];

export interface Room {
  room_id: number;
  name: string;
  active: boolean;
}

export type Priority = "high" | "medium" | "low";

export interface WaitlistEntry {
  entry_id: number;
  patient_id: number;
  patient_name: string;
  reason: string;
  priority: Priority;
  created_on: string;
}

export interface TemplateExercise {
  exercise_id?: number;
  name: string;
  sets: number;
  reps: string;
}

export interface ExerciseTemplate {
  template_id: number;
  name: string;
  description: string;
  exercises: TemplateExercise[];
}

export interface ClinicSettings {
  clinic_name: string;
  specialty: string;
  tax_id: string;
  currency: string;
  description: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  opening_hour: number;
  closing_hour: number;
  working_days: string;
  user_name: string;
  user_role: string;
  user_avatar: string;
}

export interface PeriodTotals {
  patients: number;
  new_patients: number;
  appointments: number;
  attended: number;
  missed: number;
  attendance_rate: number | null;
  revenue: string;
}

export interface ReportSummary {
  start: string;
  end: string;
  current: PeriodTotals;
  previous: PeriodTotals;
  plans: { completed: number; ongoing: number; discharge_rate: number | null };
  by_therapist: { therapist_id: number; name: string; attended: number }[];
  months: { month: string; patients: number; appointments: number; attended: number; revenue: string }[];
}

export interface ScheduleSummary {
  status: string;
  message: string;
  count: number;
  failed: number;
  total_dates: number;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || data.message || `Request failed (${response.status})`);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body: unknown) => request<T>("POST", path, body),
  put: <T>(path: string, body: unknown) => request<T>("PUT", path, body),
  delete: <T>(path: string) => request<T>("DELETE", path),
};

/** Message of a caught error, or ``fallback`` if it has none. */
export const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;
