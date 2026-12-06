import { BadgeCheck, CalendarDays, Mail, Phone, Plus, UserCog } from "lucide-react";
import { useState } from "react";
import { api, type Therapist } from "../../services/api";
import { ActionMenu, Avatar, Badge, Button, ConfirmDialog, EmptyState, Panel } from "../components/common";
import { TherapistForm } from "../components/forms";
import { PageHeader } from "../components/shell";
import { useData } from "../data";
import { formatDate, fullName, initials, todayISO } from "../lib/format";

export function Staff() {
  const { therapists, appointments, plans, reload } = useData();
  const [form, setForm] = useState<{ open: boolean; record?: Therapist | null }>({ open: false });
  const [deleting, setDeleting] = useState<Therapist | null>(null);
  const today = todayISO();

  const toggleActive = async (therapist: Therapist) => {
    await api.put(`/physiotherapist/${therapist.therapist_id}`, { active: !therapist.active });
    await reload("therapists");
  };

  return (
    <>
      <PageHeader
        title="Staff"
        description="Manage the physiotherapists of your clinic and their specializations."
        actions={
          <Button icon={Plus} className="px-5 py-3 text-base" onClick={() => setForm({ open: true, record: null })}>
            New physiotherapist
          </Button>
        }
      />

      {therapists.length === 0 ? (
        <Panel>
          <EmptyState>No physiotherapists yet.</EmptyState>
        </Panel>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {[...therapists]
            .sort((a, b) => Number(b.active) - Number(a.active) || fullName(a).localeCompare(fullName(b)))
            .map((therapist) => {
              const upcoming = appointments.filter((a) => a.therapist_id === therapist.therapist_id && a.app_status === "scheduled" && a.app_date >= today).length;
              const activePlans = plans.filter((p) => p.therapist_id === therapist.therapist_id && p.plan_status === "Active").length;
              return (
                <Panel key={therapist.therapist_id} className={therapist.active ? "p-5" : "p-5 opacity-70"}>
                  <div className="flex items-start gap-4">
                    <Avatar text={initials(therapist)} seed={therapist.therapist_id} person={therapist} size="lg" />
                    <div className="min-w-0 flex-1">
                      <p className="text-lg font-bold">{fullName(therapist)}</p>
                      <p className="flex items-center gap-1.5 text-sm text-ink-soft">
                        <UserCog className="size-4" /> {therapist.specialization}
                      </p>
                      <div className="mt-2">
                        <Badge tone={therapist.active ? "green" : "gray"}>{therapist.active ? "Active" : "Inactive"}</Badge>
                      </div>
                    </div>
                    <ActionMenu
                      actions={[
                        { label: "Edit", onSelect: () => setForm({ open: true, record: therapist }) },
                        { label: therapist.active ? "Mark as inactive" : "Mark as active", onSelect: () => void toggleActive(therapist) },
                        { label: "Delete", danger: true, onSelect: () => setDeleting(therapist) },
                      ]}
                    />
                  </div>
                  <ul className="mt-5 space-y-2 text-sm text-[#4d5f62]">
                    <li className="flex items-center gap-2">
                      <BadgeCheck className="size-4 text-brand" /> License {therapist.license_no}
                    </li>
                    <li className="flex items-center gap-2">
                      <Phone className="size-4 text-brand" /> {therapist.phone_number}
                    </li>
                    <li className="flex items-center gap-2">
                      <Mail className="size-4 text-brand" /> {therapist.email}
                    </li>
                    <li className="flex items-center gap-2">
                      <CalendarDays className="size-4 text-brand" /> Since {formatDate(therapist.hire_date)}
                    </li>
                  </ul>
                  <div className="mt-5 flex gap-3 border-t border-line pt-4 text-sm">
                    <span className="flex-1 rounded-xl bg-page px-3 py-2">
                      <strong>{upcoming}</strong> upcoming {upcoming === 1 ? "appointment" : "appointments"}
                    </span>
                    <span className="flex-1 rounded-xl bg-page px-3 py-2">
                      <strong>{activePlans}</strong> active {activePlans === 1 ? "plan" : "plans"}
                    </span>
                  </div>
                </Panel>
              );
            })}
        </div>
      )}

      <TherapistForm open={form.open} record={form.record} onClose={() => setForm({ open: false })} />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete physiotherapist"
        message={`Delete ${fullName(deleting)}? Their appointments, treatment plans, sessions and billing records are deleted too. To keep the history, mark them as inactive instead.`}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await api.delete(`/physiotherapist/${deleting.therapist_id}`);
          await reload();
        }}
      />
    </>
  );
}
