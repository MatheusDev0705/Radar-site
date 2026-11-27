/** Pontos no formato GeoJSON: [longitude, latitude]. */
export type Position = [number, number];
export type Ring = Position[];
/** Lista de polígonos; cada um tem o contorno e, depois, os buracos. */
export type MultiPolygon = Ring[][];

export interface LatLon {
  lat: number;
  lon: number;
}

export function distanceMeters(a: LatLon, b: LatLon): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

function inRing(point: LatLon, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (
      yi > point.lat !== yj > point.lat &&
      point.lon < ((xj - xi) * (point.lat - yi)) / (yj - yi) + xi
    ) {
      inside = !inside;
    }
  }
  return inside;
}

export function pointInPolygons(point: LatLon, polygons: MultiPolygon): boolean {
  return polygons.some(
    ([outer, ...holes]) => inRing(point, outer) && !holes.some((hole) => inRing(point, hole)),
  );
}

/** Simplificação de Douglas-Peucker. A tolerância é em graus. */
export function simplifyRing(ring: Ring, tolerance: number): Ring {
  if (ring.length <= 4) return ring;
  const keep = new Array<boolean>(ring.length).fill(false);
  keep[0] = keep[ring.length - 1] = true;
  const stack: [number, number][] = [[0, ring.length - 1]];

  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    const [ax, ay] = ring[start];
    const [bx, by] = ring[end];
    const length = Math.hypot(bx - ax, by - ay);
    let farthest = -1;
    let max = tolerance;
    for (let i = start + 1; i < end; i++) {
      const [x, y] = ring[i];
      const distance =
        length === 0
          ? Math.hypot(x - ax, y - ay)
          : Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length;
      if (distance > max) {
        max = distance;
        farthest = i;
      }
    }
    if (farthest !== -1) {
      keep[farthest] = true;
      stack.push([start, farthest], [farthest, end]);
    }
  }

  const result = ring.filter((_, i) => keep[i]);
  return result.length >= 4 ? result : ring;
}

const same = (a: Position, b: Position) => a[0] === b[0] && a[1] === b[1];

/**
 * Junta os trechos de contorno de uma relação do OpenStreetMap em anéis
 * fechados. Trechos que não fecham são descartados.
 */
export function assembleRings(segments: Ring[]): Ring[] {
  const pending = segments.filter((s) => s.length > 1).map((s) => [...s]);
  const rings: Ring[] = [];

  while (pending.length > 0) {
    let ring = pending.shift()!;
    while (!same(ring[0], ring[ring.length - 1])) {
      const end = ring[ring.length - 1];
      const index = pending.findIndex((s) => same(s[0], end) || same(s[s.length - 1], end));
      if (index === -1) break;
      const [next] = pending.splice(index, 1);
      if (!same(next[0], end)) next.reverse();
      ring = ring.concat(next.slice(1));
    }
    if (ring.length >= 4 && same(ring[0], ring[ring.length - 1])) rings.push(ring);
  }
  return rings;
}
