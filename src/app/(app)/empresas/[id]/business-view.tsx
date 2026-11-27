"use client";

import { useState } from "react";
import { BusinessCard } from "@/components/business/business-card";
import { ContactProvider } from "@/components/business/contact-provider";
import type { Business } from "@/lib/business";
import type { ContactContext } from "@/server/messaging";

export function BusinessView({
  initial,
  city,
  contact,
}: {
  initial: Business;
  city: string;
  contact: ContactContext;
}) {
  const [business, setBusiness] = useState(initial);
  return (
    <ContactProvider value={contact}>
      <BusinessCard business={business} city={city} detail onChange={setBusiness} />
    </ContactProvider>
  );
}
