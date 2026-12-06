import { ArrowDown, ArrowUp, BarChart3, CalendarDays, Coins, Download, Heart, Layers, TrendingUp, User, Users } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, errorMessage, type ReportSummary } from "../../services/api";
import { Avatar, Badge, Button, EmptyState, Input, Panel, PanelHeader, ProgressBar, Select } from "../components/common";
import { PageHeader } from "../components/shell";
import { cn } from "../lib/cn";
import { useData } from "../data";
import { change, formatDate, money, percent, toISODate } from "../lib/format";

type Preset = "this-month" | "last-month" | "last-3" | "this-year" | "custom";

function presetRange(preset: Preset): [string, string] {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (preset) {
    case "last-month":
      return [toISODate(new Date(y, m - 1, 1)), toISODate(new Date(y, m, 0))];
    case "last-3":
      return [toISODate(new Date(y, m - 2, 1)), toISODate(new Date(y, m + 1, 0))];
    case "this-year":
      return [toISODate(new Date(y, 0, 1)), toISODate(new Date(y, 11, 31))];
    default:
      return [toISODate(new Date(y, m, 1)), toISODate(new Date(y, m + 1, 0))];
  }
}

const monthLabel = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "short", year: "numeric" });
};

function downloadCsv(report: ReportSummary) {
  const rows: (string | number)[][] = [
    ["PhysioCare report", `${report.start} to ${report.end}`],
    [],
    ["Metric", "Period", "Previous period"],
    ["Patients", report.current.patients, report.previous.patients],
    ["New patients", report.current.new_patients, report.previous.new_patients],
    ["Appointments", report.current.appointments, report.previous.appointments],
    ["Attended", report.current.attended, report.previous.attended],
    ["No-shows", report.current.missed, report.previous.missed],
    ["Attendance rate", report.current.attendance_rate ?? "", report.previous.attendance_rate ?? ""],
    ["Revenue", report.current.revenue, report.previous.revenue],
    [],
    ["Treatment plans completed", report.plans.completed],
    ["Treatment plans ongoing", report.plans.ongoing],
    [],
    ["Therapist", "Attended appointments"],
    ...report.by_therapist.map((t) => [t.name, t.attended]),
    [],
    ["Month", "Patients", "Appointments", "Attended", "Revenue"],
    ...report.months.map((m) => [m.month, m.patients, m.appointments, m.attended, m.revenue]),
  ];
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = `physiocare-report-${report.start}-${report.end}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

export function Reports() {
  const { settings, appointments, billings, patients, plans } = useData();
  const currency = settings?.currency ?? "USD";
  const [preset, setPreset] = useState<Preset>("last-3");
  const [range, setRange] = useState<[string, string]>(() => presetRange("last-3"));
  const [report, setReport] = useState<ReportSummary | null>(null);
  const [error, setError] = useState("");

  // Reload when the range changes or any record changes elsewhere in the app.
  useEffect(() => {
    let cancelled = false;
    api
      .get<ReportSummary>(`/reports/summary?start=${range[0]}&end=${range[1]}`)
      .then((data) => {
        if (!cancelled) {
          setReport(data);
          setError("");
        }
      })
      .catch((caught) => !cancelled && setError(errorMessage(caught, "Could not load the report.")));
    return () => {
      cancelled = true;
    };
  }, [range, appointments, billings, patients, plans]);

  const choosePreset = (value: Preset) => {
    setPreset(value);
    if (value !== "custom") setRange(presetRange(value));
  };

  const current = report?.current;
  const previous = report?.previous;
  const months = report?.months.map((m) => ({ ...m, label: monthLabel(m.month), revenue: Number(m.revenue) })) ?? [];
  const maxTherapist = Math.max(1, ...(report?.by_therapist.map((t) => t.attended) ?? [1]));

  return (
    <>
      <PageHeader
        title="Reports"
        description="Analyze the performance, attendance and results of your physiotherapy clinic."
        actions={
          <>
            <div className="flex flex-wrap items-end gap-2">
              <label className="block">
                <span className="mb-1 block text-sm font-semibold">Date range</span>
                <Select className="min-w-48 bg-white" value={preset} onChange={(e) => choosePreset(e.target.value as Preset)}>
                  <option value="this-month">This month</option>
                  <option value="last-month">Last month</option>
                  <option value="last-3">Last 3 months</option>
                  <option value="this-year">This year</option>
                  <option value="custom">Custom...</option>
                </Select>
              </label>
              {preset === "custom" && (
                <>
                  <Input type="date" className="w-auto" value={range[0]} max={range[1]} onChange={(e) => e.target.value && setRange([e.target.value, range[1]])} />
                  <Input type="date" className="w-auto" value={range[1]} min={range[0]} onChange={(e) => e.target.value && setRange([range[0], e.target.value])} />
                </>
              )}
            </div>
            <Button icon={Download} className="self-end px-5 py-3" disabled={!report} onClick={() => report && downloadCsv(report)}>
              Export CSV
            </Button>
          </>
        }
      />

      {error && <p className="mb-4 rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#a33131]">{error}</p>}
      {report && (
        <p className="-mt-2 mb-4 text-sm text-ink-soft">
          {formatDate(report.start)} – {formatDate(report.end)}, compared with the previous period of the same length.
        </p>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Users} tone="bg-[#e3f3ef] text-brand" label="Total patients" value={current ? String(current.patients) : "—"} delta={current && previous ? change(current.patients, previous.patients) : null} />
        <Kpi icon={CalendarDays} tone="bg-[#eceefb] text-[#6b5fc7]" label="Appointments" value={current ? String(current.appointments) : "—"} delta={current && previous ? change(current.appointments, previous.appointments) : null} />
        <Kpi icon={Layers} tone="bg-[#fdf1dc] text-[#b7791f]" label="Discharge rate" value={percent(report?.plans.discharge_rate)} note={report ? `${report.plans.completed} of ${report.plans.completed + report.plans.ongoing} plans completed` : undefined} />
        <Kpi icon={BarChart3} tone="bg-[#e3effb] text-[#2f6fb5]" label="Revenue" value={current ? money(current.revenue, currency) : "—"} delta={current && previous ? change(Number(current.revenue), Number(previous.revenue)) : null} />
      </div>

      <div className="mb-6 grid gap-6 xl:grid-cols-[1.4fr_1fr_1fr]">
        <ChartCard icon={Users} title="Patient growth" badge={current && `Total: ${current.patients}`}>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={months} margin={{ top: 16, right: 16, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="growthFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2a9d8f" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#2a9d8f" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#e8efef" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#66777a" }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#66777a" }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Area type="monotone" dataKey="patients" name="Patients" stroke="#178a7a" strokeWidth={3} fill="url(#growthFill)" dot={{ r: 4, fill: "#fff", stroke: "#178a7a", strokeWidth: 2 }} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard icon={CalendarDays} title="Appointment attendance">
          <Donut
            value={current?.attendance_rate ?? null}
            caption="Attendance"
            parts={[
              { label: "Attended", value: current?.attended ?? 0, color: "#146f66" },
              { label: "No-shows", value: current?.missed ?? 0, color: "#a6e0d5" },
            ]}
            empty="No past appointments in this period."
          />
        </ChartCard>

        <ChartCard icon={Heart} title="Discharge rate">
          <Donut
            value={report?.plans.discharge_rate ?? null}
            caption="Discharged"
            parts={[
              { label: "Completed plans", value: report?.plans.completed ?? 0, color: "#146f66" },
              { label: "In treatment", value: report?.plans.ongoing ?? 0, color: "#a6e0d5" },
            ]}
            empty="No treatment plans yet."
          />
        </ChartCard>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-3">
        <ChartCard icon={Coins} title="Revenue by month" badge={`Total: ${money(months.reduce((s, m) => s + m.revenue, 0), currency)}`}>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={months} margin={{ top: 20, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid stroke="#e8efef" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#66777a" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: "#66777a" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => money(v, currency)} width={60} />
              <Tooltip formatter={(v: number) => money(v, currency, 2)} cursor={{ fill: "#f0f7f6" }} />
              <Bar dataKey="revenue" name="Revenue" radius={[6, 6, 0, 0]}>
                {months.map((m, i) => (
                  <Cell key={m.month} fill={i === months.length - 1 ? "#178a7a" : "#b5e3da"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard icon={User} title="Therapist performance">
          {!report || report.by_therapist.length === 0 ? (
            <EmptyState>No therapists yet.</EmptyState>
          ) : (
            <div>
              <div className="mb-2 flex justify-between text-sm text-ink-soft">
                <span>Therapist</span>
                <span>Attended appointments</span>
              </div>
              <ul className="space-y-3.5">
                {report.by_therapist.map((t) => (
                  <li key={t.therapist_id} className="flex items-center gap-3">
                    <Avatar text={t.name.split(" ").map((w) => w[0]).join("").slice(0, 2)} seed={t.therapist_id} size="sm" />
                    <span className="w-28 truncate text-sm font-semibold">{t.name}</span>
                    <ProgressBar value={t.attended / maxTherapist} className="h-2.5 flex-1" />
                    <span className="w-8 text-right text-sm font-bold">{t.attended}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </ChartCard>

        <ChartCard
          icon={TrendingUp}
          title="Appointment trend"
          badge={
            <span className="flex items-center gap-3 text-xs font-semibold text-ink">
              <span className="flex items-center gap-1">
                <span className="size-2.5 rounded-full bg-[#146f66]" /> Booked
              </span>
              <span className="flex items-center gap-1">
                <span className="size-2.5 rounded-full bg-[#7fd1c3]" /> Attended
              </span>
            </span>
          }
          plainBadge
        >
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={months} margin={{ top: 16, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="#e8efef" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#66777a" }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#66777a" }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Line type="monotone" dataKey="appointments" name="Booked" stroke="#146f66" strokeWidth={3} dot={{ r: 4, fill: "#fff", strokeWidth: 2 }} />
              <Line type="monotone" dataKey="attended" name="Attended" stroke="#7fd1c3" strokeWidth={3} dot={{ r: 4, fill: "#fff", strokeWidth: 2 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </>
  );
}

function Kpi({ icon: Icon, tone, label, value, delta, note }: { icon: typeof Users; tone: string; label: string; value: string; delta?: number | null; note?: string }) {
  return (
    <Panel className="flex items-center gap-4 p-5">
      <span className={cn("inline-flex size-14 shrink-0 items-center justify-center rounded-full", tone)}>
        <Icon className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-[#4d5f62]">{label}</p>
        <div className="flex flex-wrap items-end justify-between gap-x-3">
          <p className="text-3xl font-extrabold">{value}</p>
          {delta !== undefined && delta !== null ? (
            <p className={cn("text-right text-sm font-bold", delta >= 0 ? "text-[#1f8a57]" : "text-[#c24141]")}>
              <span className="inline-flex items-center gap-0.5">
                {delta >= 0 ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
                {percent(Math.abs(delta))}
              </span>
              <span className="block text-xs font-normal text-ink-soft">vs. previous period</span>
            </p>
          ) : (
            note && <p className="text-xs text-ink-soft">{note}</p>
          )}
        </div>
      </div>
    </Panel>
  );
}

function ChartCard({ icon, title, badge, plainBadge, children }: { icon: typeof Users; title: string; badge?: ReactNode; plainBadge?: boolean; children: ReactNode }) {
  return (
    <Panel>
      <PanelHeader icon={icon} title={title} action={badge && (plainBadge ? badge : <Badge tone="green">{badge}</Badge>)} />
      <div className="px-4 pb-5">{children}</div>
    </Panel>
  );
}

function Donut({ value, caption, parts, empty }: { value: number | null; caption: string; parts: { label: string; value: number; color: string }[]; empty: string }) {
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  if (!total) return <EmptyState>{empty}</EmptyState>;
  return (
    <div className="flex flex-wrap items-center justify-center gap-6 py-2">
      <div className="relative size-40">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={parts} dataKey="value" nameKey="label" innerRadius="70%" outerRadius="100%" startAngle={90} endAngle={-270} stroke="none">
              {parts.map((p) => (
                <Cell key={p.label} fill={p.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-extrabold">{percent(value)}</span>
          <span className="text-sm text-ink-soft">{caption}</span>
        </div>
      </div>
      <ul className="space-y-3">
        {parts.map((p) => (
          <li key={p.label} className="flex items-start gap-2">
            <span className="mt-1.5 size-3 rounded-full" style={{ background: p.color }} />
            <span>
              <span className="block font-semibold">{p.label}</span>
              <span className="text-sm text-ink-soft">
                {p.value} ({percent(p.value / total)})
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
