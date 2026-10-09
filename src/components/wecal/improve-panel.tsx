"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AppState } from "@/lib/types";

export function ImprovePanel({
  state,
  onState,
  embedded = false,
}: {
  state: AppState;
  onState: (state: AppState) => void;
  embedded?: boolean;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    const res = await fetch("/api/v1/improvements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body }),
    });
    const json = (await res.json()) as { error?: string; state?: AppState };
    setSaving(false);
    if (!res.ok || json.error) {
      toast.error(json.error ?? "제안을 저장하지 못했습니다.");
      return;
    }
    if (json.state) onState(json.state);
    setTitle("");
    setBody("");
    toast.success("개선 제안을 남겼습니다.");
  }

  return (
    <section className={embedded ? "space-y-0" : "mt-4 rounded-xl border bg-white p-4"}>
      <h3 className="font-semibold">개선해주세요</h3>
      <p className="mt-1 text-xs text-muted-foreground">제목과 내용만 적으면 됩니다.</p>
      <Label className="mt-4 block">제목</Label>
      <Input
        className="mt-1"
        value={title}
        maxLength={80}
        placeholder="어떤 점을 바꾸면 좋을까요?"
        onChange={(event) => setTitle(event.target.value)}
      />
      <Label className="mt-3 block">내용</Label>
      <Textarea
        className="mt-1 min-h-28"
        value={body}
        maxLength={1000}
        placeholder="쓰고 싶은 내용을 적어 주세요."
        onChange={(event) => setBody(event.target.value)}
      />
      <div className="mt-3 flex justify-end">
        <Button
          className="bg-[#1677FF]"
          disabled={saving || !title.trim() || !body.trim()}
          onClick={submit}
        >
          {saving ? "보내는 중..." : "보내기"}
        </Button>
      </div>
      <div className="mt-6 space-y-3">
        {state.improvements.length === 0 ? (
          <p className="text-sm text-muted-foreground">아직 남겨진 제안이 없습니다.</p>
        ) : (
          state.improvements.map((item) => {
            const author = state.members.find((member) => member.id === item.createdBy);
            return (
              <article key={item.id} className="rounded-lg border px-3 py-3">
                <p className="font-semibold">{item.title}</p>
                <p className="mt-1 text-sm whitespace-pre-wrap">{item.body}</p>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {author?.name ?? "멤버"} · {item.createdAt.slice(0, 10)}
                </p>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
