import {
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronRight,
  ClipboardList,
  Clock,
  CreditCard,
  Dumbbell,
  Flag,
  Footprints,
  Gauge,
  Layers,
  ListChecks,
  PersonStanding,
  ShieldCheck,
  StretchHorizontal,
  Target,
  TrendingDown,
  User,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, type Patient, type PlanTask, type TreatmentPlan } from "../../services/api";
import { BodyMap, type BodyMapArea } from "../components/BodyMap";
import { Avatar, Badge, EmptyState, LinkButton, Panel, PanelHeader, ProgressBar } from "../components/common";
import { PaymentStatus } from "../components/status";
import { cn } from "../lib/cn";
import { useData } from "../data";
import { currentPlan, daysBetween, formatDate, formatShortDate, formatTime, fullName, money, percent, planProgress, todayISO } from "../lib/format";

export type ProfileTab = "overview" | "appointments" | "plans" | "sessions" | "billing";

function exerciseIcon(name: string): LucideIcon {
  const n = name.toLowerCase();
  if (/walk|gait|balance|calf|step|ankle/.test(n)) return Footprints;
  if (/stretch|mobility|rotation|range/.test(n)) return StretchHorizontal;
  if (/squat|stand|sit|lunge/.test(n)) return PersonStanding;
  return Dumbbell;
}

/** Week of the plan we are in (1-based), capped to the plan's length. */
function planWeeks(plan: TreatmentPlan) {
  const total = Math.max(1, Math.ceil((daysBetween(plan.start_date, plan.end_date) + 1) / 7));
  const elapsed = Math.floor(daysBetween(plan.start_date, todayISO()) / 7) + 1;
  return { total, current: plan.plan_status === "Completed" ? total : Math.min(total, Math.max(1, elapsed)) };
}

/** Index of the current milestone: the one named like the plan's phase, otherwise the one covering this week. */
function currentMilestone(plan: TreatmentPlan, week: number) {
  if (plan.plan_status === "Completed") return plan.milestones.length;
  const byPhase = plan.milestones.findIndex((m) => plan.phase && m.title.toLowerCase() === plan.phase.toLowerCase());
  if (byPhase >= 0) return byPhase;
  const byWeek = plan.milestones.findIndex((m) => week >= m.start_week && week <= m.end_week);
  return byWeek >= 0 ? byWeek : plan.milestones.filter((m) => m.end_week < week).length;
}

function SmallStat({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <Panel className="flex items-center gap-4 p-4">
      <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-mint text-brand">
        <Icon className="size-6" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink-soft">{label}</p>
        <div className="text-xl font-extrabold">{children}</div>
      </div>
    </Panel>
  );
}

export function PatientOverview({ patient, onTab }: { patient: Patient; onTab: (tab: ProfileTab) => void }) {
  const { plans, appointments, sessions, billings, therapists, rooms, settings, reload } = useData();
  const [savingTask, setSavingTask] = useState<number | null>(null);
  const currency = settings?.currency ?? "USD";
  const today = todayISO();

  const ownPlans = plans.filter((p) => p.patient_id === patient.patient_id);
  const plan = currentPlan(ownPlans);
  const ownAppointments = appointments.filter((a) => a.patient_id === patient.patient_id);
  const appointmentById = new Map(ownAppointments.map((a) => [a.appointment_id, a]));
  const ownSessions = sessions.filter((s) => appointmentById.has(s.appointment_id)).sort((a, b) => a.session_date.localeCompare(b.session_date));
  const planSessions = plan ? ownSessions.filter((s) => appointmentById.get(s.appointment_id)?.plan_id === plan.plan_id) : [];
  const trackedSessions = planSessions.length ? planSessions : ownSessions;
  const lastSession = trackedSessions.at(-1);
  const lastTherapist = lastSession && therapists.find((t) => t.therapist_id === appointmentById.get(lastSession.appointment_id)?.therapist_id);
  const planTherapist = plan && therapists.find((t) => t.therapist_id === plan.therapist_id);

  const upcoming = ownAppointments
    .filter((a) => a.app_status === "scheduled" && a.app_date >= today)
    .sort((a, b) => a.app_date.localeCompare(b.app_date) || a.app_time.localeCompare(b.app_time))
    .slice(0, 3);
  const ownBillings = billings.filter((b) => appointmentById.has(b.appointment_id)).sort((a, b) => b.payment_date.localeCompare(a.payment_date));
  const paid = ownBillings.filter((b) => b.payment_status === "Paid").reduce((sum, b) => sum + Number(b.amount), 0);
  const outstanding = ownBillings.filter((b) => b.payment_status !== "Paid").reduce((sum, b) => sum + Number(b.amount), 0);
  const insured = ownBillings.filter((b) => b.method === "Insurance").length;

  // Pain: from the "before" value of the first session to the "after" value of the last one.
  const firstPain = trackedSessions[0]?.pain_before ?? trackedSessions[0]?.pain_level;
  const lastPain = lastSession?.pain_level;
  const painChange = firstPain !== undefined && lastPain !== undefined && firstPain > 0 ? (lastPain - firstPain) / firstPain : null;
  const painData = trackedSessions.map((s) => ({ date: formatDate(s.session_date, { month: "short", day: "numeric" }), pain: s.pain_level }));

  // Range of motion: first and latest value of each movement.
  const movements = new Map<string, { first: number; last: number }>();
  for (const s of trackedSessions) {
    for (const m of s.measurements) {
      const known = movements.get(m.movement);
      movements.set(m.movement, { first: known?.first ?? m.degrees, last: m.degrees });
    }
  }

  const bodyAreas: BodyMapArea[] = [];
  for (const p of [...ownPlans].sort((a, b) => b.start_date.localeCompare(a.start_date))) {
    if (!p.body_area || bodyAreas.some((a) => a.area === p.body_area) || p.plan_status === "Cancelled") continue;
    const treating = p.plan_status === "Active" || p.plan_status === "Paused";
    bodyAreas.push({
      area: p.body_area,
      status: treating ? "treating" : "recovered",
      detail: treating ? `${p.plan_status === "Paused" ? "Paused" : "In recovery"} (${percent(planProgress(p))})` : "Recovered",
    });
  }

  const toggleTask = async (task: PlanTask) => {
    if (!task.task_id) return;
    setSavingTask(task.task_id);
    try {
      await api.put(`/plan_task/${task.task_id}`, { done: !task.done });
      await reload("plans");
    } finally {
      setSavingTask(null);
    }
  };

  if (!plan) {
    return (
      <Panel>
        <EmptyState>This patient has no treatment plan yet. Assign one to follow their recovery here.</EmptyState>
      </Panel>
    );
  }

  const weeks = planWeeks(plan);
  const milestoneIndex = currentMilestone(plan, weeks.current);
  const doneTasks = plan.tasks.filter((t) => t.done).length;

  return (
    <div className="@container">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 @5xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* ── Main column ── */}
        <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-5">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 @2xl:grid-cols-3">
            <SmallStat icon={CalendarCheck} label="Plan week">
              {weeks.current} of {weeks.total}
            </SmallStat>
            <SmallStat icon={TrendingDown} label="Pain since the start">
              {firstPain === undefined || lastPain === undefined ? (
                "—"
              ) : (
                <span className="flex items-baseline gap-2">
                  {firstPain} → {lastPain}
                  {painChange !== null && painChange !== 0 && (
                    <Badge tone={painChange < 0 ? "green" : "red"}>
                      {painChange > 0 ? "+" : "−"}
                      {percent(Math.abs(painChange))}
                    </Badge>
                  )}
                </span>
              )}
            </SmallStat>
            <SmallStat icon={Target} label="Treatment goal">
              <span className="line-clamp-2 text-[15px] leading-snug" title={plan.goal ?? undefined}>
                {plan.goal ?? "—"}
              </span>
            </SmallStat>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
            <Panel>
              <PanelHeader icon={User} title="Body map" />
              <div className="px-4 pb-5">
                {bodyAreas.length ? <BodyMap areas={bodyAreas} /> : <EmptyState>No body area recorded in the plans.</EmptyState>}
              </div>
            </Panel>

            <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-5">
              <Panel>
                <PanelHeader icon={Flag} title="Treatment milestones" />
                {plan.milestones.length === 0 ? (
                  <EmptyState>No milestones in this plan.</EmptyState>
                ) : (
                  <ol className="flex flex-col gap-3 px-5 pt-1 pb-5 @xl:flex-row @xl:gap-0 @xl:px-4 @xl:pt-2">
                    {plan.milestones.map((m, i) => {
                      const state = i < milestoneIndex ? "done" : i === milestoneIndex ? "current" : "next";
                      return (
                        <li key={m.milestone_id ?? i} className="relative flex min-w-0 flex-1 items-center gap-3 @xl:flex-col @xl:gap-0 @xl:px-1 @xl:text-center">
                          {i > 0 && <span className={cn("absolute top-5 right-1/2 hidden h-1 w-full -translate-y-1/2 @xl:block", i <= milestoneIndex ? "bg-brand" : "bg-line")} />}
                          <span
                            className={cn(
                              "relative z-10 inline-flex size-10 shrink-0 items-center justify-center rounded-full border-2",
                              state === "done" && "border-brand bg-brand text-white",
                              state === "current" && "border-[#c8692a] bg-[#fbe9dc] text-[#c8692a] ring-4 ring-[#c8692a]/15",
                              state === "next" && "border-line bg-white text-ink-soft",
                            )}
                          >
                            {state === "done" ? <Check className="size-5" strokeWidth={3} /> : state === "current" ? <Zap className="size-5" /> : <Flag className="size-4" />}
                          </span>
                          <span className="min-w-0 @xl:mt-2">
                            <span className="block text-[13px] leading-tight font-bold">{m.title}</span>
                            <span className="text-xs text-ink-soft">{m.start_week === m.end_week ? `Week ${m.start_week}` : `Weeks ${m.start_week}–${m.end_week}`}</span>
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </Panel>

              <div className="grid grid-cols-[minmax(0,1fr)] gap-5 @2xl:grid-cols-2">
                <Panel>
                  <PanelHeader icon={Gauge} title="Range of motion" />
                  <div className="space-y-4 px-5 pb-5">
                    {movements.size === 0 ? (
                      <p className="text-sm text-ink-soft">No measurements yet.</p>
                    ) : (
                      [...movements].map(([movement, { first, last }]) => {
                        const gain = last - first;
                        return (
                          <div key={movement}>
                            <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                              <span className="truncate">{movement}</span>
                              <span className="font-bold">{last}°</span>
                            </div>
                            <ProgressBar value={last / Math.max(150, last)} className="h-2.5" />
                            <p className="mt-1 text-xs text-ink-soft">
                              Initial {first}°{gain !== 0 && <span className={gain > 0 ? "text-[#1f8a57]" : "text-[#c24141]"}> · {gain > 0 ? "+" : ""}{gain}°</span>}
                            </p>
                          </div>
                        );
                      })
                    )}
                  </div>
                </Panel>
                <Panel>
                  <PanelHeader icon={Zap} title="Pain trend" />
                  {painData.length < 2 ? (
                    <p className="px-5 pb-5 text-sm text-ink-soft">At least two sessions are needed to show a trend.</p>
                  ) : (
                    <div className="h-44 px-2 pb-3">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={painData} margin={{ top: 10, right: 14, left: -26, bottom: 0 }}>
                          <defs>
                            <linearGradient id="painFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#c8692a" stopOpacity={0.28} />
                              <stop offset="100%" stopColor="#c8692a" stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid stroke="#e8efef" vertical={false} />
                          <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#6b7b7e" }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                          <YAxis domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} tick={{ fontSize: 11, fill: "#6b7b7e" }} tickLine={false} axisLine={false} />
                          <Tooltip formatter={(value) => [`${value} / 10`, "Pain"]} />
                          <Area type="monotone" dataKey="pain" stroke="#c8692a" strokeWidth={2.5} fill="url(#painFill)" dot={{ r: 3.5, fill: "#c8692a" }} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </Panel>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 @3xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <Panel>
              <PanelHeader icon={CalendarDays} title="Upcoming sessions" action={<LinkButton onClick={() => onTab("appointments")}>All appointments</LinkButton>} />
              {upcoming.length === 0 ? (
                <EmptyState>No upcoming appointments.</EmptyState>
              ) : (
                <ul className="divide-y divide-line px-5 pb-3">
                  {upcoming.map((a) => {
                    const date = formatShortDate(a.app_date).split(", ");
                    const room = rooms.find((r) => r.room_id === a.room_id);
                    return (
                      <li key={a.appointment_id} className="flex items-center gap-3 py-3">
                        <span className="w-14 shrink-0 rounded-xl bg-mint py-1.5 text-center text-xs leading-tight font-bold text-brand">
                          {date[0]}
                          <span className="block text-sm">{date[1]}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{plans.find((p) => p.plan_id === a.plan_id)?.diagnosis ?? a.notes}</span>
                          <span className="flex items-center gap-1 text-sm text-ink-soft">
                            <Clock className="size-3.5" /> {formatTime(a.app_time)}
                          </span>
                        </span>
                        {room && <Badge tone="amber">{room.name}</Badge>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
            <Panel>
              <PanelHeader icon={ShieldCheck} title="Payments" action={<LinkButton onClick={() => onTab("billing")}>Details</LinkButton>} />
              <div className="grid grid-cols-2 gap-3 px-5 pb-5 text-sm">
                <div className="rounded-xl bg-page p-3">
                  <p className="text-ink-soft">Paid</p>
                  <p className="text-lg font-extrabold text-[#1f8a57]">{money(paid, currency, 2)}</p>
                </div>
                <div className="rounded-xl bg-page p-3">
                  <p className="text-ink-soft">Outstanding</p>
                  <p className={cn("text-lg font-extrabold", outstanding > 0 ? "text-[#b7791f]" : "text-ink")}>{money(outstanding, currency, 2)}</p>
                </div>
                <div className="col-span-2 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-ink-soft">
                    <CreditCard className="size-4" />
                    {ownBillings[0] ? `Last invoice ${ownBillings[0].invoice_number}` : "No invoices yet"}
                  </span>
                  {ownBillings[0] && <PaymentStatus status={ownBillings[0].payment_status} />}
                </div>
                {insured > 0 && (
                  <p className="col-span-2 text-ink-soft">
                    {insured} {insured === 1 ? "invoice" : "invoices"} paid through insurance
                  </p>
                )}
              </div>
            </Panel>
          </div>
        </div>

        {/* ── Side column ── */}
        <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-5 @3xl:grid-cols-2 @5xl:grid-cols-[minmax(0,1fr)]">
          <Panel className="p-5">
            <div className="flex items-start gap-3">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-mint text-brand">
                <Layers className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink-soft">{plan.plan_status === "Active" ? "Active care plan" : `${plan.plan_status} care plan`}</p>
                <p className="text-lg leading-snug font-bold">{plan.diagnosis}</p>
                <p className="text-sm text-ink-soft">
                  {planTherapist ? fullName(planTherapist) : "—"}
                  {plan.phase && ` · Phase: ${plan.phase}`}
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <ProgressBar value={planProgress(plan)} className="h-2.5 flex-1" />
              <span className="text-sm font-bold">{percent(planProgress(plan))}</span>
            </div>
            <p className="mt-1.5 text-xs text-ink-soft">
              {plan.completed_sessions} of {plan.total_sessions} sessions · {formatDate(plan.start_date)} – {formatDate(plan.end_date)}
            </p>
          </Panel>

          <Panel>
            <PanelHeader
              icon={ClipboardList}
              title="Physiotherapist notes"
              action={
                <LinkButton onClick={() => onTab("sessions")}>
                  <span className="inline-flex items-center">
                    History <ChevronRight className="size-4" />
                  </span>
                </LinkButton>
              }
            />
            {!lastSession ? (
              <EmptyState>No sessions recorded yet.</EmptyState>
            ) : (
              <div className="px-5 pb-5">
                <div className="mb-3 flex items-center gap-3">
                  <Avatar text={lastTherapist ? fullName(lastTherapist).slice(0, 2) : "?"} person={lastTherapist} />
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="truncate font-bold">{lastTherapist ? fullName(lastTherapist) : "—"}</p>
                    <p className="text-sm text-ink-soft">{lastTherapist?.specialization}</p>
                  </div>
                  <span className="text-sm text-ink-soft">{formatDate(lastSession.session_date, { month: "short", day: "numeric" })}</span>
                </div>
                <p className="rounded-xl border-l-4 border-brand bg-page px-4 py-3 text-sm">{lastSession.progress_notes}</p>
                <p className="mt-2 text-xs text-ink-soft">Techniques: {lastSession.techniques}</p>
              </div>
            )}
          </Panel>

          <Panel>
            <PanelHeader icon={Dumbbell} title="Prescribed exercises" />
            {!lastSession || lastSession.exercises.length === 0 ? (
              <EmptyState>No exercises in the last session.</EmptyState>
            ) : (
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 px-5 pb-5">
                {lastSession.exercises.map((exercise, i) => {
                  const Icon = exerciseIcon(exercise.name);
                  return (
                    <li key={exercise.exercise_id ?? i} className="flex items-center gap-3 rounded-xl bg-page p-2.5">
                      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-white text-brand">
                        <Icon className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block truncate font-semibold">{exercise.name}</span>
                        <span className="text-sm text-ink-soft">
                          {exercise.sets} sets × {exercise.reps}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel>
            <PanelHeader icon={ListChecks} title="Home tasks" action={plan.tasks.length > 0 && <Badge tone="green">{`${doneTasks} of ${plan.tasks.length} done`}</Badge>} />
            {plan.tasks.length === 0 ? (
              <EmptyState>No home tasks in this plan.</EmptyState>
            ) : (
              <ul className="space-y-1 px-3 pb-4">
                {plan.tasks.map((task, i) => (
                  <li key={task.task_id ?? i}>
                    <button
                      type="button"
                      disabled={savingTask === task.task_id}
                      onClick={() => void toggleTask(task)}
                      className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm hover:bg-page disabled:opacity-60"
                    >
                      <span
                        className={cn(
                          "inline-flex size-5 shrink-0 items-center justify-center rounded-full border-2",
                          task.done ? "border-[#1f8a57] bg-[#1f8a57] text-white" : "border-line bg-white",
                        )}
                      >
                        {task.done && <Check className="size-3.5" strokeWidth={3} />}
                      </span>
                      <span className={cn(task.done && "text-ink-soft")}>{task.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
