"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { formatWon } from "@/lib/billing-plans";
import { formatBankLine, splitBill } from "@/lib/split-bill";
import type { AppState, Calendar, CalendarEvent } from "@/lib/types";
import { canCreateCalendarEvents, isOfficerRole } from "@/lib/types";
import { cn } from "@/lib/utils";

export function SplitBillBox({
  event,
  calendar,
  state,
  onState,
  onBusy,
}: {
  event: CalendarEvent;
  calendar: Calendar;
  state: AppState;
  onState: (state: AppState) => void;
  onBusy?: (busy: boolean) => void;
}) {
  const canSend = canCreateCalendarEvents(calendar);
  const officer = isOfficerRole(calendar.role);
  const members = state.members.filter((member) => calendar.memberIds.includes(member.id));
  const defaultSelected = useMemo(() => {
    const confirmedIds = state.responses
      .filter((row) => row.eventId === event.id && row.status === "CONFIRMED")
      .map((row) => row.userId);
    const ids = event.hasPoll ? confirmedIds : calendar.memberIds;
    return ids.filter((id) => id !== state.currentUserId);
  }, [event.hasPoll, event.id, state.responses, calendar.memberIds, state.currentUserId]);
  const defaultPeople = useMemo(() => {
    const confirmed = state.responses.filter(
      (row) => row.eventId === event.id && row.status === "CONFIRMED",
    );
    if (event.hasPoll && confirmed.length > 0) {
      return confirmed.reduce((sum, row) => sum + 1 + (row.guestCount ?? 0), 0);
    }
    return Math.max(calendar.memberIds.length, 1);
  }, [event.hasPoll, event.id, state.responses, calendar.memberIds.length]);

  const [total, setTotal] = useState("");
  const [people, setPeople] = useState(String(defaultPeople));
  const [selected, setSelected] = useState<string[]>(defaultSelected);
  const [bankName, setBankName] = useState(calendar.bankName ?? "");
  const [bankAccount, setBankAccount] = useState(calendar.bankAccount ?? "");
  const [bankHolder, setBankHolder] = useState(calendar.bankHolder ?? "");
  const [saveAccount, setSaveAccount] = useState(officer);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    setBankName(calendar.bankName ?? "");
    setBankAccount(calendar.bankAccount ?? "");
    setBankHolder(calendar.bankHolder ?? "");
  }, [calendar.bankName, calendar.bankAccount, calendar.bankHolder]);

  const amount = Number(total.replace(/[^\d]/g, "")) || 0;
  const headcount = Math.max(1, Number(people) || 1);
  const { perPerson, remainder } = splitBill(amount, headcount);
  const bankLine = formatBankLine({ bankName, bankAccount, bankHolder });

  function toggle(id: string) {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  async function sendPoke() {
    if (!canSend) return;
    setSending(true);
    onBusy?.(true);
    try {
      const response = await fetch(`/api/v1/events/${event.id}/split`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberIds: selected,
          total: amount,
          people: headcount,
          bankName,
          bankAccount,
          bankHolder,
          saveAccount: officer && saveAccount,
        }),
      });
      const result = (await response.json()) as {
        error?: string;
        pokedCount?: number;
        names?: string[];
        perPerson?: number;
        state?: AppState;
      };
      if (!response.ok || result.error) {
        toast.error(result.error ?? "엔빵 콕콕을 보내지 못했습니다.");
        return;
      }
      if (result.state) onState(result.state);
      toast.success(
        `${result.names?.join(" · ") ?? "멤버"}에게 1인당 ${formatWon(result.perPerson ?? perPerson)} 콕콕을 보냈습니다.`,
      );
    } catch {
      toast.error("네트워크 오류로 엔빵 콕콕을 보내지 못했습니다.");
    } finally {
      setSending(false);
      window.setTimeout(() => onBusy?.(false), 400);
    }
  }

  async function copyAccount() {
    if (!bankLine) {
      toast.error("복사할 계좌가 없습니다.");
      return;
    }
    try {
      await navigator.clipboard.writeText(bankLine);
      toast.success("입금 계좌를 복사했습니다.");
    } catch {
      toast.error("계좌를 복사하지 못했습니다.");
    }
  }

  if (calendar.isIcal || calendar.type === "ICAL") return null;
  if (calendar.type === "PERSONAL" || calendar.memberIds.length <= 1) return null;

  return (
    <section className="rounded-lg border border-amber-200 bg-amber-50/60 px-2.5 py-2.5">
      <p className="text-xs font-semibold">엔빵 계산기</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">
        회식·식사 금액을 나누고, 고른 멤버에게 입금 계좌와 함께 콕콕을 보냅니다.
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium">총 금액</span>
          <input
            inputMode="numeric"
            value={total}
            onChange={(event) => setTotal(event.target.value.replace(/[^\d]/g, ""))}
            placeholder="48000"
            className="h-9 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium">나눌 인원</span>
          <input
            type="number"
            min={1}
            value={people}
            onChange={(event) => setPeople(event.target.value)}
            className="h-9 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </label>
      </div>
      <p className="mt-2 text-sm font-semibold">
        {amount > 0
          ? `1인당 ${formatWon(perPerson)}${remainder > 0 ? ` · 나머지 ${formatWon(remainder)}` : ""}`
          : "금액을 넣으면 1인당 금액이 나옵니다."}
      </p>
      {remainder > 0 ? (
        <p className="text-[11px] text-muted-foreground">나머지는 계산한 쪽이 맞춰 주세요. 1,000원 이상은 10원 단위로 나눕니다.</p>
      ) : null}

      <div className="mt-2 space-y-2">
        <p className="text-[11px] font-medium">입금 계좌</p>
        <div className="grid grid-cols-2 gap-2">
          <input
            value={bankName}
            onChange={(event) => setBankName(event.target.value)}
            placeholder="은행"
            className="h-9 rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <input
            value={bankHolder}
            onChange={(event) => setBankHolder(event.target.value)}
            placeholder="예금주"
            className="h-9 rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </div>
        <input
          value={bankAccount}
          onChange={(event) => setBankAccount(event.target.value)}
          placeholder="계좌번호"
          className="h-9 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            className="h-8 rounded-lg border border-input bg-white px-2.5 text-xs font-semibold"
            onClick={() => void copyAccount()}
          >
            계좌 복사
          </button>
          {officer ? (
            <label className="flex h-8 items-center gap-1.5 text-[11px]">
              <input
                type="checkbox"
                checked={saveAccount}
                onChange={(event) => setSaveAccount(event.target.checked)}
              />
              이 캘린더 계좌로 저장
            </label>
          ) : null}
        </div>
      </div>

      <div className="mt-2">
        <p className="text-[11px] font-medium">콕콕 받을 멤버</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {members.map((member) => {
            const checked = selected.includes(member.id);
            const mine = member.id === state.currentUserId;
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => toggle(member.id)}
                className={cn(
                  "h-8 rounded-full border px-2.5 text-xs font-medium",
                  checked
                    ? "border-amber-500 bg-amber-100 text-amber-950"
                    : "border-input bg-white text-muted-foreground",
                )}
              >
                {member.name}
                {mine ? " · 나" : ""}
              </button>
            );
          })}
        </div>
        {members.length <= 1 ? (
          <p className="mt-1 text-[11px] text-muted-foreground">
            다른 멤버가 없으면 계산만 하고, 초대 뒤에 콕콕을 보낼 수 있습니다.
          </p>
        ) : null}
      </div>

      {canSend ? (
        <button
          type="button"
          disabled={sending || selected.length === 0 || amount < 1}
          className="mt-2 h-9 w-full touch-manipulation rounded-lg bg-amber-600 text-sm font-semibold text-white disabled:opacity-70"
          onClick={() => void sendPoke()}
        >
          {sending
            ? "보내는 중..."
            : selected.length
              ? `선택한 ${selected.length}명에게 콕콕 보내기`
              : "멤버를 고른 뒤 콕콕 보내기"}
        </button>
      ) : (
        <p className="mt-2 text-[11px] text-muted-foreground">
          {calendar.billingWriteLocked
            ? "이용권이 없어 콕콕을 보낼 수 없습니다."
            : calendar.role === "VIEWER"
              ? "보기 권한에서는 콕콕을 보낼 수 없습니다."
              : "이 캘린더에서는 콕콕을 보낼 수 없습니다."}
        </p>
      )}
    </section>
  );
}
