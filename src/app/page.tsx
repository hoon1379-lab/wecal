import { redirect } from "next/navigation";
import { LandingPage } from "@/components/site/landing";
import { appCalendarPath } from "@/lib/site";
import { loadPublicSiteStats } from "@/lib/site-stats";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ calendar?: string }>;
}) {
  const { calendar } = await searchParams;
  if (calendar) redirect(appCalendarPath(calendar));
  const stats = await loadPublicSiteStats();
  return <LandingPage stats={stats} />;
}
