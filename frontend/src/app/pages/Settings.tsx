import { Building2, Check, Clock, DoorOpen, MapPin, Phone, Plus, RefreshCw, Store, Trash2, UserRound } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { api, errorMessage, type ClinicSettings, type Room } from "../../services/api";
import { Button, ConfirmDialog, EmptyState, Field, FormError, IconButton, IconTile, Input, Panel, Select, Textarea } from "../components/common";
import { PageHeader } from "../components/shell";
import { cn } from "../lib/cn";
import { useData } from "../data";
import { userAvatarUri } from "../lib/avatar";
import { WEEKDAYS } from "../lib/format";

type Section = "profile" | "user" | "hours" | "rooms";

const SECTIONS: { value: Section; label: string; icon: typeof Store }[] = [
  { value: "profile", label: "Clinic profile", icon: Store },
  { value: "user", label: "Your profile", icon: UserRound },
  { value: "hours", label: "Opening hours", icon: Clock },
  { value: "rooms", label: "Rooms", icon: DoorOpen },
];

const CURRENCIES = ["USD", "EUR", "PEN", "COP", "MXN", "CLP", "ARS"];

export function Settings({ param }: { param?: string }) {
  const { settings } = useData();
  const [section, setSection] = useState<Section>(SECTIONS.some((s) => s.value === param) ? (param as Section) : "profile");

  return (
    <>
      <PageHeader title="Settings" description="Manage your clinic's information, opening hours and rooms." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <Panel className="self-start p-3">
          {SECTIONS.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => setSection(value)}
              className={cn("flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left font-semibold", section === value ? "bg-mint text-ink" : "text-[#4d5f62] hover:bg-page")}
            >
              <Icon className="size-5 text-brand" />
              {label}
            </button>
          ))}
        </Panel>
        {settings && section === "profile" && <ProfileSection settings={settings} />}
        {settings && section === "user" && <UserSection settings={settings} />}
        {settings && section === "hours" && <HoursSection settings={settings} />}
        {section === "rooms" && <RoomsSection />}
      </div>
    </>
  );
}

/** Editable copy of the settings with save/cancel, shared by the profile and hours sections. */
function useSettingsDraft(settings: ClinicSettings) {
  const { reload } = useData();
  const [draft, setDraft] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => setDraft(settings), [settings]);

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await api.put("/settings", draft);
      await reload("settings");
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (caught) {
      setError(errorMessage(caught, "Could not save the settings."));
    } finally {
      setSaving(false);
    }
  };
  const set = (key: keyof ClinicSettings) => (event: { target: { value: string } }) => setDraft((d) => ({ ...d, [key]: event.target.value }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);
  return { draft, setDraft, set, save, saving, error, saved, dirty, reset: () => setDraft(settings) };
}

function SectionShell({
  icon,
  title,
  description,
  actions,
  children,
}: {
  icon: typeof Store;
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Panel className="p-5 sm:p-6">
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <IconTile icon={icon} className="size-14 rounded-2xl" />
        <div className="flex-1">
          <h2 className="text-2xl font-bold">{title}</h2>
          <p className="text-[#4d5f62]">{description}</p>
        </div>
        {actions}
      </div>
      {children}
    </Panel>
  );
}

function SaveActions({ dirty, saving, saved, onSave, onCancel }: { dirty: boolean; saving: boolean; saved: boolean; onSave: () => void; onCancel: () => void }) {
  return (
    <div className="flex gap-2">
      <Button variant="secondary" disabled={!dirty} onClick={onCancel}>
        Cancel
      </Button>
      <Button icon={Check} loading={saving} disabled={!dirty && !saved} onClick={onSave}>
        {saved ? "Saved" : "Save changes"}
      </Button>
    </div>
  );
}

function ProfileSection({ settings }: { settings: ClinicSettings }) {
  const s = useSettingsDraft(settings);
  return (
    <SectionShell
      icon={Store}
      title="Clinic profile"
      description="General and contact information of your clinic."
      actions={<SaveActions dirty={s.dirty} saving={s.saving} saved={s.saved} onSave={s.save} onCancel={s.reset} />}
    >
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[1.3fr_minmax(0,1fr)]">
        <div className="rounded-2xl border border-line p-5">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-bold">
            <Building2 className="size-5 text-brand" /> General information
          </h3>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
            <Field label="Clinic name" required>
              <Input value={s.draft.clinic_name} onChange={s.set("clinic_name")} maxLength={60} />
            </Field>
            <Field label="Main specialty">
              <Input value={s.draft.specialty} onChange={s.set("specialty")} maxLength={60} />
            </Field>
            <Field label="Tax ID">
              <Input value={s.draft.tax_id} onChange={s.set("tax_id")} maxLength={20} />
            </Field>
            <Field label="Currency">
              <Select value={s.draft.currency} onChange={s.set("currency")}>
                {[...new Set([...CURRENCIES, s.draft.currency])].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Description (optional)" className="mt-4" hint={`${s.draft.description.length} / 250`}>
            <Textarea value={s.draft.description} onChange={s.set("description")} maxLength={250} />
          </Field>
        </div>
        <div className="space-y-6">
          <div className="rounded-2xl border border-line p-5">
            <h3 className="mb-4 flex items-center gap-2 text-lg font-bold">
              <MapPin className="size-5 text-brand" /> Address
            </h3>
            <div className="space-y-4">
              <Field label="Street address">
                <Input value={s.draft.address} onChange={s.set("address")} maxLength={80} />
              </Field>
              <Field label="City">
                <Input value={s.draft.city} onChange={s.set("city")} maxLength={40} />
              </Field>
            </div>
          </div>
          <div className="rounded-2xl border border-line p-5">
            <h3 className="mb-4 flex items-center gap-2 text-lg font-bold">
              <Phone className="size-5 text-brand" /> Contact
            </h3>
            <div className="space-y-4">
              <Field label="Phone">
                <Input value={s.draft.phone} onChange={s.set("phone")} maxLength={20} inputMode="tel" />
              </Field>
              <Field label="Email">
                <Input type="email" value={s.draft.email} onChange={s.set("email")} maxLength={60} />
              </Field>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-4">
        <FormError message={s.error} />
      </div>
    </SectionShell>
  );
}

function UserSection({ settings }: { settings: ClinicSettings }) {
  const { therapists } = useData();
  const s = useSettingsDraft(settings);
  return (
    <SectionShell
      icon={UserRound}
      title="Your profile"
      description="Name, role and avatar shown in the top bar and on the home screen."
      actions={<SaveActions dirty={s.dirty} saving={s.saving} saved={s.saved} onSave={s.save} onCancel={s.reset} />}
    >
      <div className="flex max-w-2xl flex-col gap-6 sm:flex-row sm:items-start">
        <div className="flex flex-col items-center gap-3">
          <img src={userAvatarUri(s.draft, therapists)} alt="" className="size-28 rounded-full" />
          <Button
            variant="secondary"
            icon={RefreshCw}
            onClick={() => s.setDraft((d) => ({ ...d, user_avatar: Math.random().toString(36).slice(2, 10) }))}
          >
            New avatar
          </Button>
        </div>
        <div className="grid flex-1 grid-cols-[minmax(0,1fr)] gap-4">
          <Field label="Name" required>
            <Input value={s.draft.user_name} onChange={s.set("user_name")} maxLength={60} />
          </Field>
          <Field label="Role">
            <Input value={s.draft.user_role} onChange={s.set("user_role")} maxLength={40} placeholder="Physiotherapist, Front desk..." />
          </Field>
          <p className="text-sm text-ink-soft">There are no user accounts: this profile is shared by everyone using this clinic.</p>
          <FormError message={s.error} />
        </div>
      </div>
    </SectionShell>
  );
}

function HoursSection({ settings }: { settings: ClinicSettings }) {
  const s = useSettingsDraft(settings);
  const days = new Set(s.draft.working_days.split(",").filter(Boolean).map(Number));
  const toggleDay = (day: number) => {
    const next = new Set(days);
    if (next.has(day)) next.delete(day);
    else next.add(day);
    s.setDraft((d) => ({ ...d, working_days: [...next].sort().join(",") }));
  };
  const hourOptions = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i).map((h) => (
      <option key={h} value={h}>
        {String(h).padStart(2, "0")}:00
      </option>
    ));

  return (
    <SectionShell
      icon={Clock}
      title="Opening hours"
      description="Automatic scheduling books treatment-plan appointments only on these days and hours."
      actions={<SaveActions dirty={s.dirty} saving={s.saving} saved={s.saved} onSave={s.save} onCancel={s.reset} />}
    >
      <div className="max-w-2xl space-y-6">
        <div>
          <p className="mb-3 text-sm font-semibold">Working days</p>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((label, day) => (
              <button
                key={label}
                type="button"
                onClick={() => toggleDay(day)}
                className={cn("w-16 rounded-xl border py-2.5 text-sm font-bold", days.has(day) ? "border-brand bg-brand text-white" : "border-line bg-white text-ink-soft hover:bg-mint")}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
          <Field label="Opens at">
            <Select value={s.draft.opening_hour} onChange={(e) => s.setDraft((d) => ({ ...d, opening_hour: Number(e.target.value) }))}>
              {hourOptions(5, 22)}
            </Select>
          </Field>
          <Field label="Closes at" hint="The last appointment starts one hour before closing.">
            <Select value={s.draft.closing_hour} onChange={(e) => s.setDraft((d) => ({ ...d, closing_hour: Number(e.target.value) }))}>
              {hourOptions(6, 23)}
            </Select>
          </Field>
        </div>
        <FormError message={days.size === 0 ? "Select at least one working day." : s.error} />
      </div>
    </SectionShell>
  );
}

function RoomsSection() {
  const { rooms, reload } = useData();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Room | null>(null);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await action();
      await reload("rooms");
    } catch (caught) {
      setError(errorMessage(caught, "Could not save the room."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionShell icon={DoorOpen} title="Rooms" description="Treatment rooms that appointments can be assigned to.">
      <form
        className="mb-5 flex max-w-xl gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim()) void run(() => api.post("/room", { name: name.trim() })).then(() => setName(""));
        }}
      >
        <Input placeholder="New room name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        <Button icon={Plus} type="submit" loading={busy} disabled={!name.trim()}>
          Add room
        </Button>
      </form>
      <FormError message={error} />
      {rooms.length === 0 ? (
        <EmptyState>No rooms yet.</EmptyState>
      ) : (
        <ul className="mt-3 max-w-xl divide-y divide-line rounded-2xl border border-line">
          {rooms.map((room) => (
            <li key={room.room_id} className="flex items-center gap-3 px-4 py-3">
              <DoorOpen className="size-5 text-brand" />
              <span className={cn("flex-1 font-semibold", !room.active && "text-ink-soft line-through")}>{room.name}</span>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-[#146f66]" checked={room.active} onChange={() => void run(() => api.put(`/room/${room.room_id}`, { active: !room.active }))} />
                Available
              </label>
              <IconButton icon={Trash2} label={`Delete ${room.name}`} onClick={() => setDeleting(room)} />
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={deleting !== null}
        title="Delete room"
        message={`Delete ${deleting?.name ?? "this room"}? Its appointments are kept without a room.`}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await api.delete(`/room/${deleting.room_id}`);
          await reload("rooms", "appointments");
        }}
      />
    </SectionShell>
  );
}
