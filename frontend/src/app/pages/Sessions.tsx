import {
  Activity,
  ArrowDown,
  ArrowRight,
  BarChart3,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  Equal,
  FileText,
  Gauge,
  History,
  Layers,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Target,
  TrendingUp,
  UserCheck,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import type { TherapySession } from "../../services/api";
import { Avatar, Badge, Button, EmptyState, IconButton, Panel, PanelHeader, ProgressBar, ProgressRing, Select } from "../components/common";
import { SessionForm } from "../components/forms";
import { PageHeader, type Navigation } from "../components/shell";
import { AppointmentStatus } from "../components/status";
import { cn } from "../lib/cn";
import { useData } from "../data";
import { age, formatDate, formatTime, fullName, initials, sortAppointments, todayISO } from "../lib/format";

export function Sessions({ onNavigate }: { onNavigate: (nav: Navigation) => void }) {
  const { sessions, appointments, patients, plans, therapists } = useData();
  const [patientFilter, setPatientFilter] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [form, setForm] = useState<{ open: boolean; record?: TherapySession | null }>({ open: false });

  const appointmentOf = useMemo(() => new Map(appointments.map((a) => [a.appointment_id, a])), [appointments]);
  const ordered = useMemo(
    () =>
      sessions
        .filter((s) => !patientFilter || appointmentOf.get(s.appointment_id)?.patient_id === Number(patientFilter))
        .sort((a, b) => a.session_date.localeCompare(b.session_date) || a.session_id - b.session_id),
    [sessions, patientFilter, appointmentOf],
  );

  const index = Math.max(0, selectedId === null ? ordered.length - 1 : ordered.findIndex((s) => s.session_id === selectedId));
  const session = ordered[index];
  const appointment = session ? appointmentOf.get(session.appointment_id) : undefined;
  const patient = patients.find((p) => p.patient_id === appointment?.patient_id);
  const plan = plans.find((p) => p.plan_id === appointment?.plan_id);
  const therapist = therapists.find((t) => t.therapist_id === appointment?.therapist_id);

  // All sessions of the same patient, oldest first: used for the history and the ROM baseline.
  const patientSessions = useMemo(
    () =>
      sessions
        .filter((s) => appointmentOf.get(s.appointment_id)?.patient_id === patient?.patient_id)
        .sort((a, b) => a.session_date.localeCompare(b.session_date) || a.session_id - b.session_id),
    [sessions, appointmentOf, patient],
  );
  const planSessions = patientSessions.filter((s) => plan && appointmentOf.get(s.appointment_id)?.plan_id === plan.plan_id);
  const numberInPlan = session ? planSessions.findIndex((s) => s.session_id === session.session_id) + 1 : 0;
  const nextAppointment = appointments
    .filter((a) => a.patient_id === patient?.patient_id && a.app_status === "scheduled" && a.app_date >= todayISO())
    .sort(sortAppointments)[0];

  const go = (offset: number) => {
    const next = ordered[index + offset];
    if (next) setSelectedId(next.session_id);
  };

  return (
    <>
      <PageHeader
        plain
        title="Sessions"
        description="Record, follow up and track the evolution of physiotherapy sessions."
        actions={
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-soft" />
              <Select
                className="min-w-56 pl-10"
                value={patientFilter}
                onChange={(e) => {
                  setPatientFilter(e.target.value);
                  setSelectedId(null);
                }}
              >
                <option value="">All patients</option>
                {patients.map((p) => (
                  <option key={p.patient_id} value={p.patient_id}>
                    {fullName(p)}
                  </option>
                ))}
              </Select>
            </div>
            <Button icon={Plus} onClick={() => setForm({ open: true, record: null })}>
              Record session
            </Button>
          </>
        }
      />

      {!session || !appointment ? (
        <Panel>
          <EmptyState>No sessions recorded yet. Record one after a completed appointment.</EmptyState>
        </Panel>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 2xl:grid-cols-[minmax(0,1fr)_400px]">
          <div className="min-w-0 space-y-5">
            <Panel className="overflow-hidden">
              <div className="flex flex-wrap items-center gap-3 bg-gradient-to-r from-[#e3f3ef] to-[#eef8f6] px-5 py-3.5">
                <CalendarDays className="size-6 text-brand" />
                <h2 className="text-xl font-bold">{session.session_date === todayISO() ? "Today's session" : "Session"}</h2>
                <AppointmentStatus status={appointment.app_status} />
                <div className="ml-auto flex items-center gap-1 rounded-xl bg-white px-1 py-1">
                  <IconButton icon={ChevronLeft} label="Previous session" onClick={() => go(-1)} disabled={index === 0} />
                  <span className="min-w-44 text-center text-sm font-semibold">{formatDate(session.session_date, { weekday: "short", month: "long", day: "numeric", year: "numeric" })}</span>
                  <IconButton icon={ChevronRight} label="Next session" onClick={() => go(1)} disabled={index === ordered.length - 1} />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-8 gap-y-4 px-5 py-5">
                <button type="button" className="flex items-center gap-3 text-left" onClick={() => patient && onNavigate({ view: "patients", param: String(patient.patient_id) })}>
                  <Avatar text={initials(patient)} seed={patient?.patient_id ?? 0} person={patient} size="lg" />
                  <span>
                    <span className="block text-xl font-bold">{fullName(patient)}</span>
                    <span className="block text-sm text-ink-soft">
                      {patient && `${age(patient.birth_date)} years · ID: PC-${String(patient.patient_id).padStart(4, "0")}`}
                    </span>
                  </span>
                </button>
                <Detail icon={Layers} label="Therapy" value={plan?.diagnosis ?? appointment.notes} />
                {plan && <Detail icon={Target} label="Session" value={`${numberInPlan} of ${plan.total_sessions}`} />}
                <Detail icon={UserCheck} label="Therapist" value={fullName(therapist)} />
                {plan && (
                  <Badge tone={plan.plan_status === "Active" ? "green" : "gray"} icon={CalendarDays}>
                    {plan.plan_status === "Active" ? "Active plan" : `Plan ${plan.plan_status.toLowerCase()}`}
                  </Badge>
                )}
              </div>
              <div className="grid border-t border-line sm:grid-cols-3">
                <Fact icon={Clock} label="Duration" value={session.duration_min ? `${session.duration_min} min` : "—"} />
                <Fact icon={UserCheck} label="Attendance" value={appointment.app_status === "completed" ? "Present" : appointment.app_status === "no-show" ? "Absent" : "Pending"} />
                <Fact
                  icon={TrendingUp}
                  label="Pain change"
                  value={session.pain_before === null ? "—" : `${session.pain_level - session.pain_before > 0 ? "+" : ""}${session.pain_level - session.pain_before} pts`}
                />
              </div>
            </Panel>

            <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
              <Card icon={FileText} title="Session notes">
                <p className="rounded-xl bg-page px-4 py-3 text-[15px] leading-relaxed">{session.techniques}</p>
              </Card>

              <Card icon={Activity} title="Pain scale (0-10)">
                <div className="flex flex-wrap items-center gap-4">
                  <PainBox label="Before" value={session.pain_before} />
                  <ArrowRight className="size-6 text-ink-soft" />
                  <PainBox label="After" value={session.pain_level} highlight />
                  {session.pain_before !== null && session.pain_before !== session.pain_level && (
                    <Badge tone={session.pain_level < session.pain_before ? "green" : "red"} icon={ArrowDown} className="ml-auto">
                      {session.pain_level - session.pain_before} pts
                    </Badge>
                  )}
                </div>
              </Card>

              <Card icon={Gauge} title="Range of motion">
                {session.measurements.length === 0 ? (
                  <p className="text-sm text-ink-soft">No measurements in this session.</p>
                ) : (
                  <div className="space-y-4">
                    {session.measurements.map((m) => {
                      const baseline = patientSessions.flatMap((s) => s.measurements).find((x) => x.movement === m.movement)?.degrees ?? m.degrees;
                      const gain = m.degrees - baseline;
                      return (
                        <div key={m.measurement_id ?? m.movement}>
                          <div className="mb-2 flex items-baseline justify-between">
                            <span className="text-[15px]">{m.movement} (°)</span>
                            <span className="text-lg font-bold">{m.degrees}°</span>
                          </div>
                          <ProgressBar value={m.degrees / Math.max(150, m.degrees)} className="h-3" />
                          <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-ink-soft">
                            <span>Initial: {baseline}°</span>
                            <span>Current: {m.degrees}°</span>
                            {gain !== 0 && (
                              <Badge tone={gain > 0 ? "green" : "red"} className="ml-auto">
                                {gain > 0 ? "+" : ""}
                                {gain}° ({gain > 0 ? "+" : ""}
                                {Math.round((gain / baseline) * 100)}%)
                              </Badge>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              <Card icon={BarChart3} title="Treatment progress">
                {plan ? (
                  <div className="flex items-center gap-5">
                    <ProgressRing value={plan.total_sessions ? plan.completed_sessions / plan.total_sessions : 0} size={96} stroke={10} />
                    <div>
                      <p className="text-lg font-bold">
                        {plan.completed_sessions} of {plan.total_sessions} sessions
                      </p>
                      <p className="text-sm text-ink-soft">
                        {plan.diagnosis}
                        {plan.phase && ` · Phase: ${plan.phase}`}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-ink-soft">This appointment is not part of a treatment plan.</p>
                )}
              </Card>

              <Card
                icon={Dumbbell}
                title="Exercises performed"
                badge={session.exercises.length > 0 && `${session.exercises.filter((e) => e.done).length} of ${session.exercises.length}`}
              >
                {session.exercises.length === 0 ? (
                  <p className="text-sm text-ink-soft">No exercises recorded.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {session.exercises.map((exercise) => (
                      <li key={exercise.exercise_id ?? exercise.name} className="flex items-center gap-3 py-2">
                        <span className={cn("inline-flex size-6 items-center justify-center rounded-full", exercise.done ? "bg-[#2fa36b] text-white" : "border-2 border-line")}>
                          {exercise.done && <Check className="size-4" strokeWidth={3} />}
                        </span>
                        <span className={cn("flex-1", !exercise.done && "text-ink-soft")}>{exercise.name}</span>
                        <span className="rounded-full bg-page px-2.5 py-0.5 text-sm font-semibold">
                          {exercise.sets} × {exercise.reps}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card icon={MessageSquare} title="Therapist observations">
                <p className="rounded-xl bg-page px-4 py-3 text-[15px] leading-relaxed">{session.progress_notes}</p>
                <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                  <span className="text-sm">
                    <span className="flex items-center gap-2 text-ink-soft">
                      <CalendarDays className="size-4" /> Next session
                    </span>
                    <span className="font-semibold">
                      {nextAppointment ? `${formatDate(nextAppointment.app_date)} · ${formatTime(nextAppointment.app_time)}` : "Not scheduled"}
                    </span>
                  </span>
                  <Button variant="ghost" icon={Pencil} className="bg-mint" onClick={() => setForm({ open: true, record: session })}>
                    Edit session
                  </Button>
                </div>
              </Card>
            </div>
          </div>

          <Panel className="self-start">
            <PanelHeader icon={History} title="Previous sessions" />
            <ol className="px-5 pb-5">
              {[...patientSessions].reverse().map((s, i, list) => {
                const previous = list[i + 1];
                const trend = !previous ? "evaluation" : s.pain_level < previous.pain_level ? "progress" : s.pain_level > previous.pain_level ? "worse" : "stable";
                const sessionPlan = plans.find((p) => p.plan_id === appointmentOf.get(s.appointment_id)?.plan_id);
                const number = patientSessions.filter((x) => appointmentOf.get(x.appointment_id)?.plan_id === sessionPlan?.plan_id && x.session_date <= s.session_date).length;
                const current = s.session_id === session.session_id;
                return (
                  <li key={s.session_id} className="relative flex gap-4 pb-3 last:pb-0">
                    {i < list.length - 1 && <span className="absolute top-5 left-[9px] h-full w-px bg-line" />}
                    <span className={cn("relative mt-4 size-[19px] shrink-0 rounded-full border-2 border-brand", current ? "bg-brand" : "bg-white")} />
                    <button
                      type="button"
                      onClick={() => {
                        setPatientFilter(String(patient?.patient_id ?? ""));
                        setSelectedId(s.session_id);
                      }}
                      className={cn("flex flex-1 flex-wrap items-center gap-2 rounded-xl border px-3.5 py-2.5 text-left", current ? "border-brand bg-[#f0faf7]" : "border-line hover:bg-mint/50")}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold">{formatDate(s.session_date, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</span>
                        <span className="block text-sm text-ink-soft">{sessionPlan ? `Session ${number} of ${sessionPlan.total_sessions}` : "Independent session"}</span>
                      </span>
                      <TrendBadge trend={trend} />
                      <span className="rounded-lg bg-mint px-2 py-1 text-sm font-bold text-brand">
                        {s.pain_before ?? "—"} → {s.pain_level}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </Panel>
        </div>
      )}

      <SessionForm open={form.open} record={form.record} onClose={() => setForm({ open: false })} />
    </>
  );
}

function Detail({ icon: Icon, label, value }: { icon: typeof Layers; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2.5 border-l border-line pl-5">
      <Icon className="size-5 text-ink-soft" />
      <span>
        <span className="block text-xs text-ink-soft">{label}</span>
        <span className="block font-semibold">{value}</span>
      </span>
    </div>
  );
}

function Fact({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 border-line px-5 py-4 sm:border-l sm:first:border-l-0">
      <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#e5f0fc] text-[#2f6fb5]">
        <Icon className="size-5" />
      </span>
      <span>
        <span className="block text-sm text-ink-soft">{label}</span>
        <span className="block text-lg font-bold">{value}</span>
      </span>
    </div>
  );
}

function Card({ icon, title, badge, children }: { icon: typeof Clock; title: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <Panel>
      <PanelHeader icon={icon} title={title} action={badge && <Badge tone="green">{badge}</Badge>} />
      <div className="px-5 pb-5">{children}</div>
    </Panel>
  );
}

function PainBox({ label, value, highlight }: { label: string; value: number | null; highlight?: boolean }) {
  return (
    <div className={cn("rounded-xl px-6 py-3 text-center", highlight ? "bg-mint" : "bg-page")}>
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="text-3xl font-bold">
        {value ?? "—"}
        <span className="text-lg text-ink-soft">/10</span>
      </p>
    </div>
  );
}

function TrendBadge({ trend }: { trend: "evaluation" | "progress" | "worse" | "stable" }) {
  if (trend === "progress")
    return (
      <Badge tone="green" icon={TrendingUp}>
        Progress
      </Badge>
    );
  if (trend === "worse") return <Badge tone="red">More pain</Badge>;
  if (trend === "stable")
    return (
      <Badge tone="gray" icon={Equal}>
        Stable
      </Badge>
    );
  return (
    <Badge tone="gray" icon={Search}>
      First session
    </Badge>
  );
}
