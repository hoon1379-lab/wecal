"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  fetchSharedState,
  mergeCalendarEvents,
  prefsFingerprint,
  remoteEventChanges,
  stateFingerprint,
} from "@/lib/shared-state";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import type { AppState } from "@/lib/types";

const CHANNEL = "wecal-shared";
const POLL_MS = 2500;

function describeRemoteChange(prev: AppState, next: AppState) {
  const me = next.currentUserId;
  for (const row of next.responses) {
    if (row.userId !== me || row.status !== "CONFIRMED") continue;
    const before = prev.responses.find(
      (item) => item.eventId === row.eventId && item.userId === me,
    );
    if (before?.status === "WAITLIST") {
      const event = next.events.find((item) => item.id === row.eventId);
      return `자리가 나서 「${event?.title ?? "일정"}」 참석이 확정되었습니다.`;
    }
  }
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

export type SetAppState = (next: AppState | ((prev: AppState) => AppState)) => void;

export function useSharedCalendar(initial: AppState) {
  const [state, setState] = useState(initial);
  const busyUntil = useRef(0);
  const prefsHoldUntil = useRef(0);
  const lastFingerprint = useRef(stateFingerprint(initial));
  const lastPrefsPrint = useRef(prefsFingerprint(initial));

  const apply = useCallback(
    (nextOrUpdater: AppState | ((prev: AppState) => AppState), source: "local" | "remote") => {
      setState((prev) => {
        const raw = typeof nextOrUpdater === "function" ? nextOrUpdater(prev) : nextOrUpdater;
        const holdPrefs = source === "remote" && Date.now() < prefsHoldUntil.current;
        const holdEvents =
          source === "remote" && Date.now() < Math.max(busyUntil.current, prefsHoldUntil.current);
        const incoming = {
          ...raw,
          calendarPrefs: holdPrefs ? prev.calendarPrefs : raw.calendarPrefs,
          events: holdEvents ? mergeCalendarEvents(prev.events, raw.events) : raw.events,
        };
        if (stateFingerprint(incoming) === stateFingerprint(prev)) return prev;
        if (source === "remote") {
          const message = describeRemoteChange(prev, incoming);
          if (message) toast.message(message);
        }
        lastFingerprint.current = stateFingerprint(incoming);
        const prefsPrint = prefsFingerprint(incoming);
        if (source === "local") {
          busyUntil.current = Date.now() + 4000;
          if (prefsPrint !== lastPrefsPrint.current) {
            prefsHoldUntil.current = Date.now() + 5000;
          }
          queueMicrotask(() => {
            try {
              new BroadcastChannel(CHANNEL).postMessage(incoming);
            } catch {
              /* ignore */
            }
          });
        }
        lastPrefsPrint.current = prefsPrint;
        return incoming;
      });
    },
    [],
  );

  const setLocalState = useCallback<SetAppState>(
    (next) => {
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
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "calendar_members" },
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
