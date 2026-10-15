import {
  FIRST_PAYMENT_DISCOUNT_WON,
  FIRST_PAYMENT_EVENT_LABEL,
  firstPaymentPrice,
  formatWon,
} from "@/lib/billing-plans";
import { cn } from "@/lib/utils";

export const firstPaymentTone = {
  text: "text-[#7a5420]",
  badge: "bg-[#f3ead8] text-[#7a5420]",
  banner: "border border-[#e6d3b0] bg-[#fffaf2]",
};

export function FirstPaymentPrice({
  listPrice,
  compact = false,
  showNextMonth = true,
}: {
  listPrice: number;
  compact?: boolean;
  showNextMonth?: boolean;
}) {
  const sale = firstPaymentPrice(listPrice);
  return (
    <div className={cn("mt-2", compact && "mt-1")}>
      <p
        className={cn(
          "inline-flex rounded-full px-2 py-0.5 font-semibold tracking-wide",
          firstPaymentTone.badge,
          compact ? "text-[10px]" : "text-[11px]",
        )}
      >
        {FIRST_PAYMENT_EVENT_LABEL}
      </p>
      <p className={cn("mt-1 flex flex-wrap items-end gap-x-2 gap-y-0.5", compact && "mt-0.5")}>
        <span className="text-sm text-[#80868b] line-through">{formatWon(listPrice)}</span>
        <span
          className={cn(
            "leading-none font-bold tracking-tight",
            firstPaymentTone.text,
            compact ? "text-[22px]" : "text-[28px]",
          )}
        >
          {formatWon(sale)}
        </span>
        <span className="mb-0.5 text-xs text-[#5f6368]">첫결제</span>
      </p>
      <p className={cn("font-medium", firstPaymentTone.text, compact ? "mt-0.5 text-[11px]" : "mt-1 text-sm")}>
        {formatWon(FIRST_PAYMENT_DISCOUNT_WON)} 할인
      </p>
      {showNextMonth ? (
        <p className={cn("text-[#5f6368]", compact ? "text-[11px]" : "mt-0.5 text-xs")}>
          다음 달부터 {formatWon(listPrice)} / 월
        </p>
      ) : null}
    </div>
  );
}

export function firstPaymentSummary(listPrice: number) {
  return `${formatWon(listPrice)} → ${formatWon(firstPaymentPrice(listPrice))} · ${formatWon(FIRST_PAYMENT_DISCOUNT_WON)} 할인`;
}
