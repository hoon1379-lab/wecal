import * as memory from "./store";
import { getSupabase, isSupabaseConfigured } from "./supabase";

export interface PublicSiteStats {
  members: number;
  calendars: number;
  clubs: number;
  smallGroups: number;
  companies: number;
}

const EMPTY: PublicSiteStats = {
  members: 0,
  calendars: 0,
  clubs: 0,
  smallGroups: 0,
  companies: 0,
};

function asCount(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function formatCount(value: number) {
  return new Intl.NumberFormat("ko-KR").format(value);
}

export async function loadPublicSiteStats(): Promise<PublicSiteStats> {
  if (!isSupabaseConfigured()) return memory.publicUsageStats();
  try {
    const { data, error } = await getSupabase().rpc("public_site_stats");
    if (error || data == null) return memory.publicUsageStats();
    const parsed = typeof data === "string" ? (JSON.parse(data) as unknown) : data;
    const row = (parsed && typeof parsed === "object" ? parsed : {}) as Record<string, unknown>;
    return {
      members: asCount(row.members),
      calendars: asCount(row.calendars),
      clubs: asCount(row.clubs),
      smallGroups: asCount(row.smallGroups ?? row.small_groups),
      companies: asCount(row.companies),
    };
  } catch {
    return memory.publicUsageStats();
  }
}

export function statsOrEmpty(stats?: PublicSiteStats | null): PublicSiteStats {
  return stats ?? EMPTY;
}
