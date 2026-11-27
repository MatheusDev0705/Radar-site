"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useState } from "react";
import { Circle, CircleMarker, GeoJSON, MapContainer, TileLayer, useMap, useMapEvents } from "react-leaflet";
import type { LatLon } from "@/lib/geo";
import { api } from "@/lib/client-api";
import { TILES } from "./tiles";

type Outline = Parameters<typeof GeoJSON>[0]["data"];

function Picker({ onPick }: { onPick: (point: LatLon) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lon: e.latlng.lng }) });
  return null;
}

function FitTo({ outline }: { outline: Outline | null }) {
  const map = useMap();
  useEffect(() => {
    if (outline) map.fitBounds(L.geoJSON(outline).getBounds());
  }, [map, outline]);
  return null;
}

/** Toque no mapa para marcar o centro do raio. */
export default function RadiusMap({
  ibgeCode,
  center,
  meters,
  onPick,
}: {
  ibgeCode: number;
  center: LatLon | null;
  meters: number;
  onPick: (point: LatLon) => void;
}) {
  const [outline, setOutline] = useState<Outline | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api<Outline>(`/api/municipios/${ibgeCode}/limite`, undefined, controller.signal)
      .then(setOutline)
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [ibgeCode]);

  return (
    <div className="space-y-2">
      {error && <p role="alert" className="text-danger">{error}</p>}
      <MapContainer center={[-14.2, -51.9]} zoom={4} className="isolate h-72 w-full rounded-xl">
        <TileLayer {...TILES} />
        {outline && <GeoJSON data={outline} style={{ color: "#0f6e5c", fill: false, weight: 2 }} />}
        <FitTo outline={outline} />
        <Picker onPick={onPick} />
        {center && (
          <>
            <Circle center={[center.lat, center.lon]} radius={meters} pathOptions={{ color: "#f2a93b" }} />
            <CircleMarker center={[center.lat, center.lon]} radius={6} pathOptions={{ color: "#10231f", fillOpacity: 1 }} />
          </>
        )}
      </MapContainer>
    </div>
  );
}
