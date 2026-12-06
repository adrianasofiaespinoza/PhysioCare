import { ArrowLeftRight, Banknote, BarChart3, CreditCard, FileText, PieChart as PieIcon, Plus, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PAYMENT_STATUSES, api, type Billing } from "../../services/api";
import { ActionMenu, Avatar, Badge, Button, ConfirmDialog, EmptyState, Panel, PanelHeader, Select } from "../components/common";
import { BillingForm } from "../components/forms";
import { PageHeader, type Navigation } from "../components/shell";
import { PaymentStatus } from "../components/status";
import { useData } from "../data";
import { change, daysBetween, formatDate, fullName, initials, money, percent, toISODate, todayISO } from "../lib/format";

const METHOD_ICONS: Record<string, typeof CreditCard> = { Card: CreditCard, Cash: Banknote, Transfer: ArrowLeftRight, Insurance: ShieldCheck };
const AGING = [
  { label: "1 – 7 days", color: "#146f66", test: (d: number) => d <= 7 },
  { label: "8 – 15 days", color: "#3fb8a6", test: (d: number) => d > 7 && d <= 15 },
  { label: "> 15 days", color: "#a6e0d5", test: (d: number) => d > 15 },
];

function monthKey(iso: string) {
  return iso.slice(0, 7);
}

function lastMonths(count: number) {
  const now = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1);
    return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: d.toLocaleDateString("en-US", { month: "short", year: "numeric" }) };
  });
}

export function BillingPage({ onNavigate }: { onNavigate: (nav: Navigation) => void }) {
  const { billings, appointments, patients, settings, reload } = useData();
  const currency = settings?.currency ?? "USD";
  const [period, setPeriod] = useState("quarter");
  const [status, setStatus] = useState("");
  const [form, setForm] = useState<{ open: boolean; record?: Billing | null }>({ open: false });
  const [deleting, setDeleting] = useState<Billing | null>(null);
  const today = todayISO();

  const patientOf = (billing: Billing) => patients.find((p) => p.patient_id === appointments.find((a) => a.appointment_id === billing.appointment_id)?.patient_id);

  const fromDate = useMemo(() => {
    const now = new Date();
    if (period === "month") return monthKey(today) + "-01";
    if (period === "quarter") return toISODate(new Date(now.getFullYear(), now.getMonth() - 2, 1));
    if (period === "year") return `${now.getFullYear()}-01-01`;
    return "";
  }, [period, today]);

  const invoices = billings
    .filter((b) => !fromDate || b.payment_date >= fromDate)
    .filter((b) => !status || b.payment_status === status)
    .sort((a, b) => b.payment_date.localeCompare(a.payment_date) || b.billing_id - a.billing_id);

  const months = lastMonths(6);
  const paid = billings.filter((b) => b.payment_status === "Paid");
  const trend = months.map((m) => ({ ...m, revenue: paid.filter((b) => monthKey(b.payment_date) === m.key).reduce((sum, b) => sum + Number(b.amount), 0) }));
  const total = trend.reduce((sum, m) => sum + m.revenue, 0);
  const previousKeys = new Set(lastMonths(12).slice(0, 6).map((m) => m.key));
  const previousTotal = paid.filter((b) => previousKeys.has(monthKey(b.payment_date))).reduce((sum, b) => sum + Number(b.amount), 0);
  const growth = change(total, previousTotal);

  const outstanding = billings.filter((b) => b.payment_status !== "Paid");
  const aging = AGING.map((bucket) => {
    const items = outstanding.filter((b) => bucket.test(Math.max(1, daysBetween(b.payment_date, today))));
    return { ...bucket, amount: items.reduce((sum, b) => sum + Number(b.amount), 0) };
  });
  const outstandingTotal = aging.reduce((sum, b) => sum + b.amount, 0);

  const markPaid = async (billing: Billing) => {
    await api.put(`/billing/${billing.billing_id}`, { payment_status: "Paid" });
    await reload("billings");
  };

  return (
    <>
      <PageHeader
        title="Billing"
        description="Manage invoices, payments and insurance claims in one place."
        actions={
          <Button icon={Plus} className="px-5 py-3 text-base" onClick={() => setForm({ open: true, record: null })}>
            New invoice
          </Button>
        }
      />

      <Panel className="mb-6">
        <PanelHeader
          icon={FileText}
          title="Invoices"
          count={invoices.length}
          action={
            <div className="flex flex-wrap gap-2">
              <Select className="w-auto py-2" value={period} onChange={(e) => setPeriod(e.target.value)}>
                <option value="month">This month</option>
                <option value="quarter">Last 3 months</option>
                <option value="year">This year</option>
                <option value="">All time</option>
              </Select>
              <Select className="w-auto py-2" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">All statuses</option>
                {PAYMENT_STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            </div>
          }
        />
        {invoices.length === 0 ? (
          <EmptyState>No invoices in this period.</EmptyState>
        ) : (
          <div className="max-h-[440px] overflow-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="sticky top-0 bg-[#eef7f5]">
                <tr className="text-left">
                  <th className="px-5 py-3 font-semibold">Invoice</th>
                  <th className="px-3 py-3 font-semibold">Patient</th>
                  <th className="px-3 py-3 font-semibold">Concept</th>
                  <th className="px-3 py-3 text-right font-semibold">Amount</th>
                  <th className="px-3 py-3 font-semibold">Due date</th>
                  <th className="px-3 py-3 font-semibold">Method</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {invoices.map((billing) => {
                  const patient = patientOf(billing);
                  const Icon = METHOD_ICONS[billing.method] ?? CreditCard;
                  const overdue = billing.payment_status !== "Paid" && billing.due_date && billing.due_date < today;
                  return (
                    <tr key={billing.billing_id} className="hover:bg-[#f7fbfa]">
                      <td className="px-5 py-3 font-semibold text-brand">
                        <button type="button" className="hover:underline" onClick={() => setForm({ open: true, record: billing })}>
                          {billing.invoice_number}
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <button type="button" className="flex items-center gap-2.5 font-semibold" onClick={() => patient && onNavigate({ view: "patients", param: String(patient.patient_id) })}>
                          <Avatar text={initials(patient)} seed={patient?.patient_id ?? 0} person={patient} size="sm" />
                          {fullName(patient)}
                        </button>
                      </td>
                      <td className="max-w-64 px-3 py-3">{billing.concept ?? billing.notes}</td>
                      <td className="px-3 py-3 text-right font-bold whitespace-nowrap">{money(billing.amount, currency, 2)}</td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {billing.due_date ? formatDate(billing.due_date) : "—"}
                        {overdue && (
                          <Badge tone="red" className="ml-2">
                            Overdue
                          </Badge>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <span className="flex items-center gap-2">
                          <Icon className="size-4 text-ink-soft" /> {billing.method}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <PaymentStatus status={billing.payment_status} />
                      </td>
                      <td className="pr-4">
                        <ActionMenu
                          actions={[
                            ...(billing.payment_status !== "Paid" ? [{ label: "Mark as paid", onSelect: () => void markPaid(billing) }] : []),
                            { label: "Edit", onSelect: () => setForm({ open: true, record: billing }) },
                            { label: "Delete", danger: true, onSelect: () => setDeleting(billing) },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-2">
        <Panel>
          <PanelHeader icon={BarChart3} title="Revenue trend" action={<span className="text-sm text-ink-soft">Last 6 months · paid invoices</span>} />
          <div className="flex flex-col gap-4 px-3 pb-5 sm:flex-row sm:items-center">
            <div className="h-60 flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2a9d8f" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#2a9d8f" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#e8efef" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#66777a" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: "#66777a" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => money(v, currency)} width={64} />
                  <Tooltip formatter={(v: number) => money(v, currency, 2)} />
                  <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#178a7a" strokeWidth={3} fill="url(#revenueFill)" dot={{ r: 4, fill: "#fff", stroke: "#178a7a", strokeWidth: 2 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="px-4 sm:w-48 sm:border-l sm:border-line">
              <p className="text-sm text-ink-soft">Total revenue</p>
              <p className="text-3xl font-extrabold">{money(total, currency)}</p>
              {growth !== null && (
                <Badge tone={growth >= 0 ? "green" : "red"} className="mt-2">
                  {growth >= 0 ? "+" : ""}
                  {percent(growth)} vs. previous 6 months
                </Badge>
              )}
            </div>
          </div>
        </Panel>

        <Panel>
          <PanelHeader icon={PieIcon} title="Outstanding payments" action={<span className="text-sm text-ink-soft">By days since issue</span>} />
          {outstandingTotal === 0 ? (
            <EmptyState>All invoices are paid.</EmptyState>
          ) : (
            <div className="flex flex-col items-center gap-6 px-5 pb-6 sm:flex-row">
              <div className="relative size-52 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={aging} dataKey="amount" nameKey="label" innerRadius="66%" outerRadius="100%" startAngle={90} endAngle={-270} stroke="none">
                      {aging.map((bucket) => (
                        <Cell key={bucket.label} fill={bucket.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-extrabold">{money(outstandingTotal, currency)}</span>
                  <span className="text-sm text-ink-soft">Outstanding</span>
                </div>
              </div>
              <ul className="w-full space-y-4">
                {aging.map((bucket) => (
                  <li key={bucket.label} className="flex items-center gap-3">
                    <span className="size-3.5 rounded-full" style={{ background: bucket.color }} />
                    <span className="flex-1 font-semibold">{bucket.label}</span>
                    <span className="font-bold">{money(bucket.amount, currency)}</span>
                    <span className="w-12 text-right text-sm text-ink-soft">{percent(bucket.amount / outstandingTotal)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      </div>

      <BillingForm open={form.open} record={form.record} onClose={() => setForm({ open: false })} />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete invoice"
        message={`Delete ${deleting?.invoice_number ?? "this invoice"}?`}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await api.delete(`/billing/${deleting.billing_id}`);
          await reload("billings");
        }}
      />
    </>
  );
}
