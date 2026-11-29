import type { Metadata } from "next";
import { localDay } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import { getSettings, unwrap } from "@/server/data";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const { supabase } = await requireUser();
  const [settings, usage] = await Promise.all([
    getSettings(),
    supabase.from("api_usage").select("calls").eq("provider", "google").eq("day", localDay()),
  ]);
  const calls = (unwrap(usage) as { calls: number }[])[0]?.calls ?? 0;
  return (
    <>
      <h1 className="text-3xl font-bold sm:text-5xl">Configurações</h1>
      <SettingsForm
        settings={settings}
        googleKeyConfigured={Boolean(process.env.GOOGLE_PLACES_API_KEY)}
        googleCallsToday={calls}
      />
    </>
  );
}
