import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LocateBusiness } from "@/components/business/locate-business";
import { NoSiteNotice, OsmCredit } from "@/components/results/notice";
import type { Business } from "@/lib/business";
import { requireUser } from "@/server/auth";
import { unwrap } from "@/server/data";
import { getContactContext } from "@/server/messaging";
import { BusinessView } from "./business-view";

export const metadata: Metadata = { title: "Empresa" };

export default async function BusinessPage({ params }: PageProps<"/empresas/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase } = await requireUser();
  const business = unwrap(await supabase.rpc("get_business", { p_id: id })) as Business | null;
  if (!business) notFound();
  const contact = await getContactContext();

  return (
    <>
      <h1 className="sr-only">{business.name}</h1>
      <NoSiteNotice />
      <LocateBusiness business={business} />
      <BusinessView initial={business} contact={contact} />
      <OsmCredit />
    </>
  );
}
