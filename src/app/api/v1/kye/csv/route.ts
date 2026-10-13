import { withSession } from "@/lib/api-session";
import { getAppState, markPaidApp, matchNames, requirePaidOfficerCalendar } from "@/lib/repository";

function parseCsv(text: string) {
  const lines = text.trim().split(/\r?\n/);
  const rows: { name: string; amount: number }[] = [];
  for (const line of lines.slice(1)) {
    const cols = line.split(",");
    if (cols.length < 3) continue;
    const amount = Number(String(cols[2]).replace(/[^\d.-]/g, ""));
    const name = (cols[4] ?? cols[cols.length - 1]).trim();
    if (name) rows.push({ name, amount: Math.abs(amount) });
  }
  return rows;
}

export const POST = withSession(async (request: Request) => {
  const body = (await request.json()) as { calendarId: string; csv: string };
  const gate = await requirePaidOfficerCalendar(body.calendarId);
  if ("error" in gate && gate.error) {
    return Response.json(gate, { status: 400 });
  }
  const rows = parseCsv(body.csv);
  const matched = await matchNames(rows.map((r) => r.name));
  for (const m of matched) {
    await markPaidApp(body.calendarId, m.id, "카뱅/토스 CSV");
  }
  return Response.json({
    ok: true,
    matched: matched.map((m) => m.name),
    rows,
    state: await getAppState(),
  });
});
