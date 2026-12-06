import * as Dialog from "@radix-ui/react-dialog";
import { ArrowDown, ArrowUp, Loader2, MoreHorizontal, X, type LucideIcon } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { avatarUri } from "../lib/avatar";
import { cn } from "../lib/cn";
import { percent } from "../lib/format";

// ── Layout blocks ────────────────────────────────────────────────────────────────

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section className={cn("rounded-2xl border border-line bg-white shadow-[0_1px_3px_rgba(16,70,70,0.06)]", className)}>
      {children}
    </section>
  );
}

export function PanelHeader({
  icon: Icon,
  title,
  count,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  count?: number;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between gap-3 px-5 pt-5 pb-3", className)}>
      <h2 className="flex items-center gap-2.5 text-[17px] font-bold text-ink">
        {Icon && <Icon className="size-5 text-brand" strokeWidth={2} />}
        {title}
        {count !== undefined && <span className="font-semibold text-ink-soft">({count})</span>}
      </h2>
      {action}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="px-5 py-8 text-center text-sm text-ink-soft">{children}</p>;
}

// ── Buttons ──────────────────────────────────────────────────────────────────────

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: "bg-brand text-white shadow-sm hover:bg-brand-dark",
  secondary: "border border-line bg-white text-ink hover:bg-mint",
  ghost: "text-brand hover:bg-mint",
  danger: "bg-[#d9534f] text-white hover:bg-[#c64541]",
};

export function Button({
  variant = "primary",
  icon: Icon,
  loading,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; icon?: LucideIcon; loading?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60",
        BUTTON_STYLES[variant],
        className,
      )}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : Icon && <Icon className="size-4" strokeWidth={2.2} />}
      {children}
    </button>
  );
}

export function IconButton({
  icon: Icon,
  label,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn("inline-flex size-9 items-center justify-center rounded-full text-ink-soft hover:bg-mint hover:text-brand", className)}
      {...props}
    >
      <Icon className="size-[18px]" />
    </button>
  );
}

export function LinkButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="text-sm font-semibold text-brand hover:underline">
      {children}
    </button>
  );
}

// ── Small visual elements ────────────────────────────────────────────────────────

export type Tone = "green" | "amber" | "blue" | "red" | "gray" | "purple";

const TONES: Record<Tone, string> = {
  green: "bg-[#e3f5ec] text-[#1f8a57]",
  amber: "bg-[#fdf0d8] text-[#b7791f]",
  blue: "bg-[#e5f0fc] text-[#2f6fb5]",
  red: "bg-[#fde8e8] text-[#c24141]",
  gray: "bg-[#eef1f2] text-[#5f6b6d]",
  purple: "bg-[#eeeafb] text-[#6b5fc7]",
};

export function Badge({ tone = "gray", icon: Icon, children, className }: { tone?: Tone; icon?: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", TONES[tone], className)}>
      {Icon && <Icon className="size-3.5" strokeWidth={2.4} />}
      {children}
    </span>
  );
}

const AVATAR_TONES = ["bg-[#dff3ee] text-[#1d7a6d]", "bg-[#e3effb] text-[#2f6fb5]", "bg-[#eeeafb] text-[#6b5fc7]", "bg-[#fdf1dc] text-[#a86d12]"];

type AvatarPerson = { first_name: string; last_name: string; gender?: string | null };

/** Illustrated avatar for a person (or for an explicit seed); falls back to initials. */
export function Avatar({
  text,
  seed = 0,
  size = "md",
  person,
  image,
}: {
  text: string;
  seed?: number;
  size?: "sm" | "md" | "lg" | "xl";
  person?: AvatarPerson | null;
  image?: string;
}) {
  const sizes = { sm: "size-8 text-xs", md: "size-10 text-sm", lg: "size-14 text-lg", xl: "size-20 text-2xl" };
  const avatarSeed = image || (person ? `${person.first_name} ${person.last_name}` : "");
  if (avatarSeed) {
    return <img src={avatarUri(avatarSeed, person?.gender)} alt="" className={cn("shrink-0 rounded-full", sizes[size])} />;
  }
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-bold", sizes[size], AVATAR_TONES[seed % AVATAR_TONES.length])}>
      {text}
    </span>
  );
}

/** Summary card with a value and, optionally, its change against a previous period. */
export function StatCard({
  icon: Icon,
  tone,
  label,
  value,
  delta,
  deltaLabel = "vs. previous period",
  note,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  value: string;
  delta?: number | null;
  deltaLabel?: string;
  note?: string;
}) {
  const hasDelta = delta !== undefined && delta !== null;
  return (
    <Panel className="flex items-center gap-3 p-4 @5xl:gap-4 @5xl:p-5">
      <span className={cn("inline-flex size-11 shrink-0 items-center justify-center rounded-full @5xl:size-14", tone)}>
        <Icon className="size-5 @5xl:size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-[#4d5f62] @5xl:text-base">{label}</p>
        <p className="text-3xl leading-tight font-extrabold">{value}</p>
        {hasDelta ? (
          <p className="text-xs leading-snug text-ink-soft">
            <span className={cn("mr-1 inline-flex items-center gap-0.5 text-sm font-bold", delta > 0 ? "text-[#1f8a57]" : delta < 0 ? "text-[#c24141]" : "text-ink-soft")}>
              {delta > 0 && <ArrowUp className="size-3.5" />}
              {delta < 0 && <ArrowDown className="size-3.5" />}
              {delta === 0 ? "No change" : percent(Math.abs(delta))}
            </span>
            {deltaLabel}
          </p>
        ) : (
          note && <p className="truncate text-xs text-ink-soft">{note}</p>
        )}
      </div>
    </Panel>
  );
}

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-[#e6eeee]", className)}>
      <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }} />
    </div>
  );
}

export function ProgressRing({ value, size = 56, stroke = 6, label }: { value: number; size?: number; stroke?: number; label?: string }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(1, Math.max(0, value));
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#e3eeee" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#178a7a"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped)}
        />
      </svg>
      <span className="absolute text-xs font-bold text-ink">{label ?? `${Math.round(clamped * 100)}%`}</span>
    </div>
  );
}

export function IconTile({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-mint text-brand", className)}>
      <Icon className="size-5" />
    </span>
  );
}

// ── Dropdown menu for row actions ────────────────────────────────────────────────

export interface MenuAction {
  label: string;
  onSelect: () => void;
  danger?: boolean;
}

export function ActionMenu({ actions, label = "Actions" }: { actions: MenuAction[]; label?: string }) {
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
      <IconButton icon={MoreHorizontal} label={label} onClick={() => setOpen((v) => !v)} />
      {open && (
        <div className="absolute right-0 z-30 mt-1 min-w-44 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-lg">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              className={cn("block w-full px-4 py-2 text-left text-sm hover:bg-mint", action.danger ? "text-[#c24141]" : "text-ink")}
              onClick={() => {
                setOpen(false);
                action.onSelect();
              }}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Modal and forms ──────────────────────────────────────────────────────────────

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(value) => !value && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[#0b3236]/40 backdrop-blur-[2px]" />
        <Dialog.Content
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl bg-white shadow-xl",
            wide ? "max-w-3xl" : "max-w-lg",
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
            <div>
              <Dialog.Title className="text-lg font-bold text-ink">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-0.5 text-sm text-ink-soft">{description}</Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">{title}</Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <IconButton icon={X} label="Close" className="-mr-2" />
            </Dialog.Close>
          </div>
          <div className="overflow-y-auto px-6 py-5">{children}</div>
          {footer && <div className="flex justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Field({ label, required, children, hint, className }: { label: string; required?: boolean; children: ReactNode; hint?: string; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-sm font-semibold text-ink">
        {label}
        {required && <span className="text-[#d9534f]"> *</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-soft">{hint}</span>}
    </label>
  );
}

const CONTROL = "w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:bg-[#f4f7f7]";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(CONTROL, className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(CONTROL, "appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 fill=%22none%22 stroke=%22%235f6b6d%22 stroke-width=%222%22 viewBox=%220 0 24 24%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_0.75rem_center] bg-no-repeat pr-9", className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(CONTROL, "min-h-24 resize-y", className)} {...props} />;
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return <p className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#a33131]">{message}</p>;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Delete",
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await onConfirm();
                onClose();
              } catch (caught) {
                setError(caught instanceof Error ? caught.message : "Something went wrong.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-soft">{message}</p>
      <div className="mt-3">
        <FormError message={error} />
      </div>
    </Modal>
  );
}

export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          className={cn("size-9 rounded-lg text-sm font-semibold", n === page ? "bg-mint text-brand" : "text-ink-soft hover:bg-mint")}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; icon?: LucideIcon }[]; onChange: (value: T) => void }) {
  return (
    <div className="inline-flex rounded-xl border border-line bg-white p-1">
      {options.map(({ value: optionValue, label, icon: Icon }) => (
        <button
          key={optionValue}
          type="button"
          onClick={() => onChange(optionValue)}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors",
            optionValue === value ? "bg-brand text-white" : "text-ink-soft hover:bg-mint",
          )}
        >
          {Icon && <Icon className="size-4" />}
          {label}
        </button>
      ))}
    </div>
  );
}
