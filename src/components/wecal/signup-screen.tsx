"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WeCalMark } from "@/components/wecal/wecal-mark";
import { KoreanDateSelect } from "@/components/wecal/korean-date-select";
import { AUTO_LOGIN_PREF, readLocalFlag, writeLocalFlag } from "@/lib/device-prefs";
import { cn } from "@/lib/utils";

type Mode = "pick" | "signup" | "login" | "findId" | "reset";

export function SignupScreen({
  returnTo,
  embedded,
  calendarName,
  joinBlocked,
}: {
  returnTo?: string;
  embedded?: boolean;
  calendarName?: string;
  joinBlocked?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("pick");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [autoLogin, setAutoLogin] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [previewCode, setPreviewCode] = useState("");
  const [previewEmail, setPreviewEmail] = useState("");
  const [foundId, setFoundId] = useState("");

  useEffect(() => {
    setAutoLogin(readLocalFlag(AUTO_LOGIN_PREF, true));
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  function goAfter(nameValue: string, kind: "가입" | "로그인") {
    writeLocalFlag(AUTO_LOGIN_PREF, autoLogin);
    toast.success(`${nameValue}님, ${kind}했습니다.`);
    if (returnTo?.startsWith("/") && !returnTo.startsWith("//")) router.push(returnTo);
    else router.push("/app");
    router.refresh();
  }

  function switchMode(next: Mode) {
    setMode(next);
    setEmailCode("");
    setPreviewCode("");
    setPreviewEmail("");
    setFoundId("");
    setCooldown(0);
  }

  async function sendCode(purpose: "signup" | "reset_password") {
    setSending(true);
    setPreviewCode("");
    const res = await fetch("/api/v1/auth/email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        purpose === "signup"
          ? { purpose, name, email, password, passwordConfirm, phone, birthDate }
          : { purpose, email },
      ),
    });
    const json = (await res.json()) as {
      error?: string;
      retryAfter?: number;
      previewCode?: string;
      mailed?: boolean;
    };
    setSending(false);
    if (!res.ok) {
      if (json.retryAfter) setCooldown(json.retryAfter);
      toast.error(json.error ?? "인증번호를 보내지 못했습니다.");
      return;
    }
    setCooldown(json.retryAfter ?? 60);
    if (json.previewCode) setPreviewCode(json.previewCode);
    toast.success(
      json.mailed ? "인증번호를 메일로 보냈습니다." : "메일 키가 없어 화면에 인증번호를 표시합니다.",
    );
  }

  async function submitSignup() {
    setSaving(true);
    const res = await fetch("/api/v1/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        password,
        passwordConfirm,
        phone,
        birthDate,
        emailCode,
        autoLogin,
      }),
    });
    const json = (await res.json()) as { error?: string; name?: string };
    setSaving(false);
    if (!res.ok) {
      toast.error(json.error ?? "가입에 실패했습니다.");
      return;
    }
    goAfter(json.name ?? name, "가입");
  }

  async function submitLogin() {
    setSaving(true);
    const res = await fetch("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, autoLogin }),
    });
    const json = (await res.json()) as { error?: string; name?: string };
    setSaving(false);
    if (!res.ok) {
      toast.error(json.error ?? "로그인에 실패했습니다.");
      return;
    }
    goAfter(json.name ?? email, "로그인");
  }

  async function submitFindId() {
    setSaving(true);
    setFoundId("");
    setPreviewEmail("");
    const res = await fetch("/api/v1/auth/find-id", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, birthDate, phone }),
    });
    const json = (await res.json()) as {
      error?: string;
      maskedEmail?: string;
      mailed?: boolean;
      previewEmail?: string;
    };
    setSaving(false);
    if (!res.ok) {
      toast.error(json.error ?? "아이디를 찾지 못했습니다.");
      return;
    }
    setFoundId(json.maskedEmail ?? "");
    if (json.previewEmail) setPreviewEmail(json.previewEmail);
    toast.success(
      json.mailed ? "가입하신 메일로 아이디를 보냈습니다." : "일치하는 아이디를 찾았습니다.",
    );
  }

  async function submitReset() {
    setSaving(true);
    const res = await fetch("/api/v1/auth/password/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code: emailCode, password, passwordConfirm }),
    });
    const json = (await res.json()) as { error?: string };
    setSaving(false);
    if (!res.ok) {
      toast.error(json.error ?? "비밀번호를 바꾸지 못했습니다.");
      return;
    }
    toast.success("비밀번호를 바꿨습니다. 새 비밀번호로 로그인해 주세요.");
    setPassword("");
    setPasswordConfirm("");
    setEmailCode("");
    switchMode("login");
  }

  const invite = Boolean(embedded && calendarName);
  const title =
    mode === "login"
      ? "로그인"
      : mode === "signup"
        ? "회원가입"
        : mode === "findId"
          ? "아이디 찾기"
          : mode === "reset"
            ? "비밀번호 찾기"
            : invite
              ? "멤버로 들어오기"
              : "WeCal에 들어오세요";
  const pickCopy = invite
    ? joinBlocked
      ? `지금은 「${calendarName}」 일정만 웹사이트처럼 봅니다. ${joinBlocked}`
      : `지금은 「${calendarName}」 일정만 웹사이트처럼 봅니다. 가입하거나 로그인하면 이 캘린더 멤버가 됩니다.`
    : "초대받은 캘린더를 보려면 가입하거나 로그인해 주세요.";

  const card = (
      <section
        className={cn(
          "w-full rounded-2xl border bg-white p-6 shadow-sm",
          embedded ? "" : "max-w-md sm:p-8",
        )}
      >
        {embedded ? null : (
          <WeCalMark
            href="/"
            className="text-xs font-semibold tracking-wide text-[#1677FF]"
            iconClassName="size-4"
          />
        )}
        <h1 className={cn("text-2xl font-black", embedded ? "mt-0" : "mt-2")}>{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {mode === "pick"
            ? pickCopy
            : mode === "signup"
              ? invite
                ? "가입이 끝나면 이 캘린더 멤버로 들어갑니다. 이메일로 인증번호를 받은 뒤에 가입됩니다."
                : "이메일로 인증번호를 받은 뒤에 가입됩니다. 이미 있는 사람과 두 가지 이상이 겹치면 가입되지 않습니다."
              : mode === "findId"
                ? "이름, 생년월일, 전화번호가 같으면 가입하신 메일로 아이디를 보내 드립니다."
                : mode === "reset"
                  ? "가입한 이메일로 인증번호를 받은 뒤 새 비밀번호를 넣습니다."
                  : invite
                    ? "로그인하면 이 캘린더 멤버로 들어갑니다."
                    : "가입할 때 넣은 이메일과 비밀번호로 들어옵니다."}
        </p>

        {mode === "pick" ? (
          <div className="mt-6 space-y-2">
            <Button className="w-full bg-[#1677FF]" onClick={() => switchMode("signup")}>
              회원가입
            </Button>
            <Button variant="outline" className="w-full" onClick={() => switchMode("login")}>
              로그인
            </Button>
          </div>
        ) : mode === "signup" ? (
          <form
            className="mt-6 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              void submitSignup();
            }}
          >
            <Field label="이름">
              <Input
                value={name}
                maxLength={20}
                placeholder="캘린더에 보일 이름"
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Field label="생년월일">
              <KoreanDateSelect
                allowEmpty
                idPrefix="signup-birth"
                value={birthDate}
                onChange={setBirthDate}
              />
            </Field>
            <Field label="아이디 (이메일)">
              <div className="flex gap-2">
                <Input
                  type="email"
                  autoComplete="email"
                  value={email}
                  placeholder="이메일@도메인.com"
                  onChange={(event) => setEmail(event.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0"
                  disabled={
                    sending ||
                    cooldown > 0 ||
                    !name.trim() ||
                    !birthDate ||
                    !email.trim() ||
                    !phone.trim()
                  }
                  onClick={() => void sendCode("signup")}
                >
                  {sending ? "보내는 중" : cooldown > 0 ? `${cooldown}초` : "인증번호 받기"}
                </Button>
              </div>
            </Field>
            <Field label="이메일 인증번호">
              <Input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={emailCode}
                placeholder="6자리"
                onChange={(event) => setEmailCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              />
            </Field>
            <PreviewNote code={previewCode} />
            <Field label="비밀번호">
              <Input
                type="password"
                autoComplete="new-password"
                value={password}
                placeholder="8자 이상"
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>
            <Field label="비밀번호 확인">
              <Input
                type="password"
                autoComplete="new-password"
                value={passwordConfirm}
                placeholder="비밀번호를 다시 입력"
                onChange={(event) => setPasswordConfirm(event.target.value)}
              />
            </Field>
            <Field label="휴대폰 번호">
              <Input
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                value={phone}
                placeholder="010-1234-5678"
                onChange={(event) => setPhone(event.target.value)}
              />
            </Field>
            <AutoLoginRow checked={autoLogin} onChange={setAutoLogin} />
            <Button
              type="submit"
              className="w-full bg-[#1677FF]"
              disabled={
                saving ||
                !name.trim() ||
                !birthDate ||
                !email.trim() ||
                emailCode.length !== 6 ||
                !password ||
                !passwordConfirm ||
                !phone.trim()
              }
            >
              {saving ? "가입 중..." : invite ? "가입하고 멤버로 들어가기" : "가입하고 들어가기"}
            </Button>
            <Button type="button" variant="ghost" className="w-full" onClick={() => switchMode("pick")}>
              뒤로
            </Button>
          </form>
        ) : mode === "findId" ? (
          <form
            className="mt-6 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              void submitFindId();
            }}
          >
            <Field label="이름">
              <Input value={name} maxLength={20} onChange={(event) => setName(event.target.value)} />
            </Field>
            <Field label="생년월일">
              <KoreanDateSelect
                allowEmpty
                idPrefix="find-id-birth"
                value={birthDate}
                onChange={setBirthDate}
              />
            </Field>
            <Field label="휴대폰 번호">
              <Input
                type="tel"
                inputMode="numeric"
                value={phone}
                placeholder="010-1234-5678"
                onChange={(event) => setPhone(event.target.value)}
              />
            </Field>
            {foundId ? (
              <p className="rounded-lg border bg-[#F8FBFF] px-3 py-2 text-sm">
                가입된 아이디는 <span className="font-semibold">{foundId}</span> 입니다.
                {previewEmail ? ` 메일 키가 없어 전체 아이디는 ${previewEmail} 입니다.` : " 같은 주소를 메일로도 보냈습니다."}
              </p>
            ) : null}
            <Button
              type="submit"
              className="w-full bg-[#1677FF]"
              disabled={saving || !name.trim() || !birthDate || !phone.trim()}
            >
              {saving ? "찾는 중..." : "아이디 찾기"}
            </Button>
            <Button type="button" variant="ghost" className="w-full" onClick={() => switchMode("login")}>
              로그인으로
            </Button>
          </form>
        ) : mode === "reset" ? (
          <form
            className="mt-6 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              void submitReset();
            }}
          >
            <Field label="아이디 (이메일)">
              <div className="flex gap-2">
                <Input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0"
                  disabled={sending || cooldown > 0 || !email.trim()}
                  onClick={() => void sendCode("reset_password")}
                >
                  {sending ? "보내는 중" : cooldown > 0 ? `${cooldown}초` : "인증번호 받기"}
                </Button>
              </div>
            </Field>
            <Field label="이메일 인증번호">
              <Input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={emailCode}
                placeholder="6자리"
                onChange={(event) => setEmailCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              />
            </Field>
            <PreviewNote code={previewCode} />
            <Field label="새 비밀번호">
              <Input
                type="password"
                autoComplete="new-password"
                value={password}
                placeholder="8자 이상"
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>
            <Field label="새 비밀번호 확인">
              <Input
                type="password"
                autoComplete="new-password"
                value={passwordConfirm}
                onChange={(event) => setPasswordConfirm(event.target.value)}
              />
            </Field>
            <Button
              type="submit"
              className="w-full bg-[#1677FF]"
              disabled={saving || !email.trim() || emailCode.length !== 6 || !password || !passwordConfirm}
            >
              {saving ? "바꾸는 중..." : "비밀번호 바꾸기"}
            </Button>
            <Button type="button" variant="ghost" className="w-full" onClick={() => switchMode("login")}>
              로그인으로
            </Button>
          </form>
        ) : (
          <form
            className="mt-6 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              void submitLogin();
            }}
          >
            <Field label="아이디 (이메일)">
              <Input
                type="email"
                autoComplete="email"
                value={email}
                placeholder="이메일@도메인.com"
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>
            <Field label="비밀번호">
              <Input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>
            <AutoLoginRow checked={autoLogin} onChange={setAutoLogin} />
            <Button type="submit" className="w-full bg-[#1677FF]" disabled={saving || !email.trim() || !password}>
              {saving ? "로그인 중..." : invite ? "로그인하고 멤버로 들어가기" : "로그인"}
            </Button>
            <div className="flex justify-center gap-3 text-xs text-muted-foreground">
              <button type="button" className="underline" onClick={() => switchMode("findId")}>
                아이디 찾기
              </button>
              <span aria-hidden>|</span>
              <button type="button" className="underline" onClick={() => switchMode("reset")}>
                비밀번호 찾기
              </button>
            </div>
            <Button type="button" variant="ghost" className="w-full" onClick={() => switchMode("pick")}>
              뒤로
            </Button>
          </form>
        )}
      </section>
  );

  if (embedded) return card;
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F4F6F8] px-4 py-10">
      {card}
    </main>
  );
}

function PreviewNote({ code }: { code: string }) {
  if (!code) return null;
  return (
    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
      메일 발송 설정이 없어 인증번호는 <span className="font-semibold tracking-widest">{code}</span>{" "}
      입니다. 메일 키를 넣으면 이 번호가 메일로 갑니다.
    </p>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <Label className="mb-1 block">{label}</Label>
      {children}
    </label>
  );
}

function AutoLoginRow({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-2 rounded-lg border px-3 py-2 text-sm">
      <Checkbox
        checked={checked}
        className="mt-0.5"
        onCheckedChange={(value) => {
          const next = Boolean(value);
          onChange(next);
          writeLocalFlag(AUTO_LOGIN_PREF, next);
        }}
      />
      <span>
        <span className="block font-medium">자동 로그인</span>
        <span className="text-[11px] text-muted-foreground">
          이 브라우저를 닫아도 90일 동안 로그인 상태를 유지합니다.
        </span>
      </span>
    </label>
  );
}
