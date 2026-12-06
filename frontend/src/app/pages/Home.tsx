import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, PersonStanding, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { api, type Appointment, type ScheduleSummary } from "../../services/api";
import { ActionMenu, Avatar, Button, EmptyState, IconButton, LinkButton, Panel, PanelHeader } from "../components/common";
import { AppointmentForm, PlanForm, SessionForm } from "../components/forms";
import type { Navigation } from "../components/shell";
import { AppointmentStatus } from "../components/status";
import { cn } from "../lib/cn";
import { useData } from "../data";
import { WEEKDAYS, addDays, formatShortDate, formatTime, fullName, initials, relativeDay, sortAppointments, startOfWeek, toISODate, todayISO } from "../lib/format";

function WelcomeIllustration() {
  return (
    <svg viewBox="0 0 520 220" className="absolute right-0 bottom-0 hidden h-full md:block" aria-hidden>
      <path d="M140 220 C190 120 320 70 520 60 L520 220 Z" fill="#cfeae4" />
      <path d="M260 220 C300 160 390 130 520 130 L520 220 Z" fill="#b5ded5" />
      {/* plant */}
      <rect x="250" y="150" width="46" height="44" rx="8" fill="#f4f8f7" />
      <path d="M273 150 C262 120 238 108 222 112 C236 122 252 132 266 150 Z" fill="#3c9f6e" />
      <path d="M273 150 C276 112 298 92 318 92 C304 108 290 126 280 150 Z" fill="#52b27f" />
      <path d="M273 150 C254 132 246 100 252 84 C262 100 270 122 276 150 Z" fill="#2f8a5d" />
      {/* towel */}
      <rect x="300" y="176" width="70" height="20" rx="10" fill="#ffffff" />
      <rect x="306" y="162" width="58" height="18" rx="9" fill="#eef4f3" />
      {/* exercise ball */}
      <circle cx="450" cy="138" r="70" fill="#2aa597" />
      <path d="M392 102 C430 120 470 120 512 98" stroke="#5cc8b9" strokeWidth="5" fill="none" />
      <path d="M386 150 C430 172 478 170 516 146" stroke="#1f8a7e" strokeWidth="5" fill="none" />
      <circle cx="428" cy="104" r="14" fill="#ffffff" opacity="0.25" />
    </svg>
  );
}

function WeekCalendar({ onNavigate }: { onNavigate: (nav: Navigation) => void }) {
  const { appointments } = useData();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const busy = useMemo(() => new Set(appointments.filter((a) => a.app_status !== "cancelled").map((a) => a.app_date)), [appointments]);
  const today = todayISO();
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const label = addDays(weekStart, 3).toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <Panel>
      <PanelHeader
        icon={CalendarDays}
        title="Agenda"
        action={
          <div className="flex items-center gap-1">
            <IconButton icon={ChevronLeft} label="Previous week" onClick={() => setWeekStart((d) => addDays(d, -7))} className="bg-page" />
            <span className="min-w-28 text-center text-sm font-semibold">{label}</span>
            <IconButton icon={ChevronRight} label="Next week" onClick={() => setWeekStart((d) => addDays(d, 7))} className="bg-page" />
          </div>
        }
      />
      <div className="grid grid-cols-7 gap-0.5 px-3 pb-5 text-center sm:gap-1 sm:px-4">
        {WEEKDAYS.map((day) => (
          <span key={day} className="py-2 text-sm font-semibold text-ink-soft">
            {day}
          </span>
        ))}
        {days.map((day) => {
          const iso = toISODate(day);
          return (
            <button
              key={iso}
              type="button"
              onClick={() => onNavigate({ view: "agenda", param: iso })}
              className={cn("mx-auto flex h-14 w-full max-w-11 flex-col items-center justify-center rounded-xl text-base font-semibold", iso === today ? "bg-brand text-white" : "hover:bg-mint")}
            >
              {day.getDate()}
              <span className={cn("mt-1 size-1.5 rounded-full", busy.has(iso) ? (iso === today ? "bg-white" : "bg-brand") : "bg-transparent")} />
            </button>
          );
        })}
      </div>
    </Panel>
  );
}

export function Home({ onNavigate }: { onNavigate: (nav: Navigation) => void }) {
  const { appointments, patients, plans, sessions, settings, reload } = useData();
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [creating, setCreating] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [sessionFor, setSessionFor] = useState<number | null>(null);
  const [scheduled, setScheduled] = useState<ScheduleSummary | null>(null);
  const today = todayISO();

  const todays = appointments.filter((a) => a.app_date === today && a.app_status !== "cancelled").sort(sortAppointments);
  const upcoming = appointments.filter((a) => a.app_date > today && a.app_status === "scheduled").sort(sortAppointments).slice(0, 4);
  const shown = todays.length ? todays : upcoming;
  const withSession = new Set(sessions.map((s) => s.appointment_id));

  const setStatus = async (appointment: Appointment, status: string) => {
    await api.put(`/appointment/${appointment.appointment_id}`, { app_status: status });
    await reload("appointments", "plans");
  };

  return (
    <>
      <div className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-r from-[#e3f1ef] via-[#eaf6f4] to-[#dff0ec] px-8 py-10 sm:py-12">
        <WelcomeIllustration />
        <div className="relative max-w-md">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Welcome to {settings?.clinic_name ?? "PhysioCare"}!</h1>
          <p className="mt-3 text-[17px] text-[#4d5f62]">Manage your patients, appointments and treatments from one place.</p>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel>
          <PanelHeader
            icon={CalendarDays}
            title={todays.length || !upcoming.length ? "Today's appointments" : "Coming up"}
            action={
              <LinkButton onClick={() => onNavigate({ view: "agenda" })}>
                <span className="inline-flex items-center gap-1">
                  View agenda <ArrowRight className="size-4" />
                </span>
              </LinkButton>
            }
          />
          {shown.length === 0 ? (
            <EmptyState>No appointments today.</EmptyState>
          ) : (
            <ul className="divide-y divide-line px-5 pb-3">
              {shown.map((a) => {
                const patient = patients.find((p) => p.patient_id === a.patient_id);
                const plan = plans.find((p) => p.plan_id === a.plan_id);
                return (
                  <li key={a.appointment_id} className="flex items-center gap-4 py-3.5">
                    <span className="w-16 shrink-0 rounded-xl bg-mint py-2.5 text-center text-sm font-bold text-brand">
                      {formatTime(a.app_time)}
                    </span>
                    <Avatar text={initials(patient)} seed={a.patient_id} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{fullName(patient)}</p>
                      <p className="truncate text-sm text-ink-soft">
                        {plan?.diagnosis ?? a.notes}
                        {!todays.length && ` · ${relativeDay(a.app_date)}, ${formatShortDate(a.app_date)}`}
                      </p>
                    </div>
                    <span className="hidden sm:inline-flex">
                      <AppointmentStatus status={a.app_status} />
                    </span>
                    <ActionMenu
                      actions={[
                        ...(a.app_status === "scheduled"
                          ? [
                              { label: "Mark as completed", onSelect: () => void setStatus(a, "completed") },
                              { label: "Mark as no-show", onSelect: () => void setStatus(a, "no-show") },
                              { label: "Cancel", onSelect: () => void setStatus(a, "cancelled") },
                            ]
                          : []),
                        ...(!withSession.has(a.appointment_id) && a.app_status === "completed" ? [{ label: "Record session", onSelect: () => setSessionFor(a.appointment_id) }] : []),
                        { label: "Edit", onSelect: () => setEditing(a) },
                        { label: "Patient profile", onSelect: () => onNavigate({ view: "patients", param: String(a.patient_id) }) },
                      ]}
                    />
                  </li>
                );
              })}
            </ul>
          )}
          <div className="px-5 pb-5">
            <Button variant="secondary" icon={Plus} onClick={() => setCreating(true)}>
              New appointment
            </Button>
          </div>
        </Panel>

        <div className="space-y-6">
          <WeekCalendar onNavigate={onNavigate} />
          <Panel className="flex flex-wrap items-center gap-4 bg-gradient-to-r from-[#e3f3ef] to-[#d8efe9] p-5">
            <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-white/70 text-brand">
              <PersonStanding className="size-7" />
            </span>
            <div className="min-w-48 flex-1">
              <p className="text-lg font-bold">New treatment plan</p>
              <p className="text-sm text-[#4d5f62]">Create a plan and its appointments are scheduled automatically.</p>
            </div>
            <Button icon={Plus} onClick={() => setPlanOpen(true)}>
              Create
            </Button>
          </Panel>
          {scheduled && (
            <Panel className="p-5 text-sm">
              <p className="font-bold">Plan created</p>
              <p className="mt-1 text-ink-soft">
                {scheduled.message}
                {scheduled.failed > 0 && ` (${scheduled.failed} dates without a free slot)`}.
              </p>
            </Panel>
          )}
        </div>
      </div>

      <AppointmentForm open={creating} onClose={() => setCreating(false)} />
      <AppointmentForm open={editing !== null} record={editing} onClose={() => setEditing(null)} />
      <PlanForm open={planOpen} onClose={() => setPlanOpen(false)} onScheduled={setScheduled} />
      <SessionForm open={sessionFor !== null} defaults={{ appointment_id: sessionFor ?? undefined }} onClose={() => setSessionFor(null)} />
    </>
  );
}
