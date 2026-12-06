import { ArrowRight, Bell, CalendarClock, CalendarDays, ChevronLeft, ChevronRight, DoorOpen, Filter, Plus, User, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { api, type Appointment, type WaitlistEntry } from "../../services/api";
import { ActionMenu, Avatar, Button, ConfirmDialog, EmptyState, IconButton, IconTile, LinkButton, Panel, PanelHeader, Segmented, Select } from "../components/common";
import { AppointmentForm, WaitlistForm, type AppointmentDefaults } from "../components/forms";
import { PageHeader, useReminders, type Navigation } from "../components/shell";
import { PriorityBadge } from "../components/status";
import { cn } from "../lib/cn";
import { useData } from "../data";
import {
  WEEKDAYS,
  addDays,
  formatTime,
  fullName,
  initials,
  parseDate,
  relativeDay,
  shortName,
  sortAppointments,
  startOfWeek,
  therapistColor,
  toISODate,
  todayISO,
} from "../lib/format";

type Mode = "day" | "week" | "month";
const HOUR_HEIGHT = 64;

function rangeLabel(mode: Mode, anchor: Date) {
  if (mode === "day") return anchor.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  if (mode === "month") return anchor.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const start = startOfWeek(anchor);
  const end = addDays(start, 6);
  const sameMonth = start.getMonth() === end.getMonth();
  return `${start.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${end.toLocaleDateString("en-US", sameMonth ? { day: "numeric", year: "numeric" } : { month: "short", day: "numeric", year: "numeric" })}`;
}

interface Column {
  key: string;
  date: string;
  title: string;
  subtitle: string;
  therapistId?: number;
  highlight: boolean;
}

export function Agenda({ param, onNavigate }: { param?: string; onNavigate: (nav: Navigation) => void }) {
  const { appointments, patients, therapists, rooms, plans, waitlist, settings, reload } = useData();
  const [mode, setMode] = useState<Mode>(param ? "day" : "week");
  const [anchor, setAnchor] = useState(() => (param ? parseDate(param) : new Date()));
  const [therapistFilter, setTherapistFilter] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [creating, setCreating] = useState<AppointmentDefaults | null>(null);
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [removing, setRemoving] = useState<WaitlistEntry | null>(null);
  const [allReminders, setAllReminders] = useState(false);
  const reminders = useReminders();
  const today = todayISO();

  const visible = useMemo(
    () =>
      appointments.filter(
        (a) => (!therapistFilter || a.therapist_id === Number(therapistFilter)) && (!roomFilter || a.room_id === Number(roomFilter)),
      ),
    [appointments, therapistFilter, roomFilter],
  );

  const opening = settings?.opening_hour ?? 9;
  const closing = settings?.closing_hour ?? 18;
  // Show the opening hours, extended if some appointment falls outside them.
  const firstHour = Math.min(opening, ...visible.map((a) => Number(a.app_time.slice(0, 2))));
  const lastHour = Math.max(closing, ...visible.map((a) => Number(a.app_time.slice(0, 2)) + 1));
  const hours = Array.from({ length: lastHour - firstHour }, (_, i) => firstHour + i);

  const shift = (direction: number) =>
    setAnchor((d) =>
      mode === "day" ? addDays(d, direction) : mode === "week" ? addDays(d, 7 * direction) : new Date(d.getFullYear(), d.getMonth() + direction, 1),
    );

  const shownTherapists = therapists.filter((t) => (therapistFilter ? t.therapist_id === Number(therapistFilter) : t.active));
  const columns: Column[] =
    mode === "day"
      ? shownTherapists.map((t) => ({ key: `t${t.therapist_id}`, date: toISODate(anchor), title: shortName(t), subtitle: t.specialization, therapistId: t.therapist_id, highlight: false }))
      : Array.from({ length: 7 }, (_, i) => {
          const day = addDays(startOfWeek(anchor), i);
          const iso = toISODate(day);
          return { key: iso, date: iso, title: WEEKDAYS[i], subtitle: day.toLocaleDateString("en-US", { month: "short", day: "numeric" }), highlight: iso === today };
        });

  const patientName = (id: number) => fullName(patients.find((p) => p.patient_id === id));
  const roomName = (id: number | null) => rooms.find((r) => r.room_id === id)?.name;

  const removeFromWaitlist = async (entry: WaitlistEntry) => {
    await api.delete(`/waitlist/${entry.entry_id}`);
    await reload("waitlist");
  };

  return (
    <>
      <PageHeader title="Agenda" description="Plan and manage appointments, therapists and rooms." />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 2xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <Panel className="flex flex-wrap items-center gap-3 p-3">
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: "day", label: "Day", icon: CalendarDays },
                { value: "week", label: "Week", icon: CalendarDays },
                { value: "month", label: "Month", icon: CalendarDays },
              ]}
            />
            <div className="flex items-center gap-1 rounded-xl border border-line px-1 py-1">
              <IconButton icon={ChevronLeft} label="Previous" onClick={() => shift(-1)} />
              <span className="min-w-52 text-center font-bold">{rangeLabel(mode, anchor)}</span>
              <IconButton icon={ChevronRight} label="Next" onClick={() => shift(1)} />
            </div>
            <Button variant="secondary" icon={CalendarDays} onClick={() => setAnchor(new Date())}>
              Today
            </Button>
            <Button icon={Plus} className="ml-auto" onClick={() => setCreating({ app_date: mode === "day" ? toISODate(anchor) : today })}>
              New appointment
            </Button>
          </Panel>

          <Panel className="flex flex-wrap items-center gap-3 p-3">
            <span className="flex items-center gap-2 pl-2 text-sm font-bold">
              <User className="size-4 text-brand" /> Physiotherapist
            </span>
            <Select className="w-auto min-w-48 py-2" value={therapistFilter} onChange={(e) => setTherapistFilter(e.target.value)}>
              <option value="">All physiotherapists</option>
              {therapists.map((t) => (
                <option key={t.therapist_id} value={t.therapist_id}>
                  {fullName(t)}
                </option>
              ))}
            </Select>
            <span className="flex items-center gap-2 pl-2 text-sm font-bold">
              <DoorOpen className="size-4 text-brand" /> Room
            </span>
            <Select className="w-auto min-w-40 py-2" value={roomFilter} onChange={(e) => setRoomFilter(e.target.value)}>
              <option value="">All rooms</option>
              {rooms.map((r) => (
                <option key={r.room_id} value={r.room_id}>
                  {r.name}
                </option>
              ))}
            </Select>
            {(therapistFilter || roomFilter) && (
              <Button
                variant="ghost"
                icon={Filter}
                className="bg-mint py-2"
                onClick={() => {
                  setTherapistFilter("");
                  setRoomFilter("");
                }}
              >
                Clear filters
              </Button>
            )}
          </Panel>

          <Panel className="overflow-hidden">
            {mode === "month" ? (
              <MonthGrid
                anchor={anchor}
                appointments={visible}
                patientName={patientName}
                colorOf={(id) => therapistColor(therapists, id)}
                onOpenDay={(iso) => {
                  setAnchor(parseDate(iso));
                  setMode("day");
                }}
              />
            ) : columns.length === 0 ? (
              <EmptyState>No active physiotherapists. Add one in Staff.</EmptyState>
            ) : (
              <div className="overflow-x-auto">
                <div className="min-w-[760px]">
                  <div className="grid border-b border-line" style={{ gridTemplateColumns: `72px repeat(${columns.length}, minmax(0, 1fr))` }}>
                    <div className="px-3 py-3 text-sm font-bold">Time</div>
                    {columns.map((column) => (
                      <div key={column.key} className="p-1.5">
                        <div className={cn("rounded-xl py-1.5 text-center", column.highlight && "bg-brand text-white")}>
                          <p className="font-bold">{column.title}</p>
                          <p className={cn("text-xs", column.highlight ? "text-white/85" : "text-ink-soft")}>{column.subtitle}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="relative grid" style={{ gridTemplateColumns: `72px repeat(${columns.length}, minmax(0, 1fr))` }}>
                    <div>
                      {hours.map((hour) => (
                        <div key={hour} className="border-b border-line px-3 pt-1 text-sm font-semibold text-ink-soft" style={{ height: HOUR_HEIGHT }}>
                          {String(hour).padStart(2, "0")}:00
                        </div>
                      ))}
                    </div>
                    {columns.map((column) => {
                      const items = visible
                        .filter((a) => a.app_date === column.date && (column.therapistId === undefined || a.therapist_id === column.therapistId))
                        .sort(sortAppointments);
                      return (
                        <div key={column.key} className={cn("relative border-l border-line", column.highlight && "bg-[#f1f9f7]")}>
                          {hours.map((hour) => (
                            <button
                              key={hour}
                              type="button"
                              aria-label={`New appointment at ${hour}:00`}
                              className="block w-full border-b border-line hover:bg-mint/60"
                              style={{ height: HOUR_HEIGHT }}
                              onClick={() => setCreating({ app_date: column.date, app_time: `${String(hour).padStart(2, "0")}:00`, therapist_id: column.therapistId })}
                            />
                          ))}
                          {items.map((a) => {
                            const [h, m] = a.app_time.split(":").map(Number);
                            const sameSlot = items.filter((other) => other.app_time.slice(0, 2) === a.app_time.slice(0, 2));
                            const index = sameSlot.indexOf(a);
                            const color = therapistColor(therapists, a.therapist_id);
                            const plan = plans.find((p) => p.plan_id === a.plan_id);
                            const therapist = therapists.find((t) => t.therapist_id === a.therapist_id);
                            const faded = a.app_status === "cancelled";
                            return (
                              <button
                                key={a.appointment_id}
                                type="button"
                                onClick={() => setEditing(a)}
                                title={`${patientName(a.patient_id)} · ${formatTime(a.app_time)} · ${a.app_status}`}
                                className={cn(
                                  "absolute overflow-hidden rounded-lg border-l-4 px-2 py-1 text-left text-xs shadow-sm transition hover:shadow-md",
                                  color.bg,
                                  color.border,
                                  faded && "opacity-50 line-through",
                                )}
                                style={{
                                  top: (h - firstHour + m / 60) * HOUR_HEIGHT + 2,
                                  height: HOUR_HEIGHT - 6,
                                  left: `calc(${(index / sameSlot.length) * 100}% + 3px)`,
                                  width: `calc(${100 / sameSlot.length}% - 6px)`,
                                }}
                              >
                                <span className="flex items-center gap-1 font-bold text-ink">
                                  {a.app_status === "no-show" && <span className="size-1.5 shrink-0 rounded-full bg-[#c24141]" />}
                                  <span className="truncate">{patientName(a.patient_id)}</span>
                                </span>
                                <span className="block truncate text-[11px] text-[#4d5f62]">{plan?.diagnosis ?? a.notes}</span>
                                <span className="block truncate text-[11px] text-ink-soft">
                                  {initials(therapist)}
                                  {roomName(a.room_id) && ` · ${roomName(a.room_id)}`}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-5 py-3 text-xs text-ink-soft">
              <span className="font-bold text-ink">Legend:</span>
              {therapists.map((t) => (
                <span key={t.therapist_id} className="flex items-center gap-1.5">
                  <span className={cn("size-3 rounded", therapistColor(therapists, t.therapist_id).dot)} />
                  {initials(t)}: {fullName(t)}
                </span>
              ))}
              <span className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-[#c24141]" /> No-show
              </span>
              <span className="line-through">Cancelled</span>
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel>
            <PanelHeader
              icon={Bell}
              title="Upcoming reminders"
              action={
                reminders.length > 3 && (
                  <LinkButton onClick={() => setAllReminders((v) => !v)}>
                    <span className="inline-flex items-center gap-1">
                      {allReminders ? "Show less" : "View all"} <ArrowRight className="size-4" />
                    </span>
                  </LinkButton>
                )
              }
            />
            {reminders.length === 0 ? (
              <EmptyState>Nothing scheduled in the next 3 days.</EmptyState>
            ) : (
              <ul className="divide-y divide-line px-5 pb-3">
                {(allReminders ? reminders : reminders.slice(0, 3)).map((a) => (
                  <li key={a.appointment_id}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 py-3 text-left"
                      onClick={() => {
                        setAnchor(parseDate(a.app_date));
                        setMode("day");
                      }}
                    >
                      <IconTile icon={a.plan_id ? CalendarClock : CalendarDays} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{a.plan_id ? "Treatment follow-up" : a.notes}</span>
                        <span className="block truncate text-sm text-ink-soft">
                          {patientName(a.patient_id)} – {formatTime(a.app_time)}
                        </span>
                      </span>
                      <span className="rounded-full bg-mint px-2.5 py-1 text-xs font-bold text-brand">{relativeDay(a.app_date)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <PanelHeader
              icon={Users}
              title="Waitlist"
              count={waitlist.length}
              action={<IconButton icon={Plus} label="Add to waitlist" className="bg-mint text-brand" onClick={() => setWaitlistOpen(true)} />}
            />
            {waitlist.length === 0 ? (
              <EmptyState>Nobody is waiting.</EmptyState>
            ) : (
              <ul className="divide-y divide-line px-5 pb-3">
                {waitlist.map((entry) => {
                  const patient = patients.find((p) => p.patient_id === entry.patient_id);
                  return (
                    <li key={entry.entry_id} className="flex items-center gap-3 py-3">
                      <Avatar text={initials(patient)} seed={entry.patient_id} person={patient} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{entry.patient_name}</span>
                        <span className="block truncate text-sm text-ink-soft">{entry.reason}</span>
                      </span>
                      <PriorityBadge priority={entry.priority} />
                      <ActionMenu
                        actions={[
                          { label: "Schedule appointment", onSelect: () => setCreating({ patient_id: entry.patient_id, app_date: today }) },
                          { label: "Patient profile", onSelect: () => onNavigate({ view: "patients", param: String(entry.patient_id) }) },
                          { label: "Remove", danger: true, onSelect: () => setRemoving(entry) },
                        ]}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <AppointmentForm open={creating !== null} defaults={creating ?? undefined} onClose={() => setCreating(null)} />
      <AppointmentForm open={editing !== null} record={editing} onClose={() => setEditing(null)} />
      <WaitlistForm open={waitlistOpen} onClose={() => setWaitlistOpen(false)} />
      <ConfirmDialog
        open={removing !== null}
        title="Remove from waitlist"
        message={`Remove ${removing?.patient_name ?? ""} from the waitlist?`}
        confirmLabel="Remove"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (removing) await removeFromWaitlist(removing);
        }}
      />
    </>
  );
}

function MonthGrid({
  anchor,
  appointments,
  patientName,
  colorOf,
  onOpenDay,
}: {
  anchor: Date;
  appointments: Appointment[];
  patientName: (id: number) => string;
  colorOf: (therapistId: number) => { dot: string };
  onOpenDay: (iso: string) => void;
}) {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const start = startOfWeek(first);
  const today = todayISO();
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));

  return (
    <div>
      <div className="grid grid-cols-7 border-b border-line">
        {WEEKDAYS.map((day) => (
          <div key={day} className="py-3 text-center text-sm font-bold">
            {day}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((day) => {
          const iso = toISODate(day);
          const items = appointments.filter((a) => a.app_date === iso && a.app_status !== "cancelled").sort(sortAppointments);
          const inMonth = day.getMonth() === anchor.getMonth();
          return (
            <button
              key={iso}
              type="button"
              onClick={() => onOpenDay(iso)}
              className={cn("min-h-28 border-r border-b border-line p-2 text-left align-top hover:bg-mint/50", !inMonth && "bg-[#f8fbfb] text-ink-soft")}
            >
              <span className={cn("inline-flex size-7 items-center justify-center rounded-full text-sm font-bold", iso === today && "bg-brand text-white")}>{day.getDate()}</span>
              <span className="mt-1 block space-y-0.5">
                {items.slice(0, 3).map((a) => (
                  <span key={a.appointment_id} className="flex items-center gap-1 truncate text-[11px]">
                    <span className={cn("size-1.5 shrink-0 rounded-full", colorOf(a.therapist_id).dot)} />
                    {formatTime(a.app_time)} {patientName(a.patient_id)}
                  </span>
                ))}
                {items.length > 3 && <span className="block text-[11px] font-semibold text-brand">+{items.length - 3} more</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
