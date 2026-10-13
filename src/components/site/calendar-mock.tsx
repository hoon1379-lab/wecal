const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** 2026년 10월: 1일은 목요일. 랜딩용 장식 달력입니다. */
const CELLS: Array<{
  day?: number;
  holiday?: string;
  chips?: Array<{ label: string; color: string }>;
}> = [
  {},
  {},
  {},
  {},
  { day: 1 },
  { day: 2 },
  { day: 3, chips: [{ label: "정기런", color: "#ca8a04" }] },
  { day: 4 },
  { day: 5, chips: [{ label: "곗날", color: "#16a34a" }] },
  { day: 6 },
  { day: 7 },
  { day: 8 },
  { day: 9, holiday: "한글날" },
  { day: 10 },
  { day: 11 },
  { day: 12, chips: [{ label: "회식", color: "#ea580c" }] },
  { day: 13 },
  { day: 14 },
  { day: 15, chips: [{ label: "정기런", color: "#ca8a04" }] },
  { day: 16 },
  { day: 17 },
  { day: 18, chips: [{ label: "디데이", color: "#db2777" }] },
  { day: 19 },
  { day: 20 },
  { day: 21 },
  { day: 22 },
  { day: 23 },
  { day: 24, chips: [{ label: "정기런", color: "#ca8a04" }] },
  { day: 25 },
  { day: 26, chips: [{ label: "외근", color: "#7c3aed" }] },
  { day: 27 },
  { day: 28 },
  { day: 29 },
  { day: 30 },
  { day: 31 },
];

export function CalendarMock() {
  return (
    <div className="overflow-hidden rounded-3xl border border-white/70 bg-white shadow-[0_24px_80px_rgba(22,119,255,0.18)]">
      <div className="flex items-center justify-between border-b bg-[#1677FF] px-5 py-3 text-white">
        <p className="text-sm font-semibold">2026년 10월</p>
        <p className="text-xs text-white/80">일 · 월 · 주 · 겹쳐 보기</p>
      </div>
      <div className="grid grid-cols-7 border-b bg-[#F8FBFF] text-center text-[11px] font-semibold text-zinc-500">
        {WEEKDAYS.map((label, index) => (
          <div
            key={label}
            className={`py-2 ${index === 0 ? "text-red-500" : index === 6 ? "text-[#1677FF]" : ""}`}
          >
            {label}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 bg-white">
        {CELLS.map((cell, index) => {
          const sunday = index % 7 === 0;
          const saturday = index % 7 === 6;
          return (
            <div
              key={index}
              className="min-h-[4.5rem] border-r border-b border-zinc-100 p-1.5 last:border-r-0 sm:min-h-[5.25rem]"
            >
              {cell.day ? (
                <>
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-semibold ${
                        cell.holiday || sunday
                          ? "text-red-500"
                          : saturday
                            ? "text-[#1677FF]"
                            : "text-zinc-700"
                      }`}
                    >
                      {cell.day}
                    </span>
                    {cell.holiday ? (
                      <span className="rounded bg-red-50 px-1 text-[9px] font-medium text-red-500">
                        {cell.holiday}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {(cell.chips ?? []).map((chip) => (
                      <div
                        key={chip.label}
                        className="truncate rounded px-1 py-0.5 text-[9px] font-medium text-white"
                        style={{ background: chip.color }}
                      >
                        {chip.label}
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
