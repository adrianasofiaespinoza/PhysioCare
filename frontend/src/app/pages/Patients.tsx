import { CalendarDays, ChevronRight, Layers, ListPlus, Search, UserPlus, Users, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import { api, type Patient } from "../../services/api";
import { ActionMenu, Avatar, Button, ConfirmDialog, EmptyState, Input, Pagination, Panel, PanelHeader, ProgressBar, Select } from "../components/common";
import { AppointmentForm, PatientForm, PlanForm, WaitlistForm } from "../components/forms";
import { PageHeader, type Navigation } from "../components/shell";
import { PatientStatusBadge } from "../components/status";
import { cn } from "../lib/cn";
import { useData } from "../data";
import {
  age,
  currentPlan,
  formatShortDate,
  formatTime,
  fullName,
  initials,
  patientStatus,
  planProgress,
  relativeDay,
  shortName,
  sortAppointments,
  todayISO,
  type PatientStatus,
} from "../lib/format";
import { PatientProfile } from "./PatientProfile";

const PAGE_SIZE = 8;
const FILTERS: ("All" | PatientStatus)[] = ["All", "In treatment", "Paused", "Discharged", "New"];

export function Patients({ param, onNavigate }: { param?: string; onNavigate: (nav: Navigation) => void }) {
  const { patients, plans, appointments, therapists, reload } = useData();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [sort, setSort] = useState<"name" | "next" | "recent">("name");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<{ open: boolean; record?: Patient | null }>({ open: false });
  const [deleting, setDeleting] = useState<Patient | null>(null);
  const [quick, setQuick] = useState<"appointment" | "plan" | "waitlist" | null>(null);

  const rows = useMemo(() => {
    const today = todayISO();
    return patients.map((patient) => {
      const own = plans.filter((p) => p.patient_id === patient.patient_id);
      const plan = currentPlan(own);
      const next = appointments
        .filter((a) => a.patient_id === patient.patient_id && a.app_status === "scheduled" && a.app_date >= today)
        .sort(sortAppointments)[0];
      return { patient, plan, next, status: patientStatus(own), therapist: therapists.find((t) => t.therapist_id === (plan?.therapist_id ?? next?.therapist_id)) };
    });
  }, [patients, plans, appointments, therapists]);

  const filtered = rows
    .filter((row) => filter === "All" || row.status === filter)
    .filter((row) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return [fullName(row.patient), row.plan?.diagnosis ?? "", fullName(row.therapist)].some((text) => text.toLowerCase().includes(q));
    })
    .sort((a, b) => {
      if (sort === "next") return (a.next ? a.next.app_date + a.next.app_time : "9").localeCompare(b.next ? b.next.app_date + b.next.app_time : "9");
      if (sort === "recent") return (b.patient.registered_on ?? "").localeCompare(a.patient.registered_on ?? "");
      return fullName(a.patient).localeCompare(fullName(b.patient));
    });

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const recent = [...patients].sort((a, b) => (b.registered_on ?? "").localeCompare(a.registered_on ?? "")).slice(0, 3);

  const selected = param ? patients.find((p) => p.patient_id === Number(param)) : undefined;
  if (selected) return <PatientProfile patient={selected} onNavigate={onNavigate} />;

  return (
    <>
      <PageHeader title="Patients" description="Manage the patient directory, their clinical status and treatment." />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-64 flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-soft" />
          <Input
            className="pl-10"
            placeholder="Search by name, diagnosis or therapist..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                setFilter(option);
                setPage(1);
              }}
              className={cn("rounded-full px-4 py-2 text-sm font-semibold", option === filter ? "bg-[#cdebe4] text-brand" : "bg-white text-ink-soft hover:bg-mint")}
            >
              {option}
            </button>
          ))}
        </div>
        <Button icon={UserPlus} className="ml-auto" onClick={() => setForm({ open: true, record: null })}>
          New patient
        </Button>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 2xl:grid-cols-[minmax(0,1fr)_330px]">
        <Panel className="min-w-0">
          <PanelHeader
            icon={Users}
            title="Patient directory"
            count={filtered.length}
            action={
              <label className="flex items-center gap-2 text-sm font-semibold">
                <span className="hidden sm:inline">Sort by</span>
                <Select className="w-auto py-2" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
                  <option value="name">Name</option>
                  <option value="next">Next appointment</option>
                  <option value="recent">Recently registered</option>
                </Select>
              </label>
            }
          />
          {visible.length === 0 ? (
            <EmptyState>No patients match the filters.</EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-ink-soft">
                    <th className="px-5 py-3 font-semibold">Patient</th>
                    <th className="px-3 py-3 font-semibold">Age</th>
                    <th className="px-3 py-3 font-semibold">Diagnosis</th>
                    <th className="px-3 py-3 font-semibold">Therapist</th>
                    <th className="px-3 py-3 font-semibold">Next appointment</th>
                    <th className="px-3 py-3 font-semibold">Progress</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visible.map(({ patient, plan, next, status, therapist }) => (
                    <tr key={patient.patient_id} className="hover:bg-[#f7fbfa]">
                      <td className="px-5 py-3">
                        <button type="button" className="flex items-center gap-3 text-left" onClick={() => onNavigate({ view: "patients", param: String(patient.patient_id) })}>
                          <Avatar text={initials(patient)} seed={patient.patient_id} person={patient} />
                          <span className="font-bold whitespace-nowrap hover:text-brand">{fullName(patient)}</span>
                        </button>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">{age(patient.birth_date)} yrs</td>
                      <td className="max-w-48 px-3 py-3">{plan?.diagnosis ?? <span className="text-ink-soft">—</span>}</td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {therapist ? (
                          <span className="flex items-center gap-2">
                            <Avatar text={initials(therapist)} seed={therapist.therapist_id} person={therapist} size="sm" />
                            {shortName(therapist)}
                          </span>
                        ) : (
                          <span className="text-ink-soft">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {next ? (
                          <span className="flex items-center gap-2">
                            <CalendarDays className="size-4 text-brand" />
                            <span>
                              {formatShortDate(next.app_date)}
                              <br />
                              <span className="text-ink-soft">{formatTime(next.app_time)}</span>
                            </span>
                          </span>
                        ) : (
                          <span className="text-ink-soft">—</span>
                        )}
                      </td>
                      <td className="w-36 px-3 py-3">
                        {plan ? (
                          <>
                            <span className="text-xs font-semibold">{Math.round(planProgress(plan) * 100)}%</span>
                            <ProgressBar value={planProgress(plan)} className="mt-1" />
                          </>
                        ) : (
                          <span className="text-ink-soft">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <PatientStatusBadge status={status} />
                      </td>
                      <td className="pr-4">
                        <ActionMenu
                          actions={[
                            { label: "View profile", onSelect: () => onNavigate({ view: "patients", param: String(patient.patient_id) }) },
                            { label: "Edit", onSelect: () => setForm({ open: true, record: patient }) },
                            { label: "Delete", danger: true, onSelect: () => setDeleting(patient) },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm text-ink-soft">
            <span>
              Showing {filtered.length ? (current - 1) * PAGE_SIZE + 1 : 0}–{Math.min(current * PAGE_SIZE, filtered.length)} of {filtered.length} patients
            </span>
            <Pagination page={current} pages={pages} onChange={setPage} />
          </div>
        </Panel>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2 2xl:grid-cols-1 2xl:content-start">
          <Panel>
            <PanelHeader icon={CalendarDays} title="Recent admissions" />
            <ul className="space-y-1 px-5 pb-4">
              {recent.map((patient) => {
                const plan = currentPlan(plans.filter((p) => p.patient_id === patient.patient_id));
                return (
                  <li key={patient.patient_id}>
                    <button type="button" className="flex w-full items-center gap-3 rounded-xl py-2 text-left hover:bg-mint" onClick={() => onNavigate({ view: "patients", param: String(patient.patient_id) })}>
                      <Avatar text={initials(patient)} seed={patient.patient_id} person={patient} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{fullName(patient)}</span>
                        <span className="block truncate text-sm text-ink-soft">{plan?.diagnosis ?? "No treatment plan yet"}</span>
                      </span>
                      {patient.registered_on && <span className="rounded-full bg-page px-2.5 py-1 text-xs font-semibold text-ink-soft">{relativeDay(patient.registered_on)}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </Panel>
          <Panel>
            <PanelHeader icon={Zap} title="Quick actions" />
            <div className="space-y-2.5 px-5 pb-5">
              {[
                { label: "Register new patient", icon: UserPlus, onClick: () => setForm({ open: true, record: null }) },
                { label: "Schedule appointment", icon: CalendarDays, onClick: () => setQuick("appointment") },
                { label: "Assign treatment", icon: Layers, onClick: () => setQuick("plan") },
                { label: "Add to waitlist", icon: ListPlus, onClick: () => setQuick("waitlist") },
              ].map(({ label, icon: Icon, onClick }) => (
                <button key={label} type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-xl bg-[#f0f8f6] px-4 py-3 text-left font-semibold hover:bg-mint">
                  <Icon className="size-5 text-brand" />
                  <span className="flex-1">{label}</span>
                  <ChevronRight className="size-4 text-ink-soft" />
                </button>
              ))}
            </div>
          </Panel>
        </div>
      </div>

      <PatientForm open={form.open} record={form.record} onClose={() => setForm({ open: false })} />
      <AppointmentForm open={quick === "appointment"} onClose={() => setQuick(null)} />
      <PlanForm open={quick === "plan"} onClose={() => setQuick(null)} />
      <WaitlistForm open={quick === "waitlist"} onClose={() => setQuick(null)} />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete patient"
        message={`Delete ${fullName(deleting)}? Their appointments, treatment plans, sessions and billing records are deleted too.`}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await api.delete(`/patient/${deleting.patient_id}`);
          await reload();
        }}
      />
    </>
  );
}
