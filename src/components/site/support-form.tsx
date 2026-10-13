"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
export function SupportForm({ supportEmail }: { supportEmail?: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit() {
    setSaving(true);
    const res = await fetch("/api/v1/support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, phone, subject, message }),
    });
    const json = (await res.json()) as { error?: string };
    setSaving(false);
    if (!res.ok) {
      toast.error(json.error ?? "문의가 접수되지 않았습니다.");
      return;
    }
    setSent(true);
    setName("");
    setEmail("");
    setPhone("");
    setSubject("");
    setMessage("");
    toast.success("문의가 접수되었습니다.");
  }

  if (sent) {
    return (
      <div className="rounded-2xl border bg-white p-6">
        <h2 className="text-lg font-bold">문의가 접수되었습니다</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-600">
          영업일 기준 빠르게 답변합니다.
          {supportEmail ? ` 급한 일은 ${supportEmail}으로 보내 주세요.` : null}
        </p>
        <Button className="mt-5 bg-[#1677FF]" onClick={() => setSent(false)}>
          다른 문의 남기기
        </Button>
      </div>
    );
  }

  return (
    <form
      className="rounded-2xl border bg-white p-6"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <h2 className="text-lg font-bold">문의하기</h2>
      <p className="mt-1 text-sm text-zinc-600">로그인하지 않아도 보낼 수 있습니다.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="support-name">이름</Label>
          <Input
            id="support-name"
            className="mt-1"
            value={name}
            required
            maxLength={40}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="support-email">이메일</Label>
          <Input
            id="support-email"
            type="email"
            className="mt-1"
            value={email}
            required
            maxLength={120}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
      </div>
      <div className="mt-4">
        <Label htmlFor="support-phone">연락처 (선택)</Label>
        <Input
          id="support-phone"
          className="mt-1"
          value={phone}
          maxLength={30}
          placeholder="010-0000-0000"
          onChange={(event) => setPhone(event.target.value)}
        />
      </div>
      <div className="mt-4">
        <Label htmlFor="support-subject">제목</Label>
        <Input
          id="support-subject"
          className="mt-1"
          value={subject}
          required
          maxLength={80}
          onChange={(event) => setSubject(event.target.value)}
        />
      </div>
      <div className="mt-4">
        <Label htmlFor="support-message">내용</Label>
        <Textarea
          id="support-message"
          className="mt-1 min-h-32"
          value={message}
          required
          maxLength={2000}
          onChange={(event) => setMessage(event.target.value)}
        />
      </div>
      <div className="mt-5 flex justify-end">
        <Button type="submit" className="bg-[#1677FF]" disabled={saving}>
          {saving ? "보내는 중..." : "문의 보내기"}
        </Button>
      </div>
    </form>
  );
}
