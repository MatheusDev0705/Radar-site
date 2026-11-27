"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client-api";
import type { Region } from "@/lib/overpass";

/** Refaz a busca sem usar o cache. */
export function RefreshButton(search: {
  ibgeCode: number | null;
  niches: string[];
  sources: string[];
  region: Region;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  return (
    <>
      <button
        type="button"
        className="btn-secondary text-sm"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          try {
            const { id } = await api<{ id: string }>("/api/searches", { ...search, force: true });
            router.push(`/buscas/${id}`);
          } catch (e) {
            setError((e as Error).message);
            setPending(false);
          }
        }}
      >
        <RefreshCw aria-hidden className="size-4" /> Atualizar
      </button>
      {error && <p role="alert" className="w-full text-danger">{error}</p>}
    </>
  );
}
