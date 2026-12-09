import { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import { LoaderCircle, CircleCheck, CircleAlert } from 'lucide-react';

const WEBHOOK_URL = 'https://18.227.48.132.sslip.io/webhook/zoning-report';

// City Hall, Lower Manhattan
const START = { lat: 40.7127, lng: -74.006 };
const START_ZOOM = 16;

function formatCoords({ lat, lng }) {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(5)}° ${ns}, ${Math.abs(lng).toFixed(5)}° ${ew}`;
}

function LotMark() {
  return (
    <svg viewBox="0 0 32 32" className="w-7 h-7 shrink-0" aria-hidden="true">
      <rect width="32" height="32" rx="7" className="fill-ink" />
      <path
        d="M7 10.5 21.5 7 25 21 10 25Z"
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="16" r="3.5" className="fill-lot" />
    </svg>
  );
}

export default function App() {
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [coords, setCoords] = useState(START);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | loading | success | error
  const [errorMessage, setErrorMessage] = useState('');

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const lookupIdRef = useRef(0);
  // The address and point of the last map click, to tell a picked lot from a typed address.
  const pickedRef = useRef(null);

  useEffect(() => {
    const initMap = () => {
      if (!mapContainerRef.current || mapInstanceRef.current) return;

      const map = L.map(mapContainerRef.current, { zoomControl: false }).setView(
        [START.lat, START.lng],
        START_ZOOM
      );
      L.control.zoom({ position: 'topright' }).addTo(map);

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      const lotIcon = L.divIcon({
        className: '',
        html:
          '<svg class="lot-pin" viewBox="0 0 34 46" aria-hidden="true">' +
          '<path d="M17 44C17 44 3 27.5 3 16.5a14 14 0 1 1 28 0C31 27.5 17 44 17 44Z"/>' +
          '<circle cx="17" cy="16.5" r="6"/>' +
          '</svg>',
        // The tip of the pin, not its centre, sits on the selected point.
        iconSize: [34, 46],
        iconAnchor: [17, 44],
      });

      const marker = L.marker([START.lat, START.lng], {
        icon: lotIcon,
        keyboard: false,
      }).addTo(map);

      map.on('click', async (e) => {
        const { lat, lng } = e.latlng;
        const lookupId = ++lookupIdRef.current;

        setCoords({ lat, lng });
        marker.setLatLng([lat, lng]);
        setStatus((s) => (s === 'loading' ? s : 'idle'));
        setIsGeocoding(true);

        let found = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
            { headers: { 'Accept-Language': 'en' } }
          );
          const data = await res.json();
          if (data && data.display_name) found = data.display_name;
        } catch {
          // Keep the coordinate fallback.
        }

        // A newer click has superseded this lookup.
        if (lookupId !== lookupIdRef.current) return;
        pickedRef.current = { address: found, lat, lng };
        setAddress(found);
        setIsGeocoding(false);
      });

      mapInstanceRef.current = map;
    };

    initMap();

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!address.trim()) return;

    setStatus('loading');
    setErrorMessage('');

    const picked =
      pickedRef.current && pickedRef.current.address === address
        ? pickedRef.current
        : null;

    let response;
    try {
      response = await fetch(WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: address.trim(),
          // Coordinates go along only while the address is the one the map
          // click produced. An edited or typed address is geocoded server-side.
          lat: picked ? picked.lat : null,
          lng: picked ? picked.lng : null,
          email: email.trim(),
        }),
      });
    } catch {
      setStatus('error');
      setErrorMessage(
        'The report service could not be reached. Check your connection and try again.'
      );
      return;
    }

    if (!response.ok) {
      // The workflow explains 400 and 404 responses in an `error` field.
      const data = await response.json().catch(() => null);
      setStatus('error');
      setErrorMessage(
        data?.error ||
          `The report service returned an error (${response.status}). Try again in a minute.`
      );
      return;
    }

    setSentTo(email.trim());
    setStatus('success');
  };

  const isLoading = status === 'loading';

  return (
    <div className="min-h-dvh flex flex-col lg:grid lg:h-dvh lg:grid-cols-[26rem_1fr] lg:grid-rows-[auto_1fr_auto]">
      <header className="lg:col-start-1 px-6 lg:px-8 py-4 lg:pt-7 lg:pb-0 flex items-center gap-2.5">
        <LotMark />
        <span className="brand text-[17px] leading-none">Zoning Reporter</span>
      </header>

      <section
        aria-label="Map"
        className="relative h-[48dvh] min-h-72 lg:h-auto lg:min-h-0 lg:col-start-2 lg:row-start-1 lg:row-span-3 border-y lg:border-y-0 lg:border-l border-line bg-ground"
      >
        <div ref={mapContainerRef} className="absolute inset-0 z-0" />
        <p className="absolute left-3 top-3 z-[1000] rounded-md border border-line bg-white/95 px-2.5 py-1.5 text-[13px] font-medium tabular-nums shadow-[0_1px_4px_rgb(20_33_61/0.12)]">
          {formatCoords(coords)}
        </p>
      </section>

      <main className="lg:col-start-1 lg:min-h-0 lg:overflow-y-auto px-6 lg:px-8 py-8 lg:py-10">
        <h1 className="title text-[28px] leading-[1.12] lg:text-[32px]">
          Get a zoning report for any lot
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          Click a lot on the map or type its address. An AI analysis assesses
          its commercial and logistics feasibility and emails you the report.
        </p>

        <form onSubmit={handleSubmit} className="mt-8">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="address" className="text-sm font-semibold">
              Address
            </label>
            <span
              aria-live="polite"
              className="text-[13px] text-muted flex items-center gap-1.5"
            >
              {isGeocoding && (
                <>
                  <LoaderCircle className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  Looking up address…
                </>
              )}
            </span>
          </div>
          <textarea
            id="address"
            required
            rows={3}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form.requestSubmit();
              }
            }}
            placeholder="e.g. 250 Broadway, New York, NY 10007"
            aria-describedby="address-hint"
            className="mt-2 block w-full resize-none rounded-lg border border-line bg-white px-3.5 py-3 text-[15px] leading-snug placeholder:text-muted/70 hover:border-muted/60 focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/15 transition-colors"
          />
          <p id="address-hint" className="mt-2 text-[13px] leading-snug text-muted">
            Filled in when you click the map. Edit it if it looks off.
          </p>

          <label htmlFor="email" className="mt-6 block text-sm font-semibold">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            aria-describedby="email-hint"
            className="mt-2 block w-full rounded-lg border border-line bg-white px-3.5 py-3 text-[15px] leading-snug placeholder:text-muted/70 hover:border-muted/60 focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/15 transition-colors"
          />
          <p id="email-hint" className="mt-2 text-[13px] leading-snug text-muted">
            The report is sent here. It is not used for anything else.
          </p>

          <button
            type="submit"
            disabled={isLoading || !address.trim() || !email.trim()}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-ink px-5 py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-[#1f3059] active:translate-y-px disabled:cursor-not-allowed disabled:bg-line disabled:text-muted cursor-pointer"
          >
            {isLoading ? (
              <>
                <LoaderCircle className="w-4 h-4 animate-spin" aria-hidden="true" />
                Generating report…
              </>
            ) : (
              'Generate report'
            )}
          </button>
        </form>

        {status === 'success' && (
          <div
            role="status"
            className="mt-5 flex items-start gap-3 rounded-lg bg-ok-bg px-4 py-3.5 text-sm"
          >
            <CircleCheck className="w-5 h-5 shrink-0 text-ok" aria-hidden="true" />
            <div>
              <p className="font-semibold text-ok">Report generated</p>
              <p className="mt-0.5 leading-snug">
                It is on its way to {sentTo}. Check the inbox in a minute or
                two.
              </p>
            </div>
          </div>
        )}

        {status === 'error' && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-3 rounded-lg bg-bad-bg px-4 py-3.5 text-sm"
          >
            <CircleAlert className="w-5 h-5 shrink-0 text-bad" aria-hidden="true" />
            <div>
              <p className="font-semibold text-bad">Report not generated</p>
              <p className="mt-0.5 leading-snug">{errorMessage}</p>
            </div>
          </div>
        )}
      </main>

      <footer className="lg:col-start-1 px-6 lg:px-8 py-5 text-[13px] leading-snug text-muted border-t border-line">
        <p>
          Reports are AI-generated and are not official zoning determinations.
        </p>
        <p className="mt-1.5">
          Built by Santiago Castro Mouriño with React, n8n, AWS and Google
          Gemini.
        </p>
      </footer>
    </div>
  );
}
