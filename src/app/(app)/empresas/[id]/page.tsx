import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GoogleCheck } from "@/components/business/google-check";
import { LocateBusiness } from "@/components/business/locate-business";
import { NoSiteNotice, OsmCredit } from "@/components/results/notice";
import type { Business } from "@/lib/business";
import { requireUser } from "@/server/auth";
import { googleAvailable, unwrap } from "@/server/data";
import { getContactContext } from "@/server/messaging";
import { BusinessView } from "./business-view";

export const metadata: Metadata = { title: "Empresa" };

export default async function BusinessPage({ params }: PageProps<"/empresas/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase } = await requireUser();
  const [result, contact, google] = await Promise.all([
    supabase.rpc("get_business", { p_id: id }),
    getContactContext(),
    googleAvailable(),
  ]);
  const business = unwrap(result) as Business | null;
  if (!business) notFound();

  return (
    <>
      <h1 className="sr-only">{business.name}</h1>
      <NoSiteNotice />
      <LocateBusiness business={business} />
      <BusinessView initial={business} contact={contact} />
      {google && !business.blocked && (
            <GoogleCheck businessId={business.id} savedPlaceId={business.google_place_id ?? null} />
          )}
      <OsmCredit />
    </>
  );
}
