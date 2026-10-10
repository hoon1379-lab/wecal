"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  fetchSharedState,
  prefsFingerprint,
  remoteEventChanges,
  stateFingerprint,
} from "@/lib/shared-state";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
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
  const prefsHoldUntil = useRef(0);
  const lastFingerprint = useRef(stateFingerprint(initial));
  const lastPrefsPrint = useRef(prefsFingerprint(initial));

  const apply = useCallback((next: AppState, source: "local" | "remote") => {
    let applied: AppState | null = null;
    setState((prev) => {
      const incoming =
        source === "remote" && Date.now() < prefsHoldUntil.current
          ? { ...next, calendarPrefs: prev.calendarPrefs }
          : next;
      if (stateFingerprint(incoming) === stateFingerprint(prev)) return prev;
      if (source === "remote" && Date.now() < busyUntil.current) return prev;
      if (source === "remote") {
        const message = describeRemoteChange(prev, incoming);
        if (message) toast.message(message);
      }
      applied = incoming;
      return incoming;
    });
    if (!applied) return;
    lastFingerprint.current = stateFingerprint(applied);
    const prefsPrint = prefsFingerprint(applied);
    if (source === "local") {
      busyUntil.current = Date.now() + 900;
      if (prefsPrint !== lastPrefsPrint.current) {
        prefsHoldUntil.current = Date.now() + 2800;
      }
      try {
        new BroadcastChannel(CHANNEL).postMessage(applied);
      } catch {
        /* ignore */
      }
    }
    lastPrefsPrint.current = prefsPrint;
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
    if (!isSupabaseConfigured()) return;
    const client = getSupabase();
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
