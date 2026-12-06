import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import {
  APPOINTMENT_STATUSES,
  BODY_AREAS,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PLAN_STATUSES,
  api,
  errorMessage,
  type Appointment,
  type Billing,
  type ExerciseTemplate,
  type Patient,
  type PlanMilestone,
  type PlanTask,
  type Priority,
  type ScheduleSummary,
  type SessionExercise,
  type SessionMeasurement,
  type TemplateExercise,
  type Therapist,
  type TherapySession,
  type TreatmentPlan,
} from "../../services/api";
import { useData } from "../data";
import { formatDate, formatTime, fullName, todayISO } from "../lib/format";
import { Button, Field, FormError, IconButton, Input, Modal, Select, Textarea } from "./common";

type Values = Record<string, string>;

/** Form state, saving flag and error message shared by all the forms. */
function useForm(initial: Values, open: boolean) {
  const [values, setValues] = useState<Values>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setValues(initial);
      setError("");
    }
    // Reset only when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (name: string) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [name]: event.target.value }));

  const submit = async (action: () => Promise<void>) => {
    setSaving(true);
    setError("");
    try {
      await action();
    } catch (caught) {
      setError(errorMessage(caught, "Could not save the changes."));
    } finally {
      setSaving(false);
    }
  };

  return { values, setValues, set, saving, error, setError, submit };
}

function FormModal({
  open,
  onClose,
  title,
  description,
  saving,
  error,
  onSubmit,
  submitLabel = "Save",
  wide,
  extraAction,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  saving: boolean;
  error: string;
  onSubmit: () => void;
  submitLabel?: string;
  wide?: boolean;
  extraAction?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      wide={wide}
      footer={
        <>
          {extraAction && <div className="mr-auto">{extraAction}</div>}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={saving} onClick={onSubmit}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        {children}
        <FormError message={error} />
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

const Grid = ({ children }: { children: ReactNode }) => <div className="grid gap-4 sm:grid-cols-2">{children}</div>;

function missing(values: Values, fields: string[]) {
  const empty = fields.filter((field) => !values[field]?.trim());
  if (empty.length) throw new Error("Please fill in all the required fields.");
}

interface DialogProps<T> {
  open: boolean;
  onClose: () => void;
  record?: T | null;
}

// ── Patient ──────────────────────────────────────────────────────────────────────

export function PatientForm({ open, onClose, record }: DialogProps<Patient>) {
  const { reload } = useData();
  const form = useForm(
    {
      first_name: record?.first_name ?? "",
      last_name: record?.last_name ?? "",
      birth_date: record?.birth_date ?? "",
      gender: record?.gender ?? "",
      phone_number: record?.phone_number ?? "",
      email: record?.email ?? "",
      address: record?.address ?? "",
    },
    open,
  );
  const { values, set } = form;

  const save = () =>
    form.submit(async () => {
      missing(values, Object.keys(values));
      if (record) await api.put(`/patient/${record.patient_id}`, values);
      else await api.post("/patient", values);
      await reload("patients");
      onClose();
    });

  return (
    <FormModal open={open} onClose={onClose} title={record ? "Edit patient" : "New patient"} saving={form.saving} error={form.error} onSubmit={save}>
      <Grid>
        <Field label="First name" required>
          <Input value={values.first_name} onChange={set("first_name")} maxLength={25} />
        </Field>
        <Field label="Last name" required>
          <Input value={values.last_name} onChange={set("last_name")} maxLength={20} />
        </Field>
        <Field label="Birth date" required>
          <Input type="date" value={values.birth_date} onChange={set("birth_date")} max={todayISO()} />
        </Field>
        <Field label="Gender" required>
          <Select value={values.gender} onChange={set("gender")}>
            <option value="">Select...</option>
            <option value="F">Female</option>
            <option value="M">Male</option>
            <option value="O">Other</option>
          </Select>
        </Field>
        <Field label="Phone" required>
          <Input value={values.phone_number} onChange={set("phone_number")} maxLength={11} inputMode="tel" />
        </Field>
        <Field label="Email" required>
          <Input type="email" value={values.email} onChange={set("email")} maxLength={30} />
        </Field>
      </Grid>
      <Field label="Address" required>
        <Input value={values.address} onChange={set("address")} maxLength={40} />
      </Field>
    </FormModal>
  );
}

// ── Therapist ────────────────────────────────────────────────────────────────────

export function TherapistForm({ open, onClose, record }: DialogProps<Therapist>) {
  const { reload } = useData();
  const form = useForm(
    {
      first_name: record?.first_name ?? "",
      last_name: record?.last_name ?? "",
      specialization: record?.specialization ?? "",
      license_no: record?.license_no ?? "",
      phone_number: record?.phone_number ?? "",
      email: record?.email ?? "",
      hire_date: record?.hire_date ?? todayISO(),
      active: record ? String(record.active) : "true",
      gender: record?.gender ?? "",
    },
    open,
  );
  const { values, set } = form;

  const save = () =>
    form.submit(async () => {
      missing(values, Object.keys(values).filter((key) => key !== "gender"));
      const payload = { ...values, active: values.active === "true", gender: values.gender || null };
      if (record) await api.put(`/physiotherapist/${record.therapist_id}`, payload);
      else await api.post("/physiotherapist", payload);
      await reload("therapists");
      onClose();
    });

  return (
    <FormModal open={open} onClose={onClose} title={record ? "Edit physiotherapist" : "New physiotherapist"} saving={form.saving} error={form.error} onSubmit={save}>
      <Grid>
        <Field label="First name" required>
          <Input value={values.first_name} onChange={set("first_name")} maxLength={25} />
        </Field>
        <Field label="Last name" required>
          <Input value={values.last_name} onChange={set("last_name")} maxLength={20} />
        </Field>
        <Field label="Specialization" required>
          <Input value={values.specialization} onChange={set("specialization")} maxLength={45} placeholder="Sports, Neurological..." />
        </Field>
        <Field label="License number" required>
          <Input value={values.license_no} onChange={set("license_no")} maxLength={20} />
        </Field>
        <Field label="Phone" required>
          <Input value={values.phone_number} onChange={set("phone_number")} maxLength={11} inputMode="tel" />
        </Field>
        <Field label="Email" required>
          <Input type="email" value={values.email} onChange={set("email")} maxLength={30} />
        </Field>
        <Field label="Hire date" required>
          <Input type="date" value={values.hire_date} onChange={set("hire_date")} />
        </Field>
        <Field label="Status" required>
          <Select value={values.active} onChange={set("active")}>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
        </Field>
        <Field label="Gender">
          <Select value={values.gender} onChange={set("gender")}>
            <option value="">Not specified</option>
            <option value="F">Female</option>
            <option value="M">Male</option>
            <option value="O">Other</option>
          </Select>
        </Field>
      </Grid>
    </FormModal>
  );
}

// ── Appointment ──────────────────────────────────────────────────────────────────

export interface AppointmentDefaults {
  patient_id?: number;
  app_date?: string;
  app_time?: string;
  therapist_id?: number;
}

export function AppointmentForm({ open, onClose, record, defaults }: DialogProps<Appointment> & { defaults?: AppointmentDefaults }) {
  const { patients, therapists, rooms, reload } = useData();
  const form = useForm(
    {
      patient_id: String(record?.patient_id ?? defaults?.patient_id ?? ""),
      therapist_id: String(record?.therapist_id ?? defaults?.therapist_id ?? ""),
      room_id: String(record?.room_id ?? ""),
      app_date: record?.app_date ?? defaults?.app_date ?? todayISO(),
      app_time: formatTime(record?.app_time ?? defaults?.app_time ?? "09:00"),
      app_status: record?.app_status ?? "scheduled",
      notes: record?.notes ?? "",
    },
    open,
  );
  const { values, set } = form;

  const save = () =>
    form.submit(async () => {
      missing(values, ["patient_id", "therapist_id", "app_date", "app_time", "app_status", "notes"]);
      const payload = {
        ...values,
        patient_id: Number(values.patient_id),
        therapist_id: Number(values.therapist_id),
        room_id: values.room_id ? Number(values.room_id) : null,
        app_time: `${values.app_time}:00`,
      };
      if (record) await api.put(`/appointment/${record.appointment_id}`, payload);
      else await api.post("/appointment", payload);
      await reload("appointments", "plans");
      onClose();
    });

  const remove = () =>
    form.submit(async () => {
      if (!record || !window.confirm("Delete this appointment? Its session notes and billing records are deleted too.")) return;
      await api.delete(`/appointment/${record.appointment_id}`);
      await reload("appointments", "plans", "sessions", "billings");
      onClose();
    });

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={record ? "Edit appointment" : "New appointment"}
      saving={form.saving}
      error={form.error}
      onSubmit={save}
      extraAction={
        record && (
          <Button variant="ghost" icon={Trash2} className="text-[#c24141] hover:bg-[#fde8e8]" onClick={remove}>
            Delete
          </Button>
        )
      }
    >
      <Field label="Patient" required>
        <Select value={values.patient_id} onChange={set("patient_id")} disabled={Boolean(record)}>
          <option value="">Select a patient...</option>
          {patients.map((p) => (
            <option key={p.patient_id} value={p.patient_id}>
              {fullName(p)}
            </option>
          ))}
        </Select>
      </Field>
      <Grid>
        <Field label="Physiotherapist" required>
          <Select value={values.therapist_id} onChange={set("therapist_id")}>
            <option value="">Select...</option>
            {therapists
              .filter((t) => t.active || t.therapist_id === record?.therapist_id)
              .map((t) => (
                <option key={t.therapist_id} value={t.therapist_id}>
                  {fullName(t)}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Room">
          <Select value={values.room_id} onChange={set("room_id")}>
            <option value="">No room</option>
            {rooms
              .filter((r) => r.active || r.room_id === record?.room_id)
              .map((r) => (
                <option key={r.room_id} value={r.room_id}>
                  {r.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Date" required>
          <Input type="date" value={values.app_date} onChange={set("app_date")} />
        </Field>
        <Field label="Time" required>
          <Input type="time" step={900} value={values.app_time} onChange={set("app_time")} />
        </Field>
      </Grid>
      <Field label="Status" required>
        <Select value={values.app_status} onChange={set("app_status")}>
          {APPOINTMENT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status[0].toUpperCase() + status.slice(1)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Reason / notes" required>
        <Input value={values.notes} onChange={set("notes")} maxLength={255} placeholder="Initial evaluation, follow-up..." />
      </Field>
    </FormModal>
  );
}

// ── Treatment plan ───────────────────────────────────────────────────────────────

export const FREQUENCIES = ["2 times/week", "3 times/week", "4 times/week", "5 times/week", "weekly", "biweekly", "daily"];

export function PlanForm({ open, onClose, record, defaults, onScheduled }: DialogProps<TreatmentPlan> & { defaults?: { patient_id?: number }; onScheduled?: (summary: ScheduleSummary) => void }) {
  const { patients, therapists, reload } = useData();
  const form = useForm(
    {
      patient_id: String(record?.patient_id ?? defaults?.patient_id ?? ""),
      therapist_id: String(record?.therapist_id ?? ""),
      diagnosis: record?.diagnosis ?? "",
      phase: record?.phase ?? "",
      start_date: record?.start_date ?? todayISO(),
      end_date: record?.end_date ?? "",
      frequency: record?.frequency ?? "2 times/week",
      plan_status: record?.plan_status ?? "Active",
      goal: record?.goal ?? "",
      body_area: record?.body_area ?? "",
    },
    open,
  );
  const [milestones, setMilestones] = useState<PlanMilestone[]>([]);
  const [tasks, setTasks] = useState<PlanTask[]>([]);
  useEffect(() => {
    if (open) {
      setMilestones(record?.milestones ?? []);
      setTasks(record?.tasks ?? []);
    }
  }, [open, record]);
  const { values, set } = form;
  const editMilestone = (i: number, change: Partial<PlanMilestone>) => setMilestones((list) => list.map((m, j) => (j === i ? { ...m, ...change } : m)));

  const save = () =>
    form.submit(async () => {
      missing(values, ["patient_id", "therapist_id", "diagnosis", "start_date", "end_date", "frequency", "plan_status"]);
      if (values.end_date < values.start_date) throw new Error("The end date must be on or after the start date.");
      const cleanMilestones = milestones.filter((m) => m.title.trim()).map(({ title, start_week, end_week }) => ({ title: title.trim(), start_week, end_week }));
      if (cleanMilestones.some((m) => m.end_week < m.start_week)) throw new Error("Each milestone must end on or after the week it starts.");
      const payload = {
        ...values,
        patient_id: Number(values.patient_id),
        therapist_id: Number(values.therapist_id),
        phase: values.phase || null,
        goal: values.goal.trim() || null,
        body_area: values.body_area || null,
        milestones: cleanMilestones,
        tasks: tasks.filter((t) => t.text.trim()).map(({ text, done }) => ({ text: text.trim(), done })),
      };
      if (record) {
        await api.put(`/treatment_plans/${record.plan_id}`, payload);
      } else {
        const created = await api.post<{ appointments_generated: ScheduleSummary }>("/treatment_plans", payload);
        onScheduled?.(created.appointments_generated);
      }
      await reload("plans", "appointments");
      onClose();
    });

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={record ? "Edit treatment plan" : "New treatment plan"}
      description={record ? undefined : "The appointments are booked automatically from the frequency and the clinic's opening hours."}
      saving={form.saving}
      error={form.error}
      onSubmit={save}
      submitLabel={record ? "Save" : "Create and schedule"}
    >
      <Grid>
        <Field label="Patient" required>
          <Select value={values.patient_id} onChange={set("patient_id")} disabled={Boolean(record)}>
            <option value="">Select a patient...</option>
            {patients.map((p) => (
              <option key={p.patient_id} value={p.patient_id}>
                {fullName(p)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Physiotherapist" required>
          <Select value={values.therapist_id} onChange={set("therapist_id")} disabled={Boolean(record)}>
            <option value="">Select...</option>
            {therapists
              .filter((t) => t.active || t.therapist_id === record?.therapist_id)
              .map((t) => (
                <option key={t.therapist_id} value={t.therapist_id}>
                  {fullName(t)}
                </option>
              ))}
          </Select>
        </Field>
      </Grid>
      <Field label="Diagnosis" required>
        <Input value={values.diagnosis} onChange={set("diagnosis")} maxLength={255} placeholder="ACL knee rehabilitation" />
      </Field>
      <Grid>
        <Field label="Start date" required>
          <Input type="date" value={values.start_date} onChange={set("start_date")} disabled={Boolean(record)} />
        </Field>
        <Field label="End date" required>
          <Input type="date" value={values.end_date} onChange={set("end_date")} min={values.start_date} disabled={Boolean(record)} />
        </Field>
        <Field label="Frequency" required hint={record ? "Changing the frequency does not reschedule existing appointments." : undefined}>
          <Select value={values.frequency} onChange={set("frequency")}>
            {[...new Set([...FREQUENCIES, values.frequency])].map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Phase" hint="Name it like a milestone to mark that milestone as the current one.">
          <Input value={values.phase} onChange={set("phase")} maxLength={40} placeholder="Mobility, Strengthening..." />
        </Field>
      </Grid>
      <Grid>
        <Field label="Treatment goal">
          <Input value={values.goal} onChange={set("goal")} maxLength={120} placeholder="Run 5 km without pain" />
        </Field>
        <Field label="Body area">
          <Select value={values.body_area} onChange={set("body_area")}>
            <option value="">Not specified</option>
            {Object.entries(BODY_AREAS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
      </Grid>
      <ListEditor
        title="Milestones"
        addLabel="Add milestone"
        onAdd={() => setMilestones((list) => {
          const next = (list.at(-1)?.end_week ?? 0) + 1;
          return [...list, { title: "", start_week: next, end_week: next }];
        })}
        empty="No milestones."
      >
        {milestones.map((m, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input placeholder="Milestone, e.g. Strengthening" value={m.title} maxLength={60} onChange={(e) => editMilestone(i, { title: e.target.value })} />
            <span className="text-sm whitespace-nowrap text-ink-soft">Weeks</span>
            <Input type="number" min={1} max={104} className="w-20" aria-label="First week" value={m.start_week} onChange={(e) => editMilestone(i, { start_week: Number(e.target.value) })} />
            <span className="text-sm text-ink-soft">–</span>
            <Input type="number" min={1} max={104} className="w-20" aria-label="Last week" value={m.end_week} onChange={(e) => editMilestone(i, { end_week: Number(e.target.value) })} />
            <IconButton icon={Trash2} label="Remove" onClick={() => setMilestones((list) => list.filter((_, j) => j !== i))} />
          </div>
        ))}
      </ListEditor>
      <ListEditor title="Home tasks" addLabel="Add task" onAdd={() => setTasks((list) => [...list, { text: "", done: false }])} empty="No home tasks.">
        {tasks.map((task, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              type="checkbox"
              aria-label="Done"
              title="Done"
              checked={task.done}
              className="size-4 accent-[#146f66]"
              onChange={(e) => setTasks((list) => list.map((x, j) => (j === i ? { ...x, done: e.target.checked } : x)))}
            />
            <Input placeholder="Task, e.g. Ice for 15 minutes after each session" value={task.text} maxLength={120} onChange={(e) => setTasks((list) => list.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
            <IconButton icon={Trash2} label="Remove" onClick={() => setTasks((list) => list.filter((_, j) => j !== i))} />
          </div>
        ))}
      </ListEditor>
      <Field label="Status" required>
        <Select value={values.plan_status} onChange={set("plan_status")}>
          {PLAN_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
      </Field>
    </FormModal>
  );
}

// ── Therapy session ──────────────────────────────────────────────────────────────

export function SessionForm({ open, onClose, record, defaults }: DialogProps<TherapySession> & { defaults?: { appointment_id?: number } }) {
  const { appointments, sessions, patients, templates, reload } = useData();
  const form = useForm(
    {
      appointment_id: String(record?.appointment_id ?? defaults?.appointment_id ?? ""),
      session_date: record?.session_date ?? todayISO(),
      duration_min: String(record?.duration_min ?? 45),
      pain_before: record?.pain_before === null || record?.pain_before === undefined ? "" : String(record.pain_before),
      pain_level: String(record?.pain_level ?? ""),
      techniques: record?.techniques ?? "",
      progress_notes: record?.progress_notes ?? "",
    },
    open,
  );
  const [measurements, setMeasurements] = useState<SessionMeasurement[]>([]);
  const [exercises, setExercises] = useState<SessionExercise[]>([]);
  useEffect(() => {
    if (open) {
      setMeasurements(record?.measurements ?? []);
      setExercises(record?.exercises ?? []);
    }
  }, [open, record]);
  const { values, set } = form;

  // Appointments that still have no session (plus the current one when editing).
  const taken = new Set(sessions.map((s) => s.appointment_id));
  const available = appointments
    .filter((a) => !taken.has(a.appointment_id) || a.appointment_id === record?.appointment_id)
    .filter((a) => a.app_status !== "cancelled")
    .sort((a, b) => b.app_date.localeCompare(a.app_date));

  const save = () =>
    form.submit(async () => {
      missing(values, ["appointment_id", "session_date", "pain_level", "techniques", "progress_notes"]);
      const payload = {
        ...values,
        appointment_id: Number(values.appointment_id),
        duration_min: values.duration_min ? Number(values.duration_min) : null,
        pain_before: values.pain_before === "" ? null : Number(values.pain_before),
        pain_level: Number(values.pain_level),
        measurements: measurements.filter((m) => m.movement.trim()).map(({ movement, degrees }) => ({ movement, degrees: Number(degrees) })),
        exercises: exercises.filter((e) => e.name.trim()).map(({ name, sets, reps, done }) => ({ name, sets: Number(sets), reps, done })),
      };
      if (record) await api.put(`/therapy_session/${record.session_id}`, payload);
      else await api.post("/therapy_session", payload);
      await reload("sessions");
      onClose();
    });

  const painOptions = Array.from({ length: 11 }, (_, i) => String(i));

  return (
    <FormModal open={open} onClose={onClose} title={record ? "Edit session" : "Record session"} saving={form.saving} error={form.error} onSubmit={save} wide>
      <Field label="Appointment" required>
        <Select
          value={values.appointment_id}
          onChange={(event) => {
            const appointment = appointments.find((a) => a.appointment_id === Number(event.target.value));
            form.setValues((current) => ({ ...current, appointment_id: event.target.value, session_date: appointment?.app_date ?? current.session_date }));
          }}
          disabled={Boolean(record)}
        >
          <option value="">Select an appointment...</option>
          {available.map((a) => (
            <option key={a.appointment_id} value={a.appointment_id}>
              {formatDate(a.app_date)} {formatTime(a.app_time)} · {fullName(patients.find((p) => p.patient_id === a.patient_id))} · {a.notes}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-4">
        <Field label="Date" required>
          <Input type="date" value={values.session_date} onChange={set("session_date")} />
        </Field>
        <Field label="Duration (min)">
          <Input type="number" min={1} max={480} value={values.duration_min} onChange={set("duration_min")} />
        </Field>
        <Field label="Pain before (0-10)">
          <Select value={values.pain_before} onChange={set("pain_before")}>
            <option value="">—</option>
            {painOptions.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </Select>
        </Field>
        <Field label="Pain after (0-10)" required>
          <Select value={values.pain_level} onChange={set("pain_level")}>
            <option value="">—</option>
            {painOptions.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Session notes (techniques used)" required>
        <Textarea value={values.techniques} onChange={set("techniques")} maxLength={255} className="min-h-20" />
      </Field>
      <Field label="Therapist observations" required>
        <Textarea value={values.progress_notes} onChange={set("progress_notes")} maxLength={255} className="min-h-20" />
      </Field>

      <ListEditor
        title="Range of motion"
        addLabel="Add measurement"
        onAdd={() => setMeasurements((m) => [...m, { movement: "", degrees: 90 }])}
        empty="No measurements."
      >
        {measurements.map((m, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input placeholder="Movement, e.g. Knee flexion" value={m.movement} maxLength={60} onChange={(e) => setMeasurements((list) => list.map((x, j) => (j === i ? { ...x, movement: e.target.value } : x)))} />
            <Input type="number" min={0} max={360} className="w-28" value={m.degrees} onChange={(e) => setMeasurements((list) => list.map((x, j) => (j === i ? { ...x, degrees: Number(e.target.value) } : x)))} />
            <span className="text-sm text-ink-soft">°</span>
            <IconButton icon={Trash2} label="Remove" onClick={() => setMeasurements((list) => list.filter((_, j) => j !== i))} />
          </div>
        ))}
      </ListEditor>

      <ListEditor
        title="Exercises"
        addLabel="Add exercise"
        onAdd={() => setExercises((list) => [...list, { name: "", sets: 3, reps: "12 reps", done: true }])}
        empty="No exercises."
        extra={
          templates.length > 0 && (
            <Select
              className="w-auto py-1.5"
              value=""
              onChange={(event) => {
                const template = templates.find((t) => t.template_id === Number(event.target.value));
                if (template) setExercises((list) => [...list, ...template.exercises.map(({ name, sets, reps }) => ({ name, sets, reps, done: true }))]);
              }}
            >
              <option value="">Add from template...</option>
              {templates.map((t) => (
                <option key={t.template_id} value={t.template_id}>
                  {t.name}
                </option>
              ))}
            </Select>
          )
        }
      >
        {exercises.map((exercise, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              type="checkbox"
              aria-label="Done"
              title="Done"
              checked={exercise.done}
              className="size-4 accent-[#146f66]"
              onChange={(e) => setExercises((list) => list.map((x, j) => (j === i ? { ...x, done: e.target.checked } : x)))}
            />
            <Input placeholder="Exercise" value={exercise.name} maxLength={80} onChange={(e) => setExercises((list) => list.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
            <Input type="number" min={1} max={20} className="w-20" aria-label="Sets" value={exercise.sets} onChange={(e) => setExercises((list) => list.map((x, j) => (j === i ? { ...x, sets: Number(e.target.value) } : x)))} />
            <span className="text-sm text-ink-soft">×</span>
            <Input className="w-28" aria-label="Repetitions" value={exercise.reps} maxLength={20} onChange={(e) => setExercises((list) => list.map((x, j) => (j === i ? { ...x, reps: e.target.value } : x)))} />
            <IconButton icon={Trash2} label="Remove" onClick={() => setExercises((list) => list.filter((_, j) => j !== i))} />
          </div>
        ))}
      </ListEditor>
    </FormModal>
  );
}

function ListEditor({ title, addLabel, onAdd, empty, extra, children }: { title: string; addLabel: string; onAdd: () => void; empty: string; extra?: ReactNode; children: ReactNode[] }) {
  return (
    <div className="rounded-xl border border-line p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold">{title}</p>
        <div className="flex items-center gap-2">
          {extra}
          <Button variant="ghost" icon={Plus} className="px-3 py-1.5" onClick={onAdd}>
            {addLabel}
          </Button>
        </div>
      </div>
      <div className="space-y-2">{children.length ? children : <p className="text-sm text-ink-soft">{empty}</p>}</div>
    </div>
  );
}

// ── Billing ──────────────────────────────────────────────────────────────────────

export function BillingForm({ open, onClose, record }: DialogProps<Billing>) {
  const { appointments, patients, plans, reload } = useData();
  const form = useForm(
    {
      appointment_id: String(record?.appointment_id ?? ""),
      concept: record?.concept ?? "",
      amount: record?.amount ?? "",
      payment_date: record?.payment_date ?? todayISO(),
      due_date: record?.due_date ?? "",
      method: record?.method ?? "Card",
      payment_status: record?.payment_status ?? "Pending",
      notes: record?.notes ?? "",
    },
    open,
  );
  const { values, set } = form;

  const choices = appointments.filter((a) => a.app_status !== "cancelled").sort((a, b) => b.app_date.localeCompare(a.app_date));

  const save = () =>
    form.submit(async () => {
      missing(values, ["appointment_id", "amount", "payment_date", "method", "payment_status"]);
      if (!(Number(values.amount) > 0)) throw new Error("The amount must be greater than zero.");
      const payload = { ...values, appointment_id: Number(values.appointment_id), due_date: values.due_date || null, concept: values.concept || null, notes: values.notes || "-" };
      if (record) await api.put(`/billing/${record.billing_id}`, payload);
      else await api.post("/billing", payload);
      await reload("billings");
      onClose();
    });

  return (
    <FormModal open={open} onClose={onClose} title={record ? `Edit ${record.invoice_number}` : "New invoice"} saving={form.saving} error={form.error} onSubmit={save}>
      <Field label="Appointment" required>
        <Select
          value={values.appointment_id}
          disabled={Boolean(record)}
          onChange={(event) => {
            const appointment = appointments.find((a) => a.appointment_id === Number(event.target.value));
            const plan = plans.find((p) => p.plan_id === appointment?.plan_id);
            form.setValues((current) => ({
              ...current,
              appointment_id: event.target.value,
              concept: current.concept || (plan ? `${plan.diagnosis} session` : appointment?.notes ?? ""),
            }));
          }}
        >
          <option value="">Select an appointment...</option>
          {choices.map((a) => (
            <option key={a.appointment_id} value={a.appointment_id}>
              {formatDate(a.app_date)} · {fullName(patients.find((p) => p.patient_id === a.patient_id))} · {a.notes}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Concept">
        <Input value={values.concept} onChange={set("concept")} maxLength={120} />
      </Field>
      <Grid>
        <Field label="Amount" required>
          <Input type="number" min="0" step="0.01" value={values.amount} onChange={set("amount")} />
        </Field>
        <Field label="Method" required>
          <Select value={values.method} onChange={set("method")}>
            {[...new Set([...PAYMENT_METHODS, values.method])].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Select>
        </Field>
        <Field label="Issue date" required>
          <Input type="date" value={values.payment_date} onChange={set("payment_date")} />
        </Field>
        <Field label="Due date">
          <Input type="date" value={values.due_date} onChange={set("due_date")} min={values.payment_date} />
        </Field>
      </Grid>
      <Field label="Status" required>
        <Select value={values.payment_status} onChange={set("payment_status")}>
          {[...new Set([...PAYMENT_STATUSES, values.payment_status])].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
      </Field>
      <Field label="Notes">
        <Input value={values.notes} onChange={set("notes")} maxLength={255} />
      </Field>
    </FormModal>
  );
}

// ── Waitlist ─────────────────────────────────────────────────────────────────────

export function WaitlistForm({ open, onClose, defaults }: DialogProps<never> & { defaults?: { patient_id?: number } }) {
  const { patients, reload } = useData();
  const form = useForm({ patient_id: String(defaults?.patient_id ?? ""), reason: "", priority: "medium" }, open);
  const { values, set } = form;

  const save = () =>
    form.submit(async () => {
      missing(values, ["patient_id", "reason"]);
      await api.post("/waitlist", { ...values, patient_id: Number(values.patient_id), priority: values.priority as Priority });
      await reload("waitlist");
      onClose();
    });

  return (
    <FormModal open={open} onClose={onClose} title="Add to waitlist" saving={form.saving} error={form.error} onSubmit={save}>
      <Field label="Patient" required>
        <Select value={values.patient_id} onChange={set("patient_id")}>
          <option value="">Select a patient...</option>
          {patients.map((p) => (
            <option key={p.patient_id} value={p.patient_id}>
              {fullName(p)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Reason" required>
        <Input value={values.reason} onChange={set("reason")} maxLength={120} placeholder="Knee injury" />
      </Field>
      <Field label="Priority" required>
        <Select value={values.priority} onChange={set("priority")}>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </Select>
      </Field>
    </FormModal>
  );
}

// ── Exercise template ────────────────────────────────────────────────────────────

export function TemplateForm({ open, onClose, record }: DialogProps<ExerciseTemplate>) {
  const { reload } = useData();
  const form = useForm({ name: record?.name ?? "", description: record?.description ?? "" }, open);
  const [exercises, setExercises] = useState<TemplateExercise[]>([]);
  useEffect(() => {
    if (open) setExercises(record?.exercises ?? [{ name: "", sets: 3, reps: "12 reps" }]);
  }, [open, record]);
  const { values, set } = form;

  const save = () =>
    form.submit(async () => {
      missing(values, ["name"]);
      const payload = { ...values, exercises: exercises.filter((e) => e.name.trim()).map(({ name, sets, reps }) => ({ name, sets: Number(sets), reps })) };
      if (record) await api.put(`/exercise_template/${record.template_id}`, payload);
      else await api.post("/exercise_template", payload);
      await reload("templates");
      onClose();
    });

  return (
    <FormModal open={open} onClose={onClose} title={record ? "Edit template" : "New exercise template"} saving={form.saving} error={form.error} onSubmit={save} wide>
      <Field label="Name" required>
        <Input value={values.name} onChange={set("name")} maxLength={60} placeholder="Knee strengthening" />
      </Field>
      <Field label="Description">
        <Input value={values.description} onChange={set("description")} maxLength={255} />
      </Field>
      <ListEditor title="Exercises" addLabel="Add exercise" onAdd={() => setExercises((list) => [...list, { name: "", sets: 3, reps: "12 reps" }])} empty="No exercises yet.">
        {exercises.map((exercise, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input placeholder="Exercise" value={exercise.name} maxLength={80} onChange={(e) => setExercises((list) => list.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
            <Input type="number" min={1} max={20} className="w-20" aria-label="Sets" value={exercise.sets} onChange={(e) => setExercises((list) => list.map((x, j) => (j === i ? { ...x, sets: Number(e.target.value) } : x)))} />
            <span className="text-sm text-ink-soft">×</span>
            <Input className="w-28" aria-label="Repetitions" value={exercise.reps} maxLength={20} onChange={(e) => setExercises((list) => list.map((x, j) => (j === i ? { ...x, reps: e.target.value } : x)))} />
            <IconButton icon={Trash2} label="Remove" onClick={() => setExercises((list) => list.filter((_, j) => j !== i))} />
          </div>
        ))}
      </ListEditor>
    </FormModal>
  );
}
