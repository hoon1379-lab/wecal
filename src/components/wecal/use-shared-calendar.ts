"use client";

import { createClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  fetchSharedState,
  remoteEventChanges,
  stateFingerprint,
} from "@/lib/shared-state";
import type { AppState } from "@/lib/types";

const CHANNEL = "wecal-shared";
const POLL_MS = 2500;

function describeRemoteChange(prev: AppState, next: AppState) {
  const { added, updated, removed } = remoteEventChanges(prev, next);
  const titles = [
    ...added.map((event) => event.title),
    ...updated.map((event) => event.title),
    ...removed.map((event) => event.title),
  ].filter(Boolean);
  if (titles.length === 1) return `다른 멤버가 「${titles[0]}」을 반영했습니다.`;
  if (titles.length > 1) return `다른 멤버가 일정 ${titles.length}건을 반영했습니다.`;
  return null;
}

export function useSharedCalendar(initial: AppState) {
  const [state, setState] = useState(initial);
  const busyUntil = useRef(0);
  const lastFingerprint = useRef(stateFingerprint(initial));

  const apply = useCallback((next: AppState, source: "local" | "remote") => {
    const nextPrint = stateFingerprint(next);
    if (nextPrint === lastFingerprint.current) return;
    if (source === "remote" && Date.now() < busyUntil.current) return;
    setState((prev) => {
      if (stateFingerprint(next) === stateFingerprint(prev)) return prev;
      if (source === "remote") {
        const message = describeRemoteChange(prev, next);
        if (message) toast.message(message);
      }
      return next;
    });
    lastFingerprint.current = nextPrint;
    if (source === "local") {
      busyUntil.current = Date.now() + 900;
      try {
        new BroadcastChannel(CHANNEL).postMessage(next);
      } catch {
        /* ignore */
      }
    }
  }, []);

  const setLocalState = useCallback(
    (next: AppState) => {
      apply(next, "local");
    },
    [apply],
  );

  const pull = useCallback(async () => {
    const next = await fetchSharedState();
    if (next) apply(next, "remote");
  }, [apply]);

  useEffect(() => {
    const syncIfVisible = () => {
      if (document.visibilityState === "visible") void pull();
    };
    document.addEventListener("visibilitychange", syncIfVisible);
    window.addEventListener("focus", syncIfVisible);
    const timer = window.setInterval(syncIfVisible, POLL_MS);
    return () => {
      document.removeEventListener("visibilitychange", syncIfVisible);
      window.removeEventListener("focus", syncIfVisible);
      window.clearInterval(timer);
    };
  }, [pull]);

  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel(CHANNEL);
      channel.onmessage = (event: MessageEvent<AppState>) => {
        if (event.data?.events) apply(event.data, "remote");
      };
    } catch {
      channel = null;
    }
    return () => channel?.close();
  }, [apply]);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return;
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const live = client
      .channel("wecal-live-events")
      .on("postgres_changes", { event: "*", schema: "public", table: "events" }, () => {
        void pull();
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "poll_responses" },
        () => {
          void pull();
        },
      )
      .subscribe();
    return () => {
      void client.removeChannel(live);
    };
  }, [pull]);

  return [state, setLocalState] as const;
}
