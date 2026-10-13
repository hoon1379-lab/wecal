"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { hasPaidBenefits } from "@/lib/billing-plans";
import { PaidGate } from "@/components/wecal/paid-gate";
import { KoreanDateSelect } from "@/components/wecal/korean-date-select";
import type { AppState, Calendar } from "@/lib/types";

const SAMPLE_CSV = `거래일시,구분,거래금액,거래 후 잔액,내용
2026-10-08 09:12:00,입금,50000,200000,김철수
2026-10-08 10:01:00,입금,50000,250000,이영희`;

const SAMPLE_SMS = `[카카오뱅크] 김철수님 50,000원 입금
[토스] 이영희님 50000원 입금`;

function isOfficer(calendar: Calendar) {
  return calendar.role === "OWNER" || calendar.role === "ADMIN";
}

export function DuesPanel({
  state,
  calendar,
  onState,
  embedded = false,
}: {
  state: AppState;
  calendar: Calendar;
  onState: (s: AppState) => void;
  embedded?: boolean;
}) {
  const [csv, setCsv] = useState(SAMPLE_CSV);
  const [sms, setSms] = useState(SAMPLE_SMS);
  const [poking, setPoking] = useState(false);
  const [expenseTitle, setExpenseTitle] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState("2026-10-09");
  const month = "2026-10";
  const officer = isOfficer(calendar);
  const paidPlan = hasPaidBenefits(calendar);
  const rows = state.dues.filter((d) => d.calendarId === calendar.id && d.month === month);
  const paid = rows.filter((d) => d.paid);
  const unpaid = rows.filter((d) => !d.paid && !d.userId.startsWith("hidden:"));
  const total = rows.reduce((s, d) => s + d.amount, 0);
  const collected = paid.reduce((s, d) => s + d.amount, 0);
  const rate = rows.length ? Math.round((paid.length / rows.length) * 100) : 0;
  const recipient = state.members.find((m) => m.id === calendar.kyeRecipientId);
  const mePaid = rows.find((d) => d.userId === state.currentUserId)?.paid;
  const expenses = state.expenses
    .filter((expense) => expense.calendarId === calendar.id)
    .sort((a, b) => b.spentOn.localeCompare(a.spentOn));
  const spent = expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const canSeeHistory = officer || calendar.shareDuesHistory;

  async function poke(userId: string) {
    const res = await fetch("/api/v1/kye/poke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ calendarId: calendar.id, userId }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error ?? "콕콕 찌르기에 실패했습니다.");
      return;
    }
    if (json.state) onState(json.state);
    toast.success("미납자에게 콕콕 찌르기를 보냈습니다.");
  }

  async function pokeAll() {
    setPoking(true);
    const res = await fetch("/api/v1/kye/poke-unpaid", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ calendarId: calendar.id }),
    });
    const json = await res.json();
    setPoking(false);
    if (!res.ok) {
      toast.error(json.error ?? "콕콕 찌르기에 실패했습니다.");
      return;
    }
    if (json.state) onState(json.state);
    toast.success(
      json.pokedCount
        ? `미납자 ${json.pokedCount}명에게 콕콕 찔렀습니다.`
        : "미납자가 없습니다.",
    );
  }

  async function uploadCsv() {
    const res = await fetch("/api/v1/kye/csv", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ calendarId: calendar.id, csv }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error ?? "CSV 매칭에 실패했습니다.");
      return;
    }
    if (json.state) onState(json.state);
    toast.success(`CSV 매칭 완료: ${json.matched.join(", ") || "없음"}`);
  }

  async function parseSms() {
    const res = await fetch("/api/v1/kye/sms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ calendarId: calendar.id, text: sms }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error ?? "입금 알림 파싱에 실패했습니다.");
      return;
    }
    if (json.state) onState(json.state);
    toast.success(`알림 파싱 완료: ${json.matched.join(", ") || "없음"}`);
  }

  async function saveExpense() {
    const res = await fetch("/api/v1/dues/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        calendarId: calendar.id,
        title: expenseTitle,
        amount: Number(expenseAmount),
        spentOn: expenseDate,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error ?? "사용 이력을 저장하지 못했습니다.");
      return;
    }
    if (json.state) onState(json.state);
    setExpenseTitle("");
    setExpenseAmount("");
    toast.success("회비 사용 이력을 기록했습니다.");
  }

  async function setShare(share: boolean) {
    const res = await fetch(`/api/v1/calendars/${calendar.id}/dues-history`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ share }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error ?? "공개 설정을 저장하지 못했습니다.");
      return;
    }
    if (json.state) onState(json.state);
  }

  return (
    <aside className={embedded ? "flex w-full flex-col gap-4" : "flex w-full flex-col gap-4 lg:w-72"}>
      {calendar.type === "KYE" ? (
        <div className="rounded-xl border bg-white p-4">
          <p className="text-xs font-semibold text-emerald-700">이번 달 곗돈 수령자</p>
          <p className="mt-1 text-lg font-bold">{recipient?.name ?? "미정"}</p>
          <p className="text-xs text-muted-foreground">곗날 {calendar.kyeDay}일 · 하이라이트</p>
        </div>
      ) : null}

      <div className="rounded-xl border bg-white p-4">
        <p className="text-sm font-semibold">회비 현황</p>
        <div className="mt-3 flex items-center gap-3">
          <div
            className="relative size-16 rounded-full"
            style={{
              background: `conic-gradient(#16a34a ${rate}%, #e5e7eb 0)`,
            }}
          >
            <div className="absolute inset-1.5 flex items-center justify-center rounded-full bg-white text-xs font-bold">
              {rate}%
            </div>
          </div>
          <div className="text-xs">
            <p>총 모금액 {collected.toLocaleString()}원</p>
            <p className="text-muted-foreground">목표 {total.toLocaleString()}원</p>
            <p>납부 {paid.length}/{rows.length}</p>
          </div>
        </div>
        {officer ? (
          <div className="mt-3 space-y-2">
            <p className="text-xs font-semibold">미납자 {unpaid.length}명</p>
            <ul className="space-y-1 text-xs">
              {unpaid.length === 0 ? <li className="text-emerald-700">미납 없음</li> : null}
              {unpaid.map((d) => {
                const m = state.members.find((x) => x.id === d.userId);
                return (
                  <li key={d.userId} className="flex items-center justify-between gap-2">
                    <span>{m?.name}</span>
                    {paidPlan ? (
                      <Button size="xs" variant="outline" onClick={() => poke(d.userId)}>
                        콕콕
                      </Button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {paidPlan ? (
              <Button size="xs" disabled={poking || unpaid.length === 0} onClick={pokeAll}>
                미납자 콕콕 찌르기
              </Button>
            ) : (
              <PaidGate compact calendarId={calendar.id} title="미납자 콕콕 찌르기는 이용권" />
            )}
          </div>
        ) : (
          <p className="mt-3 text-xs">
            총액 {total.toLocaleString()}원 · 본인 {mePaid ? "납부 완료" : "미납"}
            <span className="mt-1 block text-muted-foreground">
              미납자 이름은 방장과 부관리자만 볼 수 있습니다.
            </span>
          </p>
        )}
        <div className="mt-3 flex flex-col gap-1">
          <a
            className="rounded-md bg-[#3182F6] px-2 py-1 text-center text-xs font-semibold text-white"
            href="https://toss.me"
            target="_blank"
            rel="noreferrer"
          >
            토스로 송금
          </a>
          <a
            className="rounded-md bg-[#FFEB00] px-2 py-1 text-center text-xs font-semibold text-black"
            href="https://qr.kakaopay.com"
            target="_blank"
            rel="noreferrer"
          >
            카카오페이 송금
          </a>
        </div>
      </div>

      {canSeeHistory ? (
        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm font-semibold">회비 사용 이력</p>
          <p className="mt-1 text-xs text-muted-foreground">
            사용 {spent.toLocaleString()}원
            {officer
              ? calendar.shareDuesHistory
                ? " · 회원에게 공개 중"
                : " · 방장·부관리자만 보는 중"
              : ""}
          </p>
          {officer ? (
            <label className="mt-3 flex items-center justify-between gap-2 text-xs">
              회원에게 사용 이력 공개
              <Switch
                checked={Boolean(calendar.shareDuesHistory)}
                onCheckedChange={(value) => setShare(Boolean(value))}
              />
            </label>
          ) : null}
          <ul className="mt-3 space-y-2 text-xs">
            {expenses.length === 0 ? (
              <li className="text-muted-foreground">기록된 사용 이력이 없습니다.</li>
            ) : null}
            {expenses.map((expense) => {
              const who = state.members.find((member) => member.id === expense.createdBy);
              return (
                <li key={expense.id} className="rounded-md border px-2 py-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{expense.title}</span>
                    <span>{expense.amount.toLocaleString()}원</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {expense.spentOn}
                    {who ? ` · ${who.name}` : ""}
                    {expense.memo ? ` · ${expense.memo}` : ""}
                  </p>
                </li>
              );
            })}
          </ul>
          {officer ? (
            <div className="mt-3 space-y-2">
              <Input
                value={expenseTitle}
                placeholder="사용 내역"
                onChange={(event) => setExpenseTitle(event.target.value)}
              />
              <div className="flex gap-2">
                <Input
                  type="number"
                  min={1}
                  value={expenseAmount}
                  placeholder="금액"
                  onChange={(event) => setExpenseAmount(event.target.value)}
                />
                <KoreanDateSelect
                  idPrefix="dues-expense"
                  value={expenseDate}
                  onChange={setExpenseDate}
                />
              </div>
              <Button size="sm" className="w-full" onClick={saveExpense}>
                사용 이력 추가
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {officer && calendar.type === "KYE" ? (
        <div className="space-y-2 rounded-xl border bg-white p-4">
          <p className="text-sm font-semibold">통장 Fallback</p>
          {paidPlan ? (
            <>
              <p className="text-[11px] text-muted-foreground">
                오픈뱅킹 전: SMS/푸시 붙여넣기 → CSV 매칭 → 송금 링크
              </p>
              <Textarea value={sms} onChange={(e) => setSms(e.target.value)} className="min-h-20 text-xs" />
              <Button size="sm" variant="outline" className="w-full" onClick={parseSms}>
                입금 알림 파싱
              </Button>
              <Textarea value={csv} onChange={(e) => setCsv(e.target.value)} className="min-h-24 text-xs" />
              <Button size="sm" className="w-full" onClick={uploadCsv}>
                카뱅/토스 CSV 매칭
              </Button>
            </>
          ) : (
            <PaidGate calendarId={calendar.id} title="CSV·입금 알림 매칭은 이용권" />
          )}
        </div>
      ) : null}

      {state.notifications.filter((n) => n.calendarId === calendar.id).length > 0 ? (
        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm font-semibold">알림</p>
          <ul className="mt-2 space-y-2 text-[11px] text-muted-foreground">
            {state.notifications
              .filter((n) => n.calendarId === calendar.id)
              .slice(0, 4)
              .map((n) => (
                <li key={n.id}>{n.message}</li>
              ))}
          </ul>
        </div>
      ) : null}
    </aside>
  );
}
