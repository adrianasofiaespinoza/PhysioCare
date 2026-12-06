import { ArrowLeft, CalendarDays, CreditCard, FileText, LayoutDashboard, Layers, ListPlus, Mail, MapPin, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { api, type Patient } from "../../services/api";
import { Avatar, Button, ConfirmDialog, EmptyState, Panel, ProgressRing, Segmented } from "../components/common";
import { AppointmentForm, PatientForm, PlanForm, WaitlistForm } from "../components/forms";
import type { Navigation } from "../components/shell";
import { AppointmentStatus, PatientStatusBadge, PaymentStatus, PlanStatus } from "../components/status";
import { useData } from "../data";
import { PatientOverview, type ProfileTab } from "./PatientOverview";
import { age, formatDate, formatTime, fullName, initials, money, patientStatus, planProgress, sortAppointments } from "../lib/format";


export function PatientProfile({ patient, onNavigate }: { patient: Patient; onNavigate: (nav: Navigation) => void }) {
  const { plans, appointments, sessions, billings, therapists, settings, reload } = useData();
  const [tab, setTab] = useState<ProfileTab>(() => (plans.some((p) => p.patient_id === patient.patient_id) ? "overview" : "appointments"));
  const [dialog, setDialog] = useState<"edit" | "delete" | "appointment" | "plan" | "waitlist" | null>(null);

  const ownPlans = plans.filter((p) => p.patient_id === patient.patient_id).sort((a, b) => b.start_date.localeCompare(a.start_date));
  const ownAppointments = appointments.filter((a) => a.patient_id === patient.patient_id).sort(sortAppointments).reverse();
  const appointmentIds = new Set(ownAppointments.map((a) => a.appointment_id));
  const ownSessions = sessions.filter((s) => appointmentIds.has(s.appointment_id)).sort((a, b) => b.session_date.localeCompare(a.session_date));
  const ownBillings = billings.filter((b) => appointmentIds.has(b.appointment_id)).sort((a, b) => b.payment_date.localeCompare(a.payment_date));
  const therapistName = (id: number) => fullName(therapists.find((t) => t.therapist_id === id));
  const currency = settings?.currency ?? "USD";
  const paid = ownBillings.filter((b) => b.payment_status === "Paid").reduce((sum, b) => sum + Number(b.amount), 0);
  const due = ownBillings.filter((b) => b.payment_status !== "Paid").reduce((sum, b) => sum + Number(b.amount), 0);

  return (
    <>
      <button type="button" onClick={() => onNavigate({ view: "patients" })} className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline">
        <ArrowLeft className="size-4" /> All patients
      </button>

      <Panel className="mb-6 flex flex-col gap-5 p-6 lg:flex-row lg:items-center">
        <div className="flex items-center gap-4">
          <Avatar text={initials(patient)} seed={patient.patient_id} person={patient} size="xl" />
          <div>
            <h1 className="text-2xl font-extrabold">{fullName(patient)}</h1>
            <p className="text-sm text-ink-soft">
              {age(patient.birth_date)} years · {patient.gender === "F" ? "Female" : patient.gender === "M" ? "Male" : "Other"} · ID PC-{String(patient.patient_id).padStart(4, "0")}
            </p>
            <div className="mt-2">
              <PatientStatusBadge status={patientStatus(ownPlans)} />
            </div>
          </div>
        </div>
        <ul className="grid flex-1 gap-2 text-sm text-[#4d5f62] sm:grid-cols-2 lg:px-6">
          <li className="flex items-center gap-2">
            <Phone className="size-4 text-brand" /> {patient.phone_number}
          </li>
          <li className="flex items-center gap-2">
            <Mail className="size-4 text-brand" /> {patient.email}
          </li>
          <li className="flex items-center gap-2">
            <MapPin className="size-4 text-brand" /> {patient.address}
          </li>
          {patient.registered_on && (
            <li className="flex items-center gap-2">
              <CalendarDays className="size-4 text-brand" /> Registered {formatDate(patient.registered_on)}
            </li>
          )}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={Pencil} onClick={() => setDialog("edit")}>
            Edit
          </Button>
          <Button variant="secondary" icon={Trash2} onClick={() => setDialog("delete")}>
            Delete
          </Button>
        </div>
      </Panel>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "overview", label: "Overview", icon: LayoutDashboard },
            { value: "appointments", label: `Appointments (${ownAppointments.length})`, icon: CalendarDays },
            { value: "plans", label: `Plans (${ownPlans.length})`, icon: Layers },
            { value: "sessions", label: `Sessions (${ownSessions.length})`, icon: FileText },
            { value: "billing", label: `Billing (${ownBillings.length})`, icon: CreditCard },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={ListPlus} onClick={() => setDialog("waitlist")}>
            Waitlist
          </Button>
          <Button variant="secondary" icon={Layers} onClick={() => setDialog("plan")}>
            Assign treatment
          </Button>
          <Button icon={Plus} onClick={() => setDialog("appointment")}>
            New appointment
          </Button>
        </div>
      </div>

      {tab === "overview" && <PatientOverview patient={patient} onTab={setTab} />}

      <Panel className={tab === "overview" ? "hidden" : undefined}>
        {tab === "appointments" &&
          (ownAppointments.length === 0 ? (
            <EmptyState>No appointments yet.</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {ownAppointments.map((a) => (
                <li key={a.appointment_id} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
                  <span className="w-36 font-semibold">
                    {formatDate(a.app_date)} <span className="text-ink-soft">{formatTime(a.app_time)}</span>
                  </span>
                  <span className="min-w-0 flex-1 text-sm">
                    {a.notes}
                    <span className="block text-ink-soft">{therapistName(a.therapist_id)}</span>
                  </span>
                  <AppointmentStatus status={a.app_status} />
                </li>
              ))}
            </ul>
          ))}

        {tab === "plans" &&
          (ownPlans.length === 0 ? (
            <EmptyState>No treatment plans yet.</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {ownPlans.map((plan) => (
                <li key={plan.plan_id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <ProgressRing value={planProgress(plan)} />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{plan.diagnosis}</p>
                    <p className="text-sm text-ink-soft">
                      {formatDate(plan.start_date)} – {formatDate(plan.end_date)} · {plan.frequency} · {therapistName(plan.therapist_id)}
                    </p>
                    <p className="text-sm text-ink-soft">
                      {plan.completed_sessions} of {plan.total_sessions} sessions completed{plan.phase && ` · Phase: ${plan.phase}`}
                    </p>
                  </div>
                  <PlanStatus status={plan.plan_status} />
                </li>
              ))}
            </ul>
          ))}

        {tab === "sessions" &&
          (ownSessions.length === 0 ? (
            <EmptyState>No therapy sessions recorded.</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {ownSessions.map((s) => (
                <li key={s.session_id} className="grid grid-cols-[minmax(0,1fr)] gap-1 px-5 py-4 sm:grid-cols-[160px_1fr_auto] sm:items-center sm:gap-4">
                  <span className="font-semibold">{formatDate(s.session_date)}</span>
                  <span className="text-sm">
                    {s.techniques}
                    <span className="block text-ink-soft">{s.progress_notes}</span>
                  </span>
                  <span className="text-sm font-semibold">
                    Pain {s.pain_before ?? "—"} → {s.pain_level}
                  </span>
                </li>
              ))}
            </ul>
          ))}

        {tab === "billing" && (
          <>
            <div className="flex flex-wrap gap-6 border-b border-line px-5 py-4 text-sm">
              <span>
                Paid: <strong>{money(paid, currency, 2)}</strong>
              </span>
              <span>
                Outstanding: <strong>{money(due, currency, 2)}</strong>
              </span>
            </div>
            {ownBillings.length === 0 ? (
              <EmptyState>No billing records.</EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {ownBillings.map((b) => (
                  <li key={b.billing_id} className="flex flex-wrap items-center gap-4 px-5 py-3.5 text-sm">
                    <span className="w-28 font-semibold text-brand">{b.invoice_number}</span>
                    <span className="min-w-0 flex-1">
                      {b.concept ?? b.notes}
                      <span className="block text-ink-soft">
                        {formatDate(b.payment_date)} · {b.method}
                      </span>
                    </span>
                    <span className="font-bold">{money(b.amount, currency, 2)}</span>
                    <PaymentStatus status={b.payment_status} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Panel>

      <PatientForm open={dialog === "edit"} record={patient} onClose={() => setDialog(null)} />
      <AppointmentForm open={dialog === "appointment"} defaults={{ patient_id: patient.patient_id }} onClose={() => setDialog(null)} />
      <PlanForm open={dialog === "plan"} defaults={{ patient_id: patient.patient_id }} onClose={() => setDialog(null)} />
      <WaitlistForm open={dialog === "waitlist"} defaults={{ patient_id: patient.patient_id }} onClose={() => setDialog(null)} />
      <ConfirmDialog
        open={dialog === "delete"}
        title="Delete patient"
        message={`Delete ${fullName(patient)}? Their appointments, treatment plans, sessions and billing records are deleted too.`}
        onClose={() => setDialog(null)}
        onConfirm={async () => {
          await api.delete(`/patient/${patient.patient_id}`);
          onNavigate({ view: "patients" });
          await reload();
        }}
      />
    </>
  );
}
