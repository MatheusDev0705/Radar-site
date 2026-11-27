"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BusinessCard } from "@/components/business/business-card";
import { ContactProvider } from "@/components/business/contact-provider";
import type { Business } from "@/lib/business";
import type { ContactContext } from "@/server/messaging";

export function BusinessView({
  initial,
  city,
  contact,
  inLead = false,
}: {
  initial: Business;
  city: string;
  contact: ContactContext;
  /** Na tela do lead, mudanças atualizam o histórico. */
  inLead?: boolean;
}) {
  const router = useRouter();
  const [business, setBusiness] = useState(initial);
  return (
    <ContactProvider value={contact}>
      <BusinessCard
        business={business}
        city={city}
        detail
        inLead={inLead}
        onChange={(next) => {
          setBusiness(next);
          if (inLead) router.refresh();
        }}
      />
    </ContactProvider>
  );
}
