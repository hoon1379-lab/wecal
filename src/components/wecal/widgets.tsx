"use client";

import { eventDateKey, eventTimeLabel } from "@/lib/format";
import { addDays, todayKey, WEEKDAYS, weekdayIndex } from "@/lib/korean-calendar";
import { confirmedSeats, groupSameTimeEvents } from "@/lib/events";
import type { AppState, CalendarEvent } from "@/lib/types";

export function WidgetGallery({
  state,
  events,
  mergeSameTime,
}: {
  state: AppState;
  events: CalendarEvent[];
  mergeSameTime?: boolean;
}) {
  const today = todayKey();
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - weekdayIndex(today)));
  const todayEvents = events.filter((e) => eventDateKey(e.startTime) === today);
  const todayGroups = mergeSameTime
    ? groupSameTimeEvents(todayEvents)
    : todayEvents.map((event) => [event]);
  const poll = events.find((e) => e.hasPoll && e.capacityLimit);
  const seats = poll ? confirmedSeats(poll, state.responses) : 0;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <div className="rounded-2xl bg-zinc-900 p-3 text-white shadow-lg">
        <p className="text-[10px] uppercase tracking-wide text-zinc-400">4×1 슬림</p>
        <div className="mt-2 flex justify-between text-[10px]">
          {week.map((d, i) => (
            <div key={d} className="flex flex-col items-center gap-1">
              <span className={i === 0 ? "text-red-400" : i === 6 ? "text-sky-400" : ""}>
                {WEEKDAYS[i]}
              </span>
              <span className={d === today ? "rounded bg-white px-1 text-black" : ""}>
                {Number(d.slice(8))}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex gap-1 overflow-hidden">
          {todayGroups.slice(0, 3).map((group) => {
            const primary = group[0];
            const names = group
              .map((event) => state.calendars.find((calendar) => calendar.id === event.calendarId)?.name)
              .filter(Boolean)
              .join(" · ");
            const color =
              group.length > 1
                ? "#111111"
                : state.calendars.find((calendar) => calendar.id === primary.calendarId)?.color;
            return (
              <span
                key={group.map((event) => event.id).join("-")}
                className="truncate rounded px-1"
                style={{ background: color, fontSize: 8 }}
              >
                {names} · {primary.title}
              </span>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border bg-white p-3 shadow-lg">
        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">4×2 미디엄</p>
        <div className="mt-1 flex gap-1 text-[10px] font-bold">
          {["⭐All", "🏃Club", "💰Kye", "👥4-Max", "💼Work"].map((t) => (
            <span key={t} className="rounded bg-zinc-100 px-1 py-0.5">
              {t}
            </span>
          ))}
        </div>
        <table className="mt-2 w-full text-[10px]">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th>Time</th>
              <th>Event</th>
              <th>Members</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {todayGroups.slice(0, 3).map((group) => (
              <tr key={group.map((event) => event.id).join("-")} className="border-t">
                <td>{eventTimeLabel(group[0])}</td>
                <td>{group[0].title}</td>
                <td>{group[0].capacityLimit ? confirmedSeats(group[0], state.responses) : "—"}</td>
                <td>
                  {group[0].hasPoll ? (
                    <span className="text-blue-600">Vote</span>
                  ) : (
                    <span className="text-emerald-600">Pay</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-2xl bg-[#135D84] p-3 text-white shadow-lg">
        <p className="text-[10px] uppercase tracking-wide text-white/70">2×2 스몰</p>
        <p className="mt-2 text-xs">오늘 마감</p>
        <p className="text-2xl font-bold">
          {seats}/{poll?.capacityLimit ?? 10}
        </p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/20">
          <div
            className="h-full bg-white"
            style={{ width: `${Math.min(100, (seats / (poll?.capacityLimit ?? 10)) * 100)}%` }}
          />
        </div>
        <button type="button" className="mt-3 w-full rounded-md bg-white py-1 text-xs font-bold text-[#135D84]">
          Attending
        </button>
      </div>
    </div>
  );
}
