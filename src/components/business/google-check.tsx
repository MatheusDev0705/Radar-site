"use client";

import { ExternalLink, Search } from "lucide-react";
import { useState, useTransition } from "react";
import { checkOnGoogle, confirmPlace } from "@/app/(app)/google-actions";
import type { GooglePlace } from "@/lib/google";

export function GoogleCheck({
  businessId,
  savedPlaceId,
}: {
  businessId: string;
  savedPlaceId: string | null;
}) {
  const [places, setPlaces] = useState<GooglePlace[] | null>(null);
  const [saved, setSaved] = useState(savedPlaceId);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <section className="card space-y-3" aria-label="Conferência no Google">
      <button
        type="button"
        className="btn-secondary w-full sm:w-auto"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await checkOnGoogle(businessId);
            setError(result.ok ? "" : result.message);
            if (result.ok) setPlaces(result.places);
          })
        }
      >
        <Search aria-hidden className="size-4" />
        {pending ? "Consultando…" : "Conferir no Google"}
      </button>
      {error && <p role="alert" className="text-danger">{error}</p>}
      {places?.length === 0 && <p>O Google não achou nada com este nome e endereço.</p>}
      {places && places.length > 0 && (
        <>
          <ul className="divide-y divide-line">
            {places.map((place) => (
              <li key={place.placeId} className="space-y-1 py-3">
                <p className="font-bold">{place.name}</p>
                <p className="text-sm">{place.address}</p>
                <p className="text-sm">
                  {[
                    place.phone,
                    place.status,
                    place.rating !== null &&
                      `Nota ${place.rating.toLocaleString("pt-BR")} (${place.ratingCount} avaliações)`,
                  ].filter(Boolean).join(" · ")}
                </p>
                <p className="text-sm font-semibold">
                  {place.website ? (
                    <a href={place.website} target="_blank" rel="noreferrer" className="break-all underline">
                      Tem site: {place.website}
                    </a>
                  ) : (
                    "O Google não mostra site."
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  {place.mapsUrl && (
                    <a href={place.mapsUrl} target="_blank" rel="noreferrer" className="btn-secondary text-sm">
                      Abrir no Maps <ExternalLink aria-hidden className="size-4" />
                    </a>
                  )}
                  <button
                    type="button"
                    className="btn-secondary text-sm"
                    disabled={saved === place.placeId}
                    onClick={() =>
                      startTransition(async () => {
                        const result = await confirmPlace(businessId, place.placeId);
                        setError(result.ok ? "" : result.message);
                        if (result.ok) setSaved(place.placeId);
                      })
                    }
                  >
                    {saved === place.placeId ? "Vinculada" : "É esta empresa"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {/* Atribuição exigida pelo Google. */}
          <p translate="no" className="text-sm text-[#5e5e5e]">Google Maps</p>
        </>
      )}
    </section>
  );
}
