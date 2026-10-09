import { getState, markPaid, matchNamesToMembers } from "@/lib/store";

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

export async function POST(request: Request) {
  const body = (await request.json()) as { calendarId: string; csv: string };
  const rows = parseCsv(body.csv);
  const matched = matchNamesToMembers(rows.map((r) => r.name));
  for (const m of matched) markPaid(body.calendarId, m.id, "카뱅/토스 CSV");
  return Response.json({
    ok: true,
    matched: matched.map((m) => m.name),
    rows,
    state: getState(),
  });
}
