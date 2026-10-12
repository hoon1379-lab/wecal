import { cn } from "@/lib/utils";

export function FreePlanArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 140"
      className={cn("h-auto w-full", className)}
      role="img"
      aria-label="무료: 작은 모임이 한 캘린더를 함께 보는 그림"
    >
      <rect width="280" height="140" rx="20" fill="#F4F6F8" />
      <rect x="28" y="28" width="88" height="84" rx="14" fill="#fff" stroke="#D0D7DE" />
      <rect x="28" y="28" width="88" height="22" rx="14" fill="#1677FF" />
      <rect x="28" y="40" width="88" height="10" fill="#1677FF" />
      <circle cx="48" cy="39" r="4" fill="#fff" />
      <circle cx="96" cy="39" r="4" fill="#fff" />
      <rect x="42" y="62" width="12" height="12" rx="3" fill="#BBD3FF" />
      <rect x="60" y="62" width="12" height="12" rx="3" fill="#1677FF" />
      <rect x="78" y="62" width="12" height="12" rx="3" fill="#BBD3FF" />
      <rect x="42" y="80" width="12" height="12" rx="3" fill="#BBD3FF" />
      <rect x="60" y="80" width="12" height="12" rx="3" fill="#E8F0FE" />
      <g transform="translate(148 46)">
        <Person x={0} fill="#94A3B8" />
        <Person x={36} fill="#1677FF" />
        <Person x={72} fill="#64748B" />
      </g>
      <rect x="176" y="98" width="56" height="22" rx="11" fill="#E6F4EA" />
      <text x="204" y="113" textAnchor="middle" fontSize="12" fontWeight="700" fill="#137333">
        13
      </text>
    </svg>
  );
}

export function OfficerPlanArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 140"
      className={cn("h-auto w-full", className)}
      role="img"
      aria-label="방장 이용권: 동호회 캘린더와 투표·회비가 있는 그림"
    >
      <rect width="280" height="140" rx="20" fill="#E8F0FE" />
      <rect x="22" y="26" width="80" height="76" rx="12" fill="#fff" />
      <rect x="22" y="26" width="80" height="20" rx="12" fill="#1677FF" />
      <rect x="22" y="36" width="80" height="10" fill="#1677FF" />
      <rect x="34" y="56" width="10" height="10" rx="2" fill="#BBD3FF" />
      <rect x="48" y="56" width="10" height="10" rx="2" fill="#1677FF" />
      <rect x="62" y="56" width="10" height="10" rx="2" fill="#BBD3FF" />
      <rect x="76" y="56" width="10" height="10" rx="2" fill="#E8F0FE" />
      <rect x="34" y="72" width="10" height="10" rx="2" fill="#22C55E" />
      <rect x="48" y="72" width="10" height="10" rx="2" fill="#BBD3FF" />
      <g transform="translate(118 30)">
        <Person x={0} fill="#1677FF" />
        <Person x={28} fill="#3B82F6" />
        <Person x={56} fill="#64748B" />
        <Person x={84} fill="#94A3B8" />
        <Person x={14} y={28} fill="#0EA5E9" />
        <Person x={42} y={28} fill="#6366F1" />
        <Person x={70} y={28} fill="#94A3B8" />
      </g>
      <g transform="translate(118 98)">
        <rect width="44" height="24" rx="8" fill="#fff" />
        <circle cx="16" cy="12" r="7" fill="#FACC15" />
        <circle cx="16" cy="12" r="3" fill="#CA8A04" />
        <rect x="52" width="44" height="24" rx="8" fill="#fff" />
        <rect x="64" y="6" width="12" height="12" rx="3" fill="#22C55E" />
        <path d="M67 12.2l3 3 6-6" fill="none" stroke="#fff" strokeWidth="1.8" />
      </g>
    </svg>
  );
}

export function PresidentPlanArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 140"
      className={cn("h-auto w-full", className)}
      role="img"
      aria-label="회장 이용권: 큰 모임이 한 캘린더 주변에 모인 그림"
    >
      <rect width="280" height="140" rx="20" fill="#FEF3C7" />
      <rect x="96" y="34" width="88" height="72" rx="14" fill="#fff" />
      <rect x="96" y="34" width="88" height="20" rx="14" fill="#CA8A04" />
      <rect x="96" y="44" width="88" height="10" fill="#CA8A04" />
      <rect x="110" y="64" width="12" height="12" rx="3" fill="#FDE68A" />
      <rect x="128" y="64" width="12" height="12" rx="3" fill="#CA8A04" />
      <rect x="146" y="64" width="12" height="12" rx="3" fill="#FDE68A" />
      <rect x="110" y="82" width="12" height="12" rx="3" fill="#1677FF" />
      <rect x="128" y="82" width="12" height="12" rx="3" fill="#FDE68A" />
      <g fill="#B45309">
        <circle cx="36" cy="40" r="8" />
        <circle cx="58" cy="28" r="7" />
        <circle cx="28" cy="68" r="7" />
        <circle cx="54" cy="58" r="8" />
        <circle cx="40" cy="96" r="7" />
        <circle cx="68" cy="88" r="8" />
        <circle cx="244" cy="40" r="8" />
        <circle cx="222" cy="28" r="7" />
        <circle cx="252" cy="68" r="7" />
        <circle cx="226" cy="58" r="8" />
        <circle cx="240" cy="96" r="7" />
        <circle cx="212" cy="88" r="8" />
        <circle cx="88" cy="22" r="6" />
        <circle cx="192" cy="22" r="6" />
        <circle cx="80" cy="114" r="6" />
        <circle cx="200" cy="114" r="6" />
      </g>
      <rect x="108" y="112" width="64" height="18" rx="9" fill="#fff" />
      <text x="140" y="125" textAnchor="middle" fontSize="11" fontWeight="700" fill="#92400E">
        100+
      </text>
    </svg>
  );
}

function Person({
  x = 0,
  y = 0,
  fill,
}: {
  x?: number;
  y?: number;
  fill: string;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle cx="12" cy="8" r="7" fill={fill} />
      <path d="M1 28c0-6.6 5-12 11-12s11 5.4 11 12" fill={fill} />
    </g>
  );
}

export function PlanArt({
  id,
  className,
}: {
  id: "free" | "seat14" | "seat100";
  className?: string;
}) {
  if (id === "seat14") return <OfficerPlanArt className={className} />;
  if (id === "seat100") return <PresidentPlanArt className={className} />;
  return <FreePlanArt className={className} />;
}
