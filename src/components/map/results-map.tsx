"use client";

import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import L from "leaflet";
import "leaflet.markercluster";
import { useEffect, useMemo, useRef, useState } from "react";
import { Circle, GeoJSON, MapContainer, TileLayer, useMap } from "react-leaflet";
import type { Business } from "@/lib/business";
import { api } from "@/lib/client-api";
import type { MultiPolygon } from "@/lib/geo";
import { markerColor, markerLabel, type ColorMode } from "@/lib/map-colors";
import type { Region } from "@/lib/overpass";
import { TILES } from "./tiles";

type Outline = Parameters<typeof GeoJSON>[0]["data"];

export interface MapArea {
  /** Nulo na busca do estado inteiro. */
  ibgeCode: number | null;
  region: Region;
  /** Contornos dos bairros pesquisados. */
  neighborhoods: MultiPolygon[];
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function Markers({
  businesses,
  mode,
  selected,
  onSelect,
}: {
  businesses: Business[];
  mode: ColorMode;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const map = useMap();
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const group = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 45 });
    for (const b of businesses) {
      if (b.lat === null || b.lon === null) continue;
      const label = `${b.name}: ${markerLabel(b, mode)}`;
      const size = b.id === selected ? 30 : 22;
      const marker = L.marker([b.lat, b.lon], {
        title: label,
        alt: label,
        icon: L.divIcon({
          className: "",
          iconSize: [size, size],
          html: `<span data-marker="${escapeHtml(b.id)}" style="display:block;width:100%;height:100%;border-radius:50%;background:${markerColor(b, mode)};border:3px solid #fff;box-shadow:0 0 0 ${b.id === selected ? 3 : 1}px #10231f"></span>`,
        }),
      });
      marker.on("click keypress", () => select.current(b.id));
      group.addLayer(marker);
    }
    map.addLayer(group);
    return () => {
      map.removeLayer(group);
    };
  }, [map, businesses, mode, selected]);

  return null;
}

/** Enquadra a área pesquisada; sem contorno, enquadra os marcadores. */
function Fit({ outline, region, points }: { outline: Outline | null; region: Region; points: [number, number][] }) {
  const map = useMap();
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    if (region.type === "radius") {
      map.fitBounds(L.latLng(region.lat, region.lon).toBounds(region.meters * 2));
    } else if (outline) {
      map.fitBounds(L.geoJSON(outline).getBounds());
    } else {
      if (points.length > 0) map.fitBounds(L.latLngBounds(points), { maxZoom: 15 });
      return; // o contorno ainda pode chegar
    }
    done.current = true;
  }, [map, outline, region, points]);
  return null;
}

export default function ResultsMap({
  area,
  businesses,
  mode,
  selected,
  onSelect,
}: {
  area: MapArea;
  businesses: Business[];
  mode: ColorMode;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const { region, ibgeCode, neighborhoods } = area;
  const [city, setCity] = useState<Outline | null>(null);

  useEffect(() => {
    if (region.type !== "city") return;
    const controller = new AbortController();
    api<Outline>(`/api/municipios/${ibgeCode}/limite`, undefined, controller.signal)
      .then(setCity)
      // Sem o contorno o mapa continua funcionando.
      .catch(() => {});
    return () => controller.abort();
  }, [ibgeCode, region.type]);

  const outline = useMemo<Outline | null>(
    () =>
      region.type === "neighborhoods" && neighborhoods.length > 0
        ? { type: "MultiPolygon", coordinates: neighborhoods.flat() }
        : city,
    [region.type, neighborhoods, city],
  );
  const points = useMemo(
    () =>
      businesses.flatMap((b): [number, number][] =>
        b.lat !== null && b.lon !== null ? [[b.lat, b.lon]] : [],
      ),
    [businesses],
  );

  return (
    <MapContainer center={[-14.2, -51.9]} zoom={4} className="isolate size-full">
      <TileLayer {...TILES} />
      {outline && (
        <GeoJSON
          key={region.type + (city ? "1" : "0")}
          data={outline}
          style={{ color: "#0f6e5c", weight: 2, fillOpacity: 0.04 }}
          interactive={false}
        />
      )}
      {region.type === "radius" && (
        <Circle
          center={[region.lat, region.lon]}
          radius={region.meters}
          pathOptions={{ color: "#0f6e5c", fillOpacity: 0.04 }}
          interactive={false}
        />
      )}
      <Markers businesses={businesses} mode={mode} selected={selected} onSelect={onSelect} />
      <Fit outline={outline} region={region} points={points} />
    </MapContainer>
  );
}
