export type PlaceCategory = 'hospital' | 'clinic' | 'lab' | 'pharmacy';

export type Place = {
  id: string;
  name: string;
  category: PlaceCategory;
  lat: number;
  lon: number;
  distanceKm: number;
  address?: string;
  phone?: string;
  website?: string;
  openingHours?: string;
  kind: string;
};

export const CATEGORY_COLOUR: Record<PlaceCategory, string> = {
  hospital: '#A2384B',
  clinic: '#6F5CB2',
  lab: '#3F7A50',
  pharmacy: '#B0761F',
};

export type Coords = { lat: number; lon: number; label?: string };

// Public Overpass servers are often busy, so try mirrors in turn.
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';

export function haversineKm(a: Coords, b: Coords) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Area name or postal code to coordinates, using OpenStreetMap Nominatim. */
export async function geocode(query: string, signal?: AbortSignal): Promise<Coords | null> {
  const q = query.trim();
  const params = new URLSearchParams({ format: 'jsonv2', limit: '1', q });
  // A six digit code is most likely an Indian PIN code.
  if (/^\d{6}$/.test(q)) params.set('countrycodes', 'in');
  const res = await fetch(`${NOMINATIM}?${params}`, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('geocode');
  const list = (await res.json()) as { lat: string; lon: string; display_name: string }[];
  if (!list.length) return null;
  return { lat: Number(list[0].lat), lon: Number(list[0].lon), label: list[0].display_name };
}

type OsmElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

function categorise(t: Record<string, string>): { category: PlaceCategory; kind: string } | null {
  if (t.healthcare === 'laboratory' || /laborator|diagnostic/i.test(t.name ?? '')) return { category: 'lab', kind: 'Diagnostic laboratory' };
  if (t.amenity === 'pharmacy' || t.healthcare === 'pharmacy' || t.shop === 'chemist')
    return { category: 'pharmacy', kind: t.shop === 'chemist' ? 'Medical store' : 'Pharmacy' };
  if (t.amenity === 'hospital' || t.healthcare === 'hospital') return { category: 'hospital', kind: 'Hospital' };
  if (t.amenity === 'clinic' || t.healthcare === 'clinic' || t.healthcare === 'centre') return { category: 'clinic', kind: 'Clinic' };
  if (t.amenity === 'doctors' || t.healthcare === 'doctor') return { category: 'clinic', kind: 'Doctor' };
  return null;
}

function address(t: Record<string, string>) {
  if (t['addr:full']) return t['addr:full'];
  const parts = [
    [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '),
    t['addr:suburb'] ?? t['addr:neighbourhood'],
    t['addr:city'] ?? t['addr:district'],
    t['addr:postcode'],
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : undefined;
}

export async function findPlaces(at: Coords, radiusKm: number, signal?: AbortSignal): Promise<Place[]> {
  const r = Math.round(radiusKm * 1000);
  const around = `(around:${r},${at.lat},${at.lon})`;
  const query = `[out:json][timeout:25];(
nwr${around}["amenity"~"^(clinic|doctors|hospital|pharmacy)$"];
nwr${around}["healthcare"~"^(clinic|doctor|centre|hospital|laboratory|pharmacy)$"];
nwr${around}["shop"="chemist"];
);out center tags 150;`;
  let data: { elements: OsmElement[] } | null = null;
  let busy = false;
  for (const url of OVERPASS) {
    try {
      const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: query }), signal });
      if (res.ok) {
        data = await res.json();
        break;
      }
      busy ||= res.status === 429 || res.status === 504;
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
    }
  }
  if (!data) {
    // Overpass unavailable: fall back to OpenStreetMap Nominatim search in the same area.
    const fallback = await nominatimPlaces(at, radiusKm, signal).catch(() => null);
    if (fallback?.length) return fallback;
    throw new Error(busy ? 'busy' : 'overpass');
  }
  const seen = new Set<string>();
  const places: Place[] = [];
  for (const el of data.elements ?? []) {
    const t = el.tags ?? {};
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (!t.name || lat === undefined || lon === undefined) continue;
    const c = categorise(t);
    if (!c) continue;
    const key = `${t.name}|${lat.toFixed(4)}|${lon.toFixed(4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    places.push({
      id: `${el.type}/${el.id}`,
      name: t.name,
      ...c,
      lat,
      lon,
      distanceKm: haversineKm(at, { lat, lon }),
      address: address(t),
      phone: t.phone ?? t['contact:phone'],
      website: t.website ?? t['contact:website'],
      openingHours: t.opening_hours,
    });
  }
  return places.sort((a, b) => a.distanceKm - b.distanceKm);
}

export function directionsUrl(p: Place) {
  return `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`;
}

export function osmUrl(p: Place) {
  return `https://www.openstreetmap.org/${p.id}`;
}

const NOMINATIM_QUERIES: { q: string; category: PlaceCategory; kind: string }[] = [
  { q: 'hospital', category: 'hospital', kind: 'Hospital' },
  { q: 'clinic', category: 'clinic', kind: 'Clinic' },
  { q: 'doctors', category: 'clinic', kind: 'Doctor' },
  { q: 'pharmacy', category: 'pharmacy', kind: 'Pharmacy' },
  { q: 'diagnostic laboratory', category: 'lab', kind: 'Diagnostic laboratory' },
];

type NominatimHit = { osm_type: string; osm_id: number; lat: string; lon: string; name?: string; display_name: string; type?: string; extratags?: Record<string, string> };

async function nominatimPlaces(at: Coords, radiusKm: number, signal?: AbortSignal): Promise<Place[]> {
  const dLat = radiusKm / 111;
  const dLon = radiusKm / (111 * Math.cos((at.lat * Math.PI) / 180));
  const viewbox = [at.lon - dLon, at.lat + dLat, at.lon + dLon, at.lat - dLat].join(',');
  const out: Place[] = [];
  const seen = new Set<string>();
  for (const { q, category, kind } of NOMINATIM_QUERIES) {
    const params = new URLSearchParams({ format: 'jsonv2', limit: '30', bounded: '1', viewbox, q, extratags: '1' });
    const res = await fetch(`${NOMINATIM}?${params}`, { signal, headers: { Accept: 'application/json' } });
    if (!res.ok) continue;
    for (const h of (await res.json()) as NominatimHit[]) {
      const id = `${h.osm_type}/${h.osm_id}`;
      if (seen.has(id) || !h.name) continue;
      seen.add(id);
      const lat = Number(h.lat);
      const lon = Number(h.lon);
      const t = h.extratags ?? {};
      out.push({
        id,
        name: h.name,
        category,
        kind,
        lat,
        lon,
        distanceKm: haversineKm(at, { lat, lon }),
        address: h.display_name.split(',').slice(1, 4).join(',').trim() || undefined,
        phone: t.phone ?? t['contact:phone'],
        website: t.website ?? t['contact:website'],
        openingHours: t.opening_hours,
      });
    }
  }
  return out.filter((p) => p.distanceKm <= radiusKm * 1.2).sort((a, b) => a.distanceKm - b.distanceKm);
}
