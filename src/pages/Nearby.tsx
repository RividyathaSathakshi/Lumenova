import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { Clock, ExternalLink, Globe, LocateFixed, MapPin, Navigation, Phone, Search, ShieldCheck } from 'lucide-react';
import { EmptyState, Notice, PageHeader, Segmented } from '../components/ui';
import { CATEGORY_COLOUR, directionsUrl, findPlaces, geocode, osmUrl, type Coords, type Place, type PlaceCategory } from '../lib/places';

const PlacesMap = lazy(() => import('../components/PlacesMap'));

const CATS: { value: PlaceCategory; label: string }[] = [
  { value: 'hospital', label: 'Hospitals' },
  { value: 'clinic', label: 'Clinics' },
  { value: 'lab', label: 'Diagnostic labs' },
  { value: 'pharmacy', label: 'Pharmacies' },
];

type Status = 'idle' | 'locating' | 'searching' | 'done' | 'error';

function PlaceCard({ p, active, onSelect }: { p: Place; active: boolean; onSelect: () => void }) {
  return (
    <li>
      <article
        className={`card p-4 transition-shadow ${active ? 'ring-2 ring-lavender-400' : ''}`}
        onMouseEnter={onSelect}
      >
        <button type="button" className="w-full text-left" onClick={onSelect} aria-label={`Show ${p.name} on the map`}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold">{p.name}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-3">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CATEGORY_COLOUR[p.category] }} aria-hidden />
                {p.kind}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-lavender-50 px-2.5 py-1 text-xs font-semibold text-lavender-700">
              {p.distanceKm < 1 ? `${Math.round(p.distanceKm * 1000)} m` : `${p.distanceKm.toFixed(1)} km`}
            </span>
          </div>
        </button>
        <dl className="mt-3 flex flex-col gap-1.5 text-xs text-ink-2">
          {p.address && (
            <div className="flex gap-2">
              <dt className="sr-only">Address</dt>
              <MapPin size={14} className="mt-0.5 shrink-0 text-ink-4" aria-hidden />
              <dd>{p.address}</dd>
            </div>
          )}
          {p.openingHours && (
            <div className="flex gap-2">
              <dt className="sr-only">Listed opening hours</dt>
              <Clock size={14} className="mt-0.5 shrink-0 text-ink-4" aria-hidden />
              <dd>
                {p.openingHours} <span className="text-ink-4">(listed on OpenStreetMap, please confirm)</span>
              </dd>
            </div>
          )}
          {p.phone && (
            <div className="flex gap-2">
              <dt className="sr-only">Phone</dt>
              <Phone size={14} className="mt-0.5 shrink-0 text-ink-4" aria-hidden />
              <dd>
                <a className="font-semibold text-lavender-700 hover:underline" href={`tel:${p.phone.split(';')[0].replace(/\s+/g, '')}`}>
                  {p.phone.split(';')[0]}
                </a>
              </dd>
            </div>
          )}
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          <a className="btn btn-soft btn-sm" href={directionsUrl(p)} target="_blank" rel="noreferrer">
            <Navigation size={14} aria-hidden /> Directions
          </a>
          {p.website && (
            <a className="btn btn-secondary btn-sm" href={p.website} target="_blank" rel="noreferrer">
              <Globe size={14} aria-hidden /> Website
            </a>
          )}
          <a className="btn btn-ghost btn-sm" href={osmUrl(p)} target="_blank" rel="noreferrer">
            <ExternalLink size={14} aria-hidden /> Source
          </a>
        </div>
      </article>
    </li>
  );
}

export default function Nearby() {
  const [center, setCenter] = useState<Coords | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  const [area, setArea] = useState('');
  const [radius, setRadius] = useState<'2' | '5' | '10'>('5');
  const [cats, setCats] = useState<Set<PlaceCategory>>(new Set(['hospital', 'clinic', 'lab', 'pharmacy']));
  const [active, setActive] = useState<string>();
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  async function search(at: Coords, km = Number(radius)) {
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setCenter(at);
    setStatus('searching');
    setError('');
    setActive(undefined);
    try {
      const list = await findPlaces(at, km, ctrl.signal);
      setPlaces(list);
      setStatus('done');
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      setStatus('error');
      setError(
        (e as Error).message === 'busy'
          ? 'The OpenStreetMap service is busy right now. Please try again in a minute.'
          : 'We could not load places from OpenStreetMap. Check your connection and try again.',
      );
    }
  }

  function locateMe() {
    if (!('geolocation' in navigator)) {
      setStatus('error');
      setError('Location is not available in this browser. Search by area or PIN code instead.');
      return;
    }
    setStatus('locating');
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => search({ lat: pos.coords.latitude, lon: pos.coords.longitude, label: 'Your current location' }),
      (err) => {
        setStatus('error');
        setError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was not given. You can search by area or PIN code instead.'
            : 'We could not get your location. Please search by area or PIN code.',
        );
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 },
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!area.trim()) return;
    setStatus('searching');
    setError('');
    try {
      const at = await geocode(area);
      if (!at) {
        setStatus('error');
        setError(`We could not find "${area.trim()}". Try a nearby area name, city or 6 digit PIN code.`);
        return;
      }
      await search(at);
    } catch {
      setStatus('error');
      setError('We could not look up that area. Check your connection and try again.');
    }
  }

  const visible = places.filter((p) => cats.has(p.category));
  const busy = status === 'locating' || status === 'searching';

  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Nearby Healthcare" title="Find care near you">
        Hospitals, clinics, diagnostic laboratories and pharmacies from OpenStreetMap.
      </PageHeader>

      <div className="card card-pad flex flex-col gap-5">
        <div className="grid gap-4 lg:grid-cols-[auto_1fr] lg:items-center">
          <button type="button" className="btn btn-primary" onClick={locateMe} disabled={busy}>
            <LocateFixed size={16} aria-hidden /> {status === 'locating' ? 'Finding you' : 'Use my current location'}
          </button>
          <form onSubmit={onSubmit} className="flex gap-2" role="search">
            <label htmlFor="area" className="sr-only">Area or PIN code</label>
            <div className="relative flex-1">
              <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-4" aria-hidden />
              <input id="area" className="input pl-10" placeholder="Area, city or PIN code, for example 560001" value={area} onChange={(e) => setArea(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-secondary" disabled={busy || !area.trim()}>
              Search
            </button>
          </form>
        </div>
        <p className="flex items-start gap-2 text-xs leading-relaxed text-ink-3">
          <ShieldCheck size={14} className="mt-0.5 shrink-0 text-sage-600" aria-hidden />
          Your browser asks before sharing your location. It is only used to search OpenStreetMap for nearby places and is
          not saved. Area searches are sent to OpenStreetMap Nominatim.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Place types" className="flex flex-wrap gap-1.5">
            {CATS.map((c) => (
              <button
                key={c.value}
                type="button"
                className="chip"
                aria-pressed={cats.has(c.value)}
                onClick={() =>
                  setCats((s) => {
                    const n = new Set(s);
                    if (n.has(c.value)) n.delete(c.value);
                    else n.add(c.value);
                    return n;
                  })
                }
              >
                <span className="h-2.5 w-2.5 rounded-full ring-2 ring-white" style={{ backgroundColor: CATEGORY_COLOUR[c.value] }} aria-hidden />
                {c.label}
              </button>
            ))}
          </div>
          <Segmented
            label="Search radius"
            value={radius}
            onChange={(r) => {
              setRadius(r);
              if (center) search(center, Number(r));
            }}
            options={[
              { value: '2', label: '2 km' },
              { value: '5', label: '5 km' },
              { value: '10', label: '10 km' },
            ]}
          />
        </div>
      </div>

      {error && <Notice kind="warning">{error}</Notice>}

      {!center && status !== 'searching' && !error && (
        <EmptyState icon={<MapPin size={24} strokeWidth={1.75} />} title="Choose where to search">
          Use your current location or type an area to see places on the map.
        </EmptyState>
      )}

      {center && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <motion.div
            className="h-[320px] w-full min-w-0 overflow-hidden rounded-3xl shadow-soft sm:h-[420px] lg:sticky lg:top-8 lg:h-[560px]"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Suspense fallback={<div className="skeleton h-full w-full rounded-3xl" />}>
              <PlacesMap center={center} places={visible} activeId={active} onSelect={setActive} />
            </Suspense>
          </motion.div>
          <div className="flex flex-col gap-3">
            {center.label && <p className="truncate text-xs text-ink-3">Near {center.label}</p>}
            {status === 'searching' ? (
              <ul className="flex flex-col gap-3" aria-busy="true" aria-label="Loading places">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="card flex flex-col gap-2 p-4">
                    <div className="skeleton h-4 w-1/2" />
                    <div className="skeleton h-3 w-1/3" />
                    <div className="skeleton mt-2 h-8 w-28 rounded-full" />
                  </li>
                ))}
              </ul>
            ) : visible.length ? (
              <>
                <p className="text-sm text-ink-3" aria-live="polite">
                  {visible.length} place{visible.length === 1 ? '' : 's'} within {radius} km
                </p>
                <ul className="flex flex-col gap-3">
                  {visible.slice(0, 40).map((p) => (
                    <PlaceCard key={p.id} p={p} active={p.id === active} onSelect={() => setActive(p.id)} />
                  ))}
                </ul>
              </>
            ) : (
              status === 'done' && (
                <EmptyState icon={<MapPin size={24} strokeWidth={1.75} />} title="No listed places found">
                  OpenStreetMap has no matching places here. Try a larger radius or a different area.
                </EmptyState>
              )
            )}
          </div>
        </div>
      )}

      <Notice>
        Listings come from OpenStreetMap volunteers and can be incomplete or out of date. Always confirm opening hours
        and services by phone. Lumenova does not recommend specific providers or medicines.
      </Notice>
    </div>
  );
}
