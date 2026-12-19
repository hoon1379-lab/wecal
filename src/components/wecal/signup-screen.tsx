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

type Mode = "pick" | "signup" | "login";

export function SignupScreen({
  returnTo,
  embedded,
  calendarName,
  joinBlocked,
  initialMode = "pick",
}: {
  returnTo?: string;
  embedded?: boolean;
  calendarName?: string;
  joinBlocked?: string;
  initialMode?: "pick" | "login";
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [autoLogin, setAutoLogin] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAutoLogin(readLocalFlag(AUTO_LOGIN_PREF, true));
  }, []);

  function goAfter(nameValue: string, kind: "가입" | "로그인") {
    writeLocalFlag(AUTO_LOGIN_PREF, autoLogin);
    toast.success(`${nameValue}님, ${kind}했습니다.`);
    if (returnTo?.startsWith("/") && !returnTo.startsWith("//")) router.push(returnTo);
    else router.push("/app");
    router.refresh();
  }

  function switchMode(next: Mode) {
    setMode(next);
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

  const invite = Boolean(embedded && calendarName);
  const title =
    mode === "login"
      ? "로그인"
      : mode === "signup"
        ? "회원가입"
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
                ? "가입이 끝나면 이 캘린더 멤버로 들어갑니다."
                : "이메일을 로그인 아이디로 사용합니다. 이미 있는 사람과 두 가지 이상이 겹치면 가입되지 않습니다."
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
            <p className="text-center text-xs text-muted-foreground">
              아이디나 비밀번호를 잊은 경우 고객지원으로 문의해 주세요.
            </p>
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
