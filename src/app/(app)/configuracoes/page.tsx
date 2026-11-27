import type { Metadata } from "next";
import { getSettings } from "@/server/data";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const settings = await getSettings();
  return (
    <>
      <h1 className="text-2xl font-bold">Configurações</h1>
      <SettingsForm
        settings={settings}
        googleKeyConfigured={Boolean(process.env.GOOGLE_PLACES_API_KEY)}
      />
    </>
  );
}
