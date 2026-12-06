import { CalendarDays, ChevronDown, ChevronRight, Dumbbell, Layers, PersonStanding, Plus, User, Users, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { PLAN_STATUSES, api, type ExerciseTemplate, type ScheduleSummary, type TreatmentPlan } from "../../services/api";
import { ActionMenu, Avatar, Badge, Button, ConfirmDialog, EmptyState, IconButton, Panel, PanelHeader, ProgressRing, Select } from "../components/common";
import { PlanForm, TemplateForm } from "../components/forms";
import { PageHeader, type Navigation } from "../components/shell";
import { PlanStatus } from "../components/status";
import { cn } from "../lib/cn";
import { useData } from "../data";
import { formatShortDate, formatTime, fullName, initials, planProgress, shortName } from "../lib/format";

export function Treatments({ onNavigate }: { onNavigate: (nav: Navigation) => void }) {
  const { plans, patients, therapists, templates, reload } = useData();
  const [patientFilter, setPatientFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("open");
  const [therapistFilter, setTherapistFilter] = useState("");
  const [planForm, setPlanForm] = useState<{ open: boolean; record?: TreatmentPlan | null }>({ open: false });
  const [deleting, setDeleting] = useState<TreatmentPlan | null>(null);
  const [summary, setSummary] = useState<ScheduleSummary | null>(null);
  const [templateForm, setTemplateForm] = useState<{ open: boolean; record?: ExerciseTemplate | null }>({ open: false });
  const [deletingTemplate, setDeletingTemplate] = useState<ExerciseTemplate | null>(null);
  const [expanded, setExpanded] = useState<number | null>(null);

  const shown = plans
    .filter((p) => !patientFilter || p.patient_id === Number(patientFilter))
    .filter((p) => !therapistFilter || p.therapist_id === Number(therapistFilter))
    .filter((p) => (statusFilter === "open" ? p.plan_status === "Active" || p.plan_status === "Paused" : !statusFilter || p.plan_status === statusFilter))
    .sort((a, b) => (a.next_appointment?.date ?? "9999").localeCompare(b.next_appointment?.date ?? "9999") || b.start_date.localeCompare(a.start_date));

  const setStatus = async (plan: TreatmentPlan, status: string) => {
    await api.put(`/treatment_plans/${plan.plan_id}`, { plan_status: status });
    await reload("plans");
  };

  return (
    <>
      <PageHeader
        title="Treatments"
        description="Plan, manage and follow up your patients' treatments."
        actions={
          <Button icon={Plus} className="px-5 py-3 text-base" onClick={() => setPlanForm({ open: true, record: null })}>
            New treatment plan
          </Button>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-3 xl:max-w-4xl">
        <FilterSelect icon={Users} value={patientFilter} onChange={setPatientFilter}>
          <option value="">All patients</option>
          {patients.map((p) => (
            <option key={p.patient_id} value={p.patient_id}>
              {fullName(p)}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect icon={Layers} value={statusFilter} onChange={setStatusFilter}>
          <option value="open">In progress and paused</option>
          <option value="">All statuses</option>
          {PLAN_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect icon={User} value={therapistFilter} onChange={setTherapistFilter}>
          <option value="">All physiotherapists</option>
          {therapists.map((t) => (
            <option key={t.therapist_id} value={t.therapist_id}>
              {fullName(t)}
            </option>
          ))}
        </FilterSelect>
      </div>

      {summary && (
        <Panel className="mb-5 flex items-center gap-3 border-[#bfe5dd] bg-[#f0faf7] px-5 py-4 text-sm">
          <CalendarDays className="size-5 text-brand" />
          <span className="flex-1">
            <strong>Plan created.</strong> {summary.message}
            {summary.failed > 0 && `; ${summary.failed} dates had no free slot or the clinic was closed`}
            {summary.status === "skipped" && " — add the appointments from the agenda."}
          </span>
          <IconButton icon={X} label="Dismiss" onClick={() => setSummary(null)} />
        </Panel>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <Panel className="min-w-0">
          <PanelHeader icon={Layers} title="Treatment plans" count={shown.length} />
          {shown.length === 0 ? (
            <EmptyState>No treatment plans match the filters.</EmptyState>
          ) : (
            <ul className="space-y-3 px-4 pb-4">
              {shown.map((plan) => {
                const patient = patients.find((p) => p.patient_id === plan.patient_id);
                const therapist = therapists.find((t) => t.therapist_id === plan.therapist_id);
                return (
                  <li
                    key={plan.plan_id}
                    className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 rounded-2xl border border-line px-4 py-4 hover:shadow-sm md:grid-cols-[minmax(0,1.7fr)_auto_minmax(0,1.1fr)_minmax(0,0.9fr)_auto_auto]"
                  >
                    <button type="button" className="flex min-w-0 items-center gap-3 text-left" onClick={() => onNavigate({ view: "patients", param: String(plan.patient_id) })}>
                      <Avatar text={initials(patient)} seed={plan.patient_id} person={patient} size="lg" />
                      <span className="min-w-0">
                        <span className="block truncate text-[17px] font-bold">{fullName(patient)}</span>
                        <span className="block truncate text-sm text-[#4d5f62]">{plan.diagnosis}</span>
                        {plan.phase && (
                          <Badge tone="green" icon={Layers} className="mt-1.5">
                            Phase: {plan.phase}
                          </Badge>
                        )}
                      </span>
                    </button>
                    <div title={`${plan.completed_sessions} of ${plan.total_sessions} sessions completed`} className="text-center">
                      <ProgressRing value={planProgress(plan)} size={58} />
                      <span className="block text-[11px] text-ink-soft">
                        {plan.completed_sessions}/{plan.total_sessions} sessions
                      </span>
                    </div>
                    <div className="flex items-start gap-2 text-sm">
                      <CalendarDays className="mt-0.5 size-4 shrink-0 text-ink-soft" />
                      <span>
                        <span className="block text-xs text-ink-soft">Next session</span>
                        <span className="font-semibold">
                          {plan.next_appointment ? `${formatShortDate(plan.next_appointment.date)} – ${formatTime(plan.next_appointment.time)}` : "—"}
                        </span>
                      </span>
                    </div>
                    <div className="flex items-start gap-2 text-sm">
                      <User className="mt-0.5 size-4 shrink-0 text-ink-soft" />
                      <span>
                        <span className="block text-xs text-ink-soft">Therapist</span>
                        <span className="font-semibold">{shortName(therapist)}</span>
                      </span>
                    </div>
                    <PlanStatus status={plan.plan_status} />
                    <ActionMenu
                      actions={[
                        { label: "Edit", onSelect: () => setPlanForm({ open: true, record: plan }) },
                        ...(plan.plan_status === "Active" ? [{ label: "Pause", onSelect: () => void setStatus(plan, "Paused") }] : []),
                        ...(plan.plan_status === "Paused" ? [{ label: "Resume", onSelect: () => void setStatus(plan, "Active") }] : []),
                        ...(plan.plan_status !== "Completed" ? [{ label: "Mark as completed (discharge)", onSelect: () => void setStatus(plan, "Completed") }] : []),
                        { label: "Patient profile", onSelect: () => onNavigate({ view: "patients", param: String(plan.patient_id) }) },
                        { label: "Delete", danger: true, onSelect: () => setDeleting(plan) },
                      ]}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel className="self-start">
          <PanelHeader
            icon={Dumbbell}
            title="Exercise templates"
            action={<IconButton icon={Plus} label="New template" className="bg-mint text-brand" onClick={() => setTemplateForm({ open: true, record: null })} />}
          />
          {templates.length === 0 ? (
            <EmptyState>No templates yet.</EmptyState>
          ) : (
            <ul className="space-y-2 px-4 pb-4">
              {templates.map((template) => {
                const open = expanded === template.template_id;
                return (
                  <li key={template.template_id} className="rounded-xl border border-line">
                    <div className="flex items-center gap-3 px-3 py-2.5">
                      <button type="button" className="flex flex-1 items-center gap-3 text-left" onClick={() => setExpanded(open ? null : template.template_id)}>
                        <span className="inline-flex size-9 items-center justify-center rounded-lg bg-mint text-brand">
                          <PersonStanding className="size-5" />
                        </span>
                        <span className="flex-1 font-semibold">{template.name}</span>
                        {open ? <ChevronDown className="size-4 text-ink-soft" /> : <ChevronRight className="size-4 text-ink-soft" />}
                      </button>
                      <ActionMenu
                        actions={[
                          { label: "Edit", onSelect: () => setTemplateForm({ open: true, record: template }) },
                          { label: "Delete", danger: true, onSelect: () => setDeletingTemplate(template) },
                        ]}
                      />
                    </div>
                    <div className={cn("border-t border-line px-4 py-3 text-sm", !open && "hidden")}>
                      {template.description && <p className="mb-2 text-ink-soft">{template.description}</p>}
                      <ul className="space-y-1.5">
                        {template.exercises.map((exercise) => (
                          <li key={exercise.exercise_id} className="flex justify-between gap-3">
                            <span>{exercise.name}</span>
                            <span className="rounded-full bg-page px-2 text-xs font-semibold leading-6">
                              {exercise.sets} × {exercise.reps}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <PlanForm open={planForm.open} record={planForm.record} onClose={() => setPlanForm({ open: false })} onScheduled={setSummary} />
      <TemplateForm open={templateForm.open} record={templateForm.record} onClose={() => setTemplateForm({ open: false })} />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete treatment plan"
        message="Delete this plan? Its appointments are kept as independent appointments."
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await api.delete(`/treatment_plans/${deleting.plan_id}`);
          await reload("plans", "appointments");
        }}
      />
      <ConfirmDialog
        open={deletingTemplate !== null}
        title="Delete template"
        message={`Delete the template "${deletingTemplate?.name ?? ""}"?`}
        onClose={() => setDeletingTemplate(null)}
        onConfirm={async () => {
          if (!deletingTemplate) return;
          await api.delete(`/exercise_template/${deletingTemplate.template_id}`);
          await reload("templates");
        }}
      />
    </>
  );
}

function FilterSelect({ icon: Icon, value, onChange, children }: { icon: typeof Users; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-soft" />
      <Select className="pl-10" value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </Select>
    </div>
  );
}
