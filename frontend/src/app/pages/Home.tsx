import { ArrowRight, BarChart3, CalendarDays, ChevronLeft, ChevronRight, Layers, PersonStanding, Plus, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { api, type Appointment, type ScheduleSummary } from "../../services/api";
import { ActionMenu, Avatar, Button, EmptyState, IconButton, LinkButton, Panel, PanelHeader, StatCard } from "../components/common";
import { AppointmentForm, PlanForm, SessionForm } from "../components/forms";
import type { Navigation } from "../components/shell";
import { AppointmentStatus } from "../components/status";
import { cn } from "../lib/cn";
import { useData } from "../data";
import { WEEKDAYS, addDays, change, formatShortDate, formatTime, fullName, initials, relativeDay, sortAppointments, startOfWeek, toISODate, todayISO } from "../lib/format";

function WelcomeIllustration() {
  return (
    <svg viewBox="0 0 640 240" className="absolute right-0 bottom-0 hidden h-full md:block" style={{ aspectRatio: "640 / 240" }} aria-hidden>
      <defs>
        <linearGradient id="wl-fade" x1="0" x2="1">
          <stop offset="0" stopColor="#e6f3f0" stopOpacity="1" />
          <stop offset="0.35" stopColor="#e6f3f0" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="wl-window" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id="wl-bench" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfe3db" />
          <stop offset="1" stopColor="#9fd3c7" />
        </linearGradient>
        <radialGradient id="wl-ball" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#6fd0c1" />
          <stop offset="0.45" stopColor="#2aa597" />
          <stop offset="1" stopColor="#14756b" />
        </radialGradient>
        <linearGradient id="wl-pot" x1="0" x2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#dfe9e7" />
        </linearGradient>
        <linearGradient id="wl-leaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5bbf86" />
          <stop offset="1" stopColor="#2c8a5a" />
        </linearGradient>
        <linearGradient id="wl-towel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e3ecea" />
        </linearGradient>
      </defs>

      {/* wall and window light */}
      <rect width="640" height="240" fill="#e6f3f0" />
      <rect x="300" y="18" width="200" height="104" rx="8" fill="url(#wl-window)" opacity="0.7" />
      <path d="M400 18 V122 M300 70 H500" stroke="#e6f3f0" strokeWidth="6" />
      <path d="M380 240 L470 0 H560 L470 240 Z" fill="#ffffff" opacity="0.25" />

      {/* treatment bench */}
      <path d="M120 240 C170 175 260 150 420 148 L640 148 L640 240 Z" fill="url(#wl-bench)" />
      <path d="M150 240 C195 188 275 166 420 164 L640 164" fill="none" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="4" />

      {/* plant */}
      <ellipse cx="300" cy="196" rx="44" ry="7" fill="#0f5c55" opacity="0.12" />
      <g>
        <path d="M296 120 C268 92 236 88 214 100 C238 104 262 114 290 132 Z" fill="url(#wl-leaf)" />
        <path d="M300 118 C300 80 322 52 352 46 C340 70 326 96 308 124 Z" fill="url(#wl-leaf)" />
        <path d="M298 124 C282 92 284 58 298 38 C306 62 308 92 304 126 Z" fill="#3a9d68" />
        <path d="M302 126 C326 104 360 98 382 108 C356 112 332 122 308 136 Z" fill="#46ab73" />
        <path d="M296 128 C270 120 246 128 234 142 C256 138 276 136 296 138 Z" fill="#2f8f5d" />
        <path d="M298 40 C300 70 302 100 302 126 M350 48 C332 78 316 104 304 124 M216 100 C246 108 272 118 292 130" stroke="#1f6e46" strokeOpacity="0.35" strokeWidth="1.5" fill="none" />
      </g>
      <path d="M270 132 H330 L324 194 C324 198 320 200 316 200 H284 C280 200 276 198 276 194 Z" fill="url(#wl-pot)" />
      <rect x="266" y="126" width="68" height="12" rx="6" fill="#ffffff" />

      {/* rolled towels */}
      <ellipse cx="420" cy="200" rx="70" ry="8" fill="#0f5c55" opacity="0.12" />
      <rect x="352" y="168" width="120" height="32" rx="16" fill="url(#wl-towel)" />
      <rect x="366" y="140" width="96" height="30" rx="15" fill="url(#wl-towel)" />
      <circle cx="456" cy="184" r="16" fill="#f4f8f7" stroke="#d6e3e0" strokeWidth="2" />
      <path d="M456 184 m-9 0 a9 9 0 1 0 9 -9 a6 6 0 1 0 -6 6" fill="none" stroke="#c9d9d5" strokeWidth="2" />
      <circle cx="447" cy="155" r="15" fill="#f4f8f7" stroke="#d6e3e0" strokeWidth="2" />
      <path d="M447 155 m-8 0 a8 8 0 1 0 8 -8 a5 5 0 1 0 -5 5" fill="none" stroke="#c9d9d5" strokeWidth="2" />

      {/* exercise ball */}
      <ellipse cx="560" cy="206" rx="86" ry="10" fill="#0f5c55" opacity="0.18" />
      <circle cx="562" cy="122" r="88" fill="url(#wl-ball)" />
      <path d="M478 96 C520 120 600 122 650 92" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="4" fill="none" />
      <path d="M476 146 C526 176 604 176 652 144" stroke="#0e6158" strokeOpacity="0.35" strokeWidth="4" fill="none" />
      <ellipse cx="528" cy="72" rx="26" ry="14" fill="#ffffff" opacity="0.28" transform="rotate(-25 528 72)" />

      <rect width="640" height="240" fill="url(#wl-fade)" />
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

/** Figures for the summary cards, computed from the loaded data. */
function useHomeStats() {
  const { appointments, patients, plans, sessions } = useData();
  return useMemo(() => {
    const now = new Date();
    const today = toISODate(now);
    const lastWeek = toISODate(addDays(now, -7));
    const monthStart = toISODate(new Date(now.getFullYear(), now.getMonth(), 1));
    const prevMonthStart = toISODate(new Date(now.getFullYear(), now.getMonth() - 1, 1));
    // Same day of the previous month, capped at that month's last day.
    const prevMonthEnd = toISODate(new Date(now.getFullYear(), now.getMonth() - 1, Math.min(now.getDate(), new Date(now.getFullYear(), now.getMonth(), 0).getDate())));

    const booked = (day: string) => appointments.filter((a) => a.app_date === day && a.app_status !== "cancelled").length;
    const sessionsBetween = (from: string, to: string) => sessions.filter((s) => s.session_date >= from && s.session_date <= to).length;
    const active = plans.filter((p) => p.plan_status === "Active");
    const todayCount = booked(today);
    const sessionCount = sessionsBetween(monthStart, today);

    return {
      activePatients: new Set(active.map((p) => p.patient_id)).size,
      newPatients: patients.filter((p) => p.registered_on && p.registered_on >= monthStart).length,
      today: todayCount,
      todayChange: change(todayCount, booked(lastWeek)),
      activePlans: active.length,
      pausedPlans: plans.filter((p) => p.plan_status === "Paused").length,
      sessions: sessionCount,
      sessionsChange: change(sessionCount, sessionsBetween(prevMonthStart, prevMonthEnd)),
    };
  }, [appointments, patients, plans, sessions]);
}

export function Home({ onNavigate }: { onNavigate: (nav: Navigation) => void }) {
  const { appointments, patients, plans, sessions, settings, reload } = useData();
  const stats = useHomeStats();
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
      <div className="relative mb-6 overflow-hidden rounded-3xl bg-[#e6f3f0] px-8 py-10 sm:py-12">
        <WelcomeIllustration />
        <div className="relative max-w-md">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Welcome back, {settings?.user_name.split(" ")[0] || "Team"}!</h1>
          <p className="mt-3 text-[17px] text-[#4d5f62]">Manage your patients, appointments and treatments at {settings?.clinic_name ?? "PhysioCare"} from one place.</p>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} tone="bg-[#e3f3ef] text-brand" label="Active patients" value={String(stats.activePatients)} note={`${stats.newPatients} new this month`} />
        <StatCard icon={CalendarDays} tone="bg-[#eceefb] text-[#6b5fc7]" label="Booked today" value={String(stats.today)} delta={stats.todayChange} deltaLabel="vs. same day last week" note="None booked last week" />
        <StatCard icon={Layers} tone="bg-[#fdf1dc] text-[#b7791f]" label="Active plans" value={String(stats.activePlans)} note={`${stats.pausedPlans} paused`} />
        <StatCard icon={BarChart3} tone="bg-[#e3effb] text-[#2f6fb5]" label="Sessions this month" value={String(stats.sessions)} delta={stats.sessionsChange} deltaLabel="vs. last month to date" note="No sessions last month" />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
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
                    <Avatar text={initials(patient)} seed={a.patient_id} person={patient} />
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
          <Panel className="flex flex-wrap items-center gap-4 bg-gradient-to-r from-[#e3f3ef] to-[#d8efe9] p-5 sm:flex-nowrap">
            <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-white/70 text-brand">
              <PersonStanding className="size-7" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-lg font-bold">New treatment plan</p>
              <p className="text-sm text-[#4d5f62]">Create a plan and its appointments are scheduled automatically.</p>
            </div>
            <Button icon={Plus} className="shrink-0" onClick={() => setPlanOpen(true)}>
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
