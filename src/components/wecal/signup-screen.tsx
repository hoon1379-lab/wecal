"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WeCalMark } from "@/components/wecal/wecal-mark";
import { AUTO_LOGIN_PREF, readLocalFlag, writeLocalFlag } from "@/lib/device-prefs";

export function SignupScreen({ returnTo }: { returnTo?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"pick" | "signup" | "login">("pick");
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

  async function submitSignup() {
    setSaving(true);
    const res = await fetch("/api/v1/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, passwordConfirm, phone, birthDate, autoLogin }),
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

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F4F6F8] px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border bg-white p-6 shadow-sm sm:p-8">
        <WeCalMark
          href="/"
          className="text-xs font-semibold tracking-wide text-[#1677FF]"
          iconClassName="size-4"
        />
        <h1 className="mt-2 text-2xl font-black">
          {mode === "login" ? "로그인" : mode === "signup" ? "회원가입" : "WeCal에 들어오세요"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {mode === "pick"
            ? "초대받은 캘린더를 보려면 가입하거나 로그인해 주세요."
            : mode === "signup"
              ? "이름, 생년월일, 아이디, 비밀번호, 전화번호를 넣습니다. 이미 있는 사람과 두 가지 이상이 겹치면 가입되지 않습니다."
              : "가입할 때 넣은 이메일과 비밀번호로 들어옵니다."}
        </p>

        {mode === "pick" ? (
          <div className="mt-6 space-y-2">
            <Button className="w-full bg-[#1677FF]" onClick={() => setMode("signup")}>
              회원가입
            </Button>
            <Button variant="outline" className="w-full" onClick={() => setMode("login")}>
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
              <Input
                type="date"
                autoComplete="bday"
                value={birthDate}
                onChange={(event) => setBirthDate(event.target.value)}
              />
            </Field>
            <Field label="아이디 (이메일)">
              <Input
                type="email"
                autoComplete="email"
                value={email}
                placeholder="you@example.com"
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
              disabled={saving || !name.trim() || !birthDate || !email.trim() || !password || !passwordConfirm || !phone.trim()}
            >
              {saving ? "가입 중..." : "가입하고 들어가기"}
            </Button>
            <Button type="button" variant="ghost" className="w-full" onClick={() => setMode("pick")}>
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
                placeholder="you@example.com"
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
              {saving ? "로그인 중..." : "로그인"}
            </Button>
            <Button type="button" variant="ghost" className="w-full" onClick={() => setMode("pick")}>
              뒤로
            </Button>
          </form>
        )}
      </section>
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
