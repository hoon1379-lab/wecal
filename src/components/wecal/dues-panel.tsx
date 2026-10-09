"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { AppState, Calendar } from "@/lib/types";

const SAMPLE_CSV = `거래일시,구분,거래금액,거래 후 잔액,내용
2026-10-08 09:12:00,입금,50000,200000,김철수
2026-10-08 10:01:00,입금,50000,250000,이영희`;

const SAMPLE_SMS = `[카카오뱅크] 김철수님 50,000원 입금
[토스] 이영희님 50000원 입금`;

export function DuesPanel({
  state,
  calendar,
  onState,
}: {
  state: AppState;
  calendar: Calendar;
  onState: (s: AppState) => void;
}) {
  const [csv, setCsv] = useState(SAMPLE_CSV);
  const [sms, setSms] = useState(SAMPLE_SMS);
  const month = "2026-10";
  const rows = state.dues.filter((d) => d.calendarId === calendar.id && d.month === month);
  const paid = rows.filter((d) => d.paid);
  const unpaid = rows.filter((d) => !d.paid);
  const total = rows.reduce((s, d) => s + d.amount, 0);
  const collected = paid.reduce((s, d) => s + d.amount, 0);
  const rate = rows.length ? Math.round((paid.length / rows.length) * 100) : 0;
  const recipient = state.members.find((m) => m.id === calendar.kyeRecipientId);
  const isAdmin = calendar.role === "OWNER" || calendar.role === "ADMIN";
  const mePaid = rows.find((d) => d.userId === state.currentUserId)?.paid;

  async function poke(userId: string) {
    const res = await fetch("/api/v1/kye/poke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ calendarId: calendar.id, userId }),
    });
    const json = await res.json();
    if (json.state) onState(json.state);
    toast.success("카카오톡으로 콕 찌르기를 보냈습니다.");
  }

  async function uploadCsv() {
    const res = await fetch("/api/v1/kye/csv", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ calendarId: calendar.id, csv }),
    });
    const json = await res.json();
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
    if (json.state) onState(json.state);
    toast.success(`알림 파싱 완료: ${json.matched.join(", ") || "없음"}`);
  }

  return (
    <aside className="flex w-full flex-col gap-4 lg:w-72">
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
        {isAdmin ? (
          <ul className="mt-3 space-y-1 text-xs">
            {unpaid.length === 0 ? <li className="text-emerald-700">미납 없음</li> : null}
            {unpaid.map((d) => {
              const m = state.members.find((x) => x.id === d.userId);
              return (
                <li key={d.userId} className="flex items-center justify-between gap-2">
                  <span>{m?.name}</span>
                  <Button size="xs" variant="outline" onClick={() => poke(d.userId)}>
                    콕 찌르기
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 text-xs">
            총액 {total.toLocaleString()}원 · 본인 {mePaid ? "납부 완료" : "미납"}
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

      {isAdmin && calendar.type === "KYE" ? (
        <div className="space-y-2 rounded-xl border bg-white p-4">
          <p className="text-sm font-semibold">통장 Fallback</p>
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
