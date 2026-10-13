import { redirect } from "next/navigation";
import { LandingPage } from "@/components/site/landing";
import { appCalendarPath } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ calendar?: string }>;
}) {
  const { calendar } = await searchParams;
  if (calendar) redirect(appCalendarPath(calendar));
  return <LandingPage />;
}
