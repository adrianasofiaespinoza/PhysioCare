import {
  BarChart3,
  Bell,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  CreditCard,
  Home,
  Layers,
  Menu,
  Activity,
  Search,
  Settings,
  User,
  UserCog,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useData } from "../data";
import { userAvatar } from "../lib/avatar";
import { formatTime, fullName, relativeDay, sortAppointments, todayISO, addDays, toISODate } from "../lib/format";
import { Avatar } from "./common";
import { cn } from "../lib/cn";

export type View = "home" | "patients" | "agenda" | "treatments" | "sessions" | "billing" | "reports" | "staff" | "settings";

export interface Navigation {
  view: View;
  /** Optional record to open in the target view (a patient id, an appointment date...). */
  param?: string;
}

const NAV_ITEMS: { view: View; label: string; icon: LucideIcon }[] = [
  { view: "home", label: "Home", icon: Home },
  { view: "patients", label: "Patients", icon: User },
  { view: "agenda", label: "Agenda", icon: CalendarDays },
  { view: "treatments", label: "Treatments", icon: Layers },
  { view: "sessions", label: "Sessions", icon: Activity },
  { view: "billing", label: "Billing", icon: CreditCard },
  { view: "reports", label: "Reports", icon: BarChart3 },
  { view: "staff", label: "Staff", icon: UserCog },
  { view: "settings", label: "Settings", icon: Settings },
];

export const REPO_URL = "https://github.com/adrianasofiaespinoza/PhysioCare";

export function Logo() {
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 40 48" className="h-11 w-9 shrink-0" aria-hidden>
        <circle cx="27" cy="7" r="4.5" fill="#ffffff" />
        <path d="M24 14c-9 3-16 13-17 25 3-9 9-16 17-19-4 6-7 13-7 22 4-12 10-21 18-26-3-1-7-2-11-2z" fill="#9fe3d6" />
        <path d="M7 39c1-12 8-22 17-25 2 1 4 2 6 4-9 3-17 11-23 21z" fill="#ffffff" opacity="0.9" />
      </svg>
      <div className="leading-tight">
        <p className="text-[22px] font-extrabold tracking-tight text-white">PhysioCare</p>
        <p className="text-xs font-semibold text-[#bfe7df]">Physiotherapy Management</p>
      </div>
    </div>
  );
}

function SidebarWave() {
  return (
    // Sits below the menu and shrinks (down to nothing) on short screens instead of covering the items.
    <div className="pointer-events-none -mx-4 mt-auto h-44 min-h-0 shrink" aria-hidden>
      <svg viewBox="0 0 260 200" preserveAspectRatio="none" className="size-full">
        <path d="M0 90 C70 40 150 130 260 60 L260 200 L0 200 Z" fill="#1b7d78" opacity="0.55" />
        <path d="M0 140 C80 95 170 170 260 110 L260 200 L0 200 Z" fill="#5fc9b8" opacity="0.6" />
      </svg>
    </div>
  );
}

function Sidebar({ view, onNavigate, onClose }: { view: View; onNavigate: (nav: Navigation) => void; onClose?: () => void }) {
  return (
    <aside className="relative flex h-full w-64 flex-col overflow-x-hidden overflow-y-auto bg-gradient-to-b from-[#125a5f] to-[#0c4a4f] px-4 pt-7">
      <div className="flex shrink-0 items-center justify-between px-2">
        <Logo />
        {onClose && (
          <button type="button" aria-label="Close menu" onClick={onClose} className="text-white/80 hover:text-white">
            <X className="size-5" />
          </button>
        )}
      </div>
      <nav className="relative z-10 mt-10 shrink-0 space-y-1.5 pb-4">
        {NAV_ITEMS.map(({ view: itemView, label, icon: Icon }) => (
          <button
            key={itemView}
            type="button"
            onClick={() => onNavigate({ view: itemView })}
            className={cn(
              "flex w-full items-center gap-4 rounded-xl px-4 py-3 text-[15px] font-semibold transition-colors",
              itemView === view ? "bg-[#2a9d8f] text-white shadow-sm" : "text-[#d6efea] hover:bg-white/10",
            )}
          >
            <Icon className="size-5" strokeWidth={2} />
            {label}
          </button>
        ))}
      </nav>
      <SidebarWave />
    </aside>
  );
}

function GlobalSearch({ onNavigate }: { onNavigate: (nav: Navigation) => void }) {
  const { patients, plans } = useData();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const byPatient = patients
      .filter((p) => fullName(p).toLowerCase().includes(q))
      .map((p) => ({ key: `p${p.patient_id}`, title: fullName(p), subtitle: "Patient", nav: { view: "patients" as View, param: String(p.patient_id) } }));
    const byPlan = plans
      .filter((plan) => plan.diagnosis.toLowerCase().includes(q))
      .map((plan) => ({
        key: `t${plan.plan_id}`,
        title: plan.diagnosis,
        subtitle: `Treatment · ${fullName(patients.find((p) => p.patient_id === plan.patient_id))}`,
        nav: { view: "treatments" as View },
      }));
    return [...byPatient, ...byPlan].slice(0, 8);
  }, [query, patients, plans]);

  return (
    <div className="relative w-full max-w-xl">
      <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-soft" />
      <input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Search patient or treatment..."
        className="w-full rounded-2xl border border-line bg-white py-3 pr-4 pl-12 text-[15px] shadow-[0_1px_3px_rgba(16,70,70,0.06)] outline-none focus:border-brand"
      />
      {open && query.trim().length >= 2 && (
        <div className="absolute z-30 mt-2 w-full overflow-hidden rounded-xl border border-line bg-white shadow-lg">
          {results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-ink-soft">No results</p>
          ) : (
            results.map((result) => (
              <button
                key={result.key}
                type="button"
                onMouseDown={() => {
                  onNavigate(result.nav);
                  setQuery("");
                }}
                className="block w-full px-4 py-2.5 text-left hover:bg-mint"
              >
                <span className="block text-sm font-semibold text-ink">{result.title}</span>
                <span className="block text-xs text-ink-soft">{result.subtitle}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

/** Scheduled appointments in the next three days, shown in the bell and on the agenda. */
export function useReminders() {
  const { appointments } = useData();
  return useMemo(() => {
    const from = todayISO();
    const to = toISODate(addDays(new Date(), 3));
    return appointments
      .filter((a) => a.app_status === "scheduled" && a.app_date >= from && a.app_date <= to)
      .sort(sortAppointments);
  }, [appointments]);
}

function Notifications({ onNavigate }: { onNavigate: (nav: Navigation) => void }) {
  const { patients } = useData();
  const reminders = useReminders();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label="Upcoming appointments"
        onClick={() => setOpen((v) => !v)}
        className="relative inline-flex size-12 items-center justify-center rounded-full bg-white text-ink shadow-[0_1px_3px_rgba(16,70,70,0.08)] hover:text-brand"
      >
        <Bell className="size-[22px]" />
        {reminders.length > 0 && <span className="absolute top-2.5 right-3 size-2.5 rounded-full bg-[#2a9d8f] ring-2 ring-white" />}
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-80 overflow-hidden rounded-xl border border-line bg-white shadow-lg">
          <p className="border-b border-line px-4 py-3 text-sm font-bold">Next 3 days ({reminders.length})</p>
          <div className="max-h-80 overflow-y-auto">
            {reminders.length === 0 && <p className="px-4 py-4 text-sm text-ink-soft">No upcoming appointments.</p>}
            {reminders.slice(0, 10).map((a) => (
              <button
                key={a.appointment_id}
                type="button"
                onClick={() => {
                  setOpen(false);
                  onNavigate({ view: "agenda", param: a.app_date });
                }}
                className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-mint"
              >
                <span>
                  <span className="block text-sm font-semibold">{fullName(patients.find((p) => p.patient_id === a.patient_id))}</span>
                  <span className="block text-xs text-ink-soft">{a.notes}</span>
                </span>
                <span className="text-right text-xs font-semibold text-brand">
                  {relativeDay(a.app_date)}
                  <br />
                  {formatTime(a.app_time)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Topbar({ onNavigate, onMenu }: { onNavigate: (nav: Navigation) => void; onMenu: () => void }) {
  const { settings, therapists } = useData();
  const userName = settings?.user_name ?? "";
  return (
    <header className="flex items-center gap-4 px-4 pt-5 pb-2 sm:px-8">
      <button type="button" aria-label="Open menu" onClick={onMenu} className="text-ink lg:hidden">
        <Menu className="size-6" />
      </button>
      <GlobalSearch onNavigate={onNavigate} />
      <div className="ml-auto flex items-center gap-3">
        <Notifications onNavigate={onNavigate} />
        <a
          href={`${REPO_URL}#readme`}
          target="_blank"
          rel="noreferrer"
          aria-label="Help"
          className="hidden size-12 items-center justify-center rounded-full bg-white text-ink shadow-[0_1px_3px_rgba(16,70,70,0.08)] hover:text-brand sm:inline-flex"
        >
          <CircleHelp className="size-[22px]" />
        </a>
        <button
          type="button"
          onClick={() => onNavigate({ view: "settings", param: "user" })}
          title="Edit your profile"
          className="ml-2 hidden items-center gap-3 border-l border-line pl-5 text-left md:flex"
        >
          <Avatar text={userName.slice(0, 2).toUpperCase()} {...(settings ? userAvatar(settings, therapists) : {})} size="lg" />
          <span className="leading-tight">
            <span className="block font-bold">{userName}</span>
            <span className="block text-sm text-ink-soft">{settings?.user_role}</span>
          </span>
          <ChevronDown className="size-4 text-ink-soft" />
        </button>
      </div>
    </header>
  );
}

export function Layout({ view, onNavigate, children }: { view: View; onNavigate: (nav: Navigation) => void; children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { error } = useData();
  const navigate = (nav: Navigation) => {
    setMobileOpen(false);
    onNavigate(nav);
  };

  return (
    <div className="flex h-screen overflow-hidden">
      <div className="hidden lg:block">
        <Sidebar view={view} onNavigate={navigate} />
      </div>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <Sidebar view={view} onNavigate={navigate} onClose={() => setMobileOpen(false)} />
          <button type="button" aria-label="Close menu" className="flex-1 bg-black/30" onClick={() => setMobileOpen(false)} />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        <Topbar onNavigate={navigate} onMenu={() => setMobileOpen(true)} />
        {error && (
          <p className="mx-4 mt-3 rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#a33131] sm:mx-8">
            {error} The demo may be waking up; try again in a moment.
          </p>
        )}
        <main className="@container flex-1 px-4 pt-4 pb-10 sm:px-8">{children}</main>
      </div>
    </div>
  );
}

/** Banner at the top of each screen: title, one-line description and actions. */
export function PageHeader({ title, description, actions, plain }: { title: string; description: string; actions?: ReactNode; plain?: boolean }) {
  return (
    <div
      className={cn(
        "relative mb-6 flex flex-col gap-4 overflow-hidden rounded-3xl px-6 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-8",
        plain ? "" : "bg-gradient-to-r from-[#dff0ee] via-[#e8f5f3] to-[#d5efea]",
      )}
    >
      {!plain && (
        <svg viewBox="0 0 400 120" preserveAspectRatio="none" className="pointer-events-none absolute right-0 bottom-0 h-full w-1/2" aria-hidden>
          <path d="M120 120 C200 40 300 20 400 30 L400 120 Z" fill="#bfe5dd" opacity="0.55" />
          <path d="M220 120 C280 70 340 60 400 70 L400 120 Z" fill="#9fd8cc" opacity="0.45" />
        </svg>
      )}
      <div className="relative">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-[34px]">{title}</h1>
        <p className="mt-1 text-[15px] text-[#4d5f62]">{description}</p>
      </div>
      {actions && <div className="relative flex flex-wrap items-center gap-3">{actions}</div>}
    </div>
  );
}
