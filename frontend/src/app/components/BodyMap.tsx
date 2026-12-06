import { Check } from "lucide-react";
import { BODY_AREAS, type BodyArea } from "../../services/api";
import { cn } from "../lib/cn";

export interface BodyMapArea {
  area: BodyArea;
  status: "treating" | "recovered";
  detail: string;
}

// Joint positions on the figure (viewBox 0 0 200 420).
const POINTS: Record<BodyArea, { x: number; y: number }> = {
  neck: { x: 100, y: 74 },
  shoulder: { x: 136, y: 98 },
  upper_back: { x: 100, y: 122 },
  lower_back: { x: 100, y: 188 },
  elbow: { x: 152, y: 160 },
  wrist: { x: 160, y: 212 },
  hip: { x: 120, y: 226 },
  knee: { x: 118, y: 306 },
  ankle: { x: 116, y: 384 },
};

const SKIN = "#cfe9e3";

function Figure() {
  return (
    <g>
      <ellipse cx="100" cy="40" rx="22" ry="26" fill={SKIN} />
      <rect x="90" y="60" width="20" height="22" rx="8" fill={SKIN} />
      <path d="M62 92 Q100 78 138 92 L146 150 Q140 196 132 214 L68 214 Q60 196 54 150 Z" fill={SKIN} />
      <path d="M68 208 L132 208 Q138 236 128 248 L72 248 Q62 236 68 208 Z" fill={SKIN} />
      <g stroke={SKIN} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <polyline points="62,98 48,160 40,212" strokeWidth="17" />
        <polyline points="138,98 152,160 160,212" strokeWidth="17" />
        <polyline points="84,240 82,306 84,386" strokeWidth="24" />
        <polyline points="116,240 118,306 116,386" strokeWidth="24" />
      </g>
      <ellipse cx="40" cy="222" rx="9" ry="11" fill={SKIN} />
      <ellipse cx="160" cy="222" rx="9" ry="11" fill={SKIN} />
      <ellipse cx="80" cy="400" rx="16" ry="8" fill={SKIN} />
      <ellipse cx="120" cy="400" rx="16" ry="8" fill={SKIN} />
    </g>
  );
}

/** Front-view figure with the body areas treated in the patient's plans. */
export function BodyMap({ areas }: { areas: BodyMapArea[] }) {
  const label = (item: BodyMapArea) => (
    <li
      key={item.area}
      className={cn(
        "flex items-center gap-2 rounded-xl px-3 py-2 text-sm shadow-[0_1px_3px_rgba(16,70,70,0.08)]",
        item.status === "treating" ? "bg-[#c8692a] text-white" : "bg-white text-ink",
      )}
    >
      {item.status === "recovered" && (
        <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-[#1f8a57] text-white">
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      )}
      <span className="min-w-0 leading-tight">
        <span className="block font-bold">{BODY_AREAS[item.area]}</span>
        <span className={cn("block text-xs", item.status === "treating" ? "text-white/85" : "text-ink-soft")}>{item.detail}</span>
      </span>
    </li>
  );

  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 200 420" className="h-72 w-auto shrink-0" role="img" aria-label="Body map">
        <Figure />
        {areas.map((item) => {
          const { x, y } = POINTS[item.area];
          const treating = item.status === "treating";
          return (
            <g key={item.area}>
              {treating && <circle cx={x} cy={y} r="17" fill="#c8692a" opacity="0.18" />}
              <circle cx={x} cy={y} r={treating ? 10 : 8} fill="#ffffff" stroke={treating ? "#c8692a" : "#1f8a57"} strokeWidth="3.5" />
              <circle cx={x} cy={y} r={treating ? 4.5 : 3.5} fill={treating ? "#c8692a" : "#1f8a57"} />
            </g>
          );
        })}
      </svg>
      <ul className="min-w-0 flex-1 space-y-3">{areas.map(label)}</ul>
    </div>
  );
}
