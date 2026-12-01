import { useEffect } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { CATEGORY_COLOUR, type Coords, type Place, type PlaceCategory } from '../lib/places';


const iconCache = new Map<string, L.DivIcon>();
function pin(category: PlaceCategory, active: boolean) {
  const k = `${category}${active}`;
  if (!iconCache.has(k)) {
    iconCache.set(
      k,
      L.divIcon({
        className: '',
        html: `<div class="lm-pin ${active ? 'lm-pin-active' : ''}" style="background:${CATEGORY_COLOUR[category]}"></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 28],
        popupAnchor: [0, -26],
      }),
    );
  }
  return iconCache.get(k)!;
}
const youIcon = L.divIcon({ className: '', html: '<div class="lm-you"></div>', iconSize: [18, 18], iconAnchor: [9, 9] });

function Fit({ center, places }: { center: Coords; places: Place[] }) {
  const map = useMap();
  useEffect(() => {
    const pts: [number, number][] = [[center.lat, center.lon], ...places.slice(0, 25).map((p) => [p.lat, p.lon] as [number, number])];
    if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [32, 32], maxZoom: 16 });
    else map.setView([center.lat, center.lon], 14);
  }, [center, places, map]);
  return null;
}

function Focus({ place }: { place?: Place }) {
  const map = useMap();
  useEffect(() => {
    if (place) map.flyTo([place.lat, place.lon], Math.max(map.getZoom(), 15), { duration: 0.6 });
  }, [place, map]);
  return null;
}

export default function PlacesMap({
  center,
  places,
  activeId,
  onSelect,
}: {
  center: Coords;
  places: Place[];
  activeId?: string;
  onSelect: (id: string) => void;
}) {
  const active = places.find((p) => p.id === activeId);
  return (
    <MapContainer center={[center.lat, center.lon]} zoom={14} scrollWheelZoom={false} className="h-full w-full" attributionControl>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Fit center={center} places={places} />
      <Focus place={active} />
      <Marker position={[center.lat, center.lon]} icon={youIcon}>
        <Popup>Search centre</Popup>
      </Marker>
      {places.map((p) => (
        <Marker key={p.id} position={[p.lat, p.lon]} icon={pin(p.category, p.id === activeId)} eventHandlers={{ click: () => onSelect(p.id) }}>
          <Popup>
            <strong>{p.name}</strong>
            <br />
            {p.kind} · {p.distanceKm.toFixed(1)} km
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
