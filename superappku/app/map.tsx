"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as MapInstance, Marker, GeoJSONSource } from "mapbox-gl";
import { MapPin, LocateFixed, Search } from "lucide-react";
import { demoBounds, demoPoints, findDemoPlaces, type Point, type Quote } from "@/lib/shared";
import { api } from "@/lib/browser";

type MarkerPoint = Pick<Point, "lat" | "lng">;
const endpointColor = (destination: boolean) =>
  destination ? "#a34824" : "#0b504c";
function DemoMap({
  points,
  route,
  driver,
  onPick,
  destinationOnly = false,
}: {
  points: Point[];
  destinationOnly?: boolean;
  route?: Quote["route"];
  driver?: MarkerPoint;
  onPick?: (point: Point) => void;
}) {
  const coords = [
    ...(route || []),
    ...points.map((p) => [p.lng, p.lat]),
    ...(driver ? [[driver.lng, driver.lat]] : []),
  ];
  const range =
    coords.length > 1
      ? coords
      : [...coords, [107.305, -6.728], [107.51, -6.852]];
  const west = Math.min(...range.map((p) => p[0])) - 0.009;
  const east = Math.max(...range.map((p) => p[0])) + 0.009;
  const south = Math.min(...range.map((p) => p[1])) - 0.009;
  const north = Math.max(...range.map((p) => p[1])) + 0.009;
  const xy = (lng: number, lat: number) => [
    ((lng - west) / (east - west)) * 600,
    ((north - lat) / (north - south)) * 300,
  ];
  return (
    <div className="demo-map">
      <svg
        viewBox="0 0 600 300"
        preserveAspectRatio="none"
        role={onPick ? "presentation" : "img"}
        aria-label="Peta skematis Mode Demo"
        onPointerUp={
          onPick
            ? (event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                const lng =
                  west +
                  ((event.clientX - rect.left) / rect.width) * (east - west);
                const lat =
                  north -
                  ((event.clientY - rect.top) / rect.height) * (north - south);
                onPick({ lng, lat, label: `Titik pin · ${lat.toFixed(5)}, ${lng.toFixed(5)}` });
              }
            : undefined
        }
      >
        <defs>
          <pattern
            id="grid"
            width="30"
            height="30"
            patternUnits="userSpaceOnUse"
          >
            <path d="M30 0H0V30" fill="none" stroke="#cfded4" />
          </pattern>
        </defs>
        <rect width="600" height="300" fill="#eaf2e9" />
        <rect width="600" height="300" fill="url(#grid)" />
        {route && (
          <polyline
            points={route.map(([lng, lat]) => xy(lng, lat).join(",")).join(" ")}
            fill="none"
            stroke="#14786d"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {points.map(({ lng, lat }, i) => {
          const [x, y] = xy(lng, lat);
          const isDestination = destinationOnly || i === 1;
          return (
            <g key={i}>
              <circle
                cx={x}
                cy={y}
                r="10"
                fill={endpointColor(isDestination)}
                stroke="white"
                strokeWidth="3"
              />
              <text
                x={x}
                y={y + 4}
                fill="white"
                fontSize="10"
                textAnchor="middle"
              >
                {isDestination ? "B" : "A"}
              </text>
            </g>
          );
        })}
        {driver &&
          (() => {
            const [x, y] = xy(driver.lng, driver.lat);
            return (
              <circle
                cx={x}
                cy={y}
                r="10"
                fill="#e27537"
                stroke="white"
                strokeWidth="3"
              />
            );
          })()}
      </svg>
      <span className="map-label">Mode Demo · peta skematis</span>
    </div>
  );
}
export function MapView({
  points,
  route,
  driver,
  demo,
  onPick,
  destinationOnly = false,
}: {
  points: Point[];
  destinationOnly?: boolean;
  route?: Quote["route"];
  driver?: MarkerPoint;
  demo: boolean;
  onPick?: (point: Point) => void;
}) {
  if (demo)
    return (
      <DemoMap
        points={points}
        route={route}
        driver={driver}
        onPick={onPick}
        destinationOnly={destinationOnly}
      />
    );
  if (!process.env.NEXT_PUBLIC_MAPBOX_TOKEN)
    return (
      <p className="notice">Token peta belum tersedia. Gunakan Mode Demo.</p>
    );
  return (
    <RealMap
        points={points}
        route={route}
        driver={driver}
        onPick={onPick}
        destinationOnly={destinationOnly}
      />
  );
}
function RealMap({
  points,
  route,
  driver,
  onPick,
  destinationOnly = false,
}: {
  points: Point[];
  destinationOnly?: boolean;
  route?: Quote["route"];
  driver?: MarkerPoint;
  onPick?: (point: Point) => void;
}) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<MapInstance | null>(null);
  const markers = useRef<Marker[]>([]);
  const driverMarker = useRef<Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const picker = useRef(onPick);
  useEffect(() => {
    picker.current = onPick;
  }, [onPick]);
  useEffect(() => {
    let disposed = false;
    import("mapbox-gl")
      .then(({ default: mb }) => {
        if (disposed || !element.current) return;
        try {
          const instance = new mb.Map({
            container: element.current,
            accessToken: process.env.NEXT_PUBLIC_MAPBOX_TOKEN,
            style: "mapbox://styles/mapbox/streets-v12",
            center: [107.437, -6.798],
            zoom: 10,
          });
          map.current = instance;
          instance.addControl(new mb.NavigationControl(), "top-right");
          instance.once("load", () => setReady(true));
          instance.on("error", () => setError(true));
          instance.on("click", (e) =>
            picker.current?.({
              lng: e.lngLat.lng,
              lat: e.lngLat.lat,
              label:
                "Pin · " +
                e.lngLat.lat.toFixed(5) +
                ", " +
                e.lngLat.lng.toFixed(5),
            }),
          );
        } catch {
          setError(true);
        }
      })
      .catch(() => setError(true));
    return () => {
      disposed = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    import("mapbox-gl").then(({ default: mb }) => {
      if (cancelled || !map.current) return;
      const instance = map.current;
      markers.current.forEach((marker) => marker.remove());
      markers.current = points.map((p, index) => {
        const marker = new mb.Marker({
          color: endpointColor(destinationOnly || index === 1),
          draggable: Boolean(picker.current),
        })
          .setLngLat([p.lng, p.lat])
          .addTo(instance);
        marker.on("dragend", () => {
          const loc = marker.getLngLat();
          picker.current?.({
            lng: loc.lng,
            lat: loc.lat,
            label: "Pin · " + loc.lat.toFixed(5) + ", " + loc.lng.toFixed(5),
          });
        });
        return marker;
      });
      const line = {
        type: "FeatureCollection" as const,
        features:
          route && route.length > 1
            ? [
                {
                  type: "Feature" as const,
                  properties: {},
                  geometry: { type: "LineString" as const, coordinates: route },
                },
              ]
            : [],
      };
      const source = instance.getSource("trip") as GeoJSONSource | undefined;
      if (source) source.setData(line);
      else {
        instance.addSource("trip", { type: "geojson", data: line });
        instance.addLayer({
          id: "trip",
          type: "line",
          source: "trip",
          paint: { "line-color": "#107368", "line-width": 5 },
        });
      }
      const coords = route?.length
        ? route
        : points.map((p) => [p.lng, p.lat] as [number, number]);
      if (coords.length === 1) instance.jumpTo({ center: coords[0], zoom: 14 });
      if (coords.length > 1) {
        const bounds = new mb.LngLatBounds();
        coords.forEach((p) => bounds.extend(p));
        instance.fitBounds(bounds, { padding: 48, maxZoom: 16, duration: 0 });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [ready, points, route, destinationOnly]);
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    import("mapbox-gl").then(({ default: mb }) => {
      if (cancelled || !map.current) return;
      if (!driver) {
        driverMarker.current?.remove();
        driverMarker.current = null;
        return;
      }
      driverMarker.current ??= new mb.Marker({ color: "#eb813c" });
      driverMarker.current
        .setLngLat([driver.lng, driver.lat])
        .addTo(map.current);
    });
    return () => {
      cancelled = true;
    };
  }, [ready, driver]);
  return (
    <>
      {error && (
        <p className="notice">
          Sebagian peta gagal dimuat. Coba muat ulang atau gunakan Mode Demo.
        </p>
      )}
      <div className="map" ref={element} />
    </>
  );
}
export function LocationField({
  label,
  value,
  onChange,
  demo,
  mapsReady,
}: {
  label: string;
  value: Point | null;
  onChange: (point: Point | null) => void;
  demo: boolean;
  mapsReady: boolean;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Point[]>([]);
  const [message, setMessage] = useState("");
  const [pin, setPin] = useState(false);
  const [locating, setLocating] = useState(false);
  const [gpsMessage, setGpsMessage] = useState("");
  const gpsRequest = useRef(0);

  useEffect(() => {
    return () => { ++gpsRequest.current; };
  }, []);
  useEffect(() => {
    if (
      locating ||
      query.trim().length < 2 ||
      (value && value.label === query) ||
      (!demo && !mapsReady)
    )
      return;
    let cancelled = false;
    const timer = setTimeout(() => {
      if (demo) {
        const matches = findDemoPlaces(query);
        setResults(matches);
        setMessage(
          matches.length ? "" : "Tempat belum ada di daftar. Gunakan GPS atau pilih pin.",
        );
        return;
      }
      api<Point[]>("search", { query, demo })
        .then((items) => {
          if (!cancelled) {
            setResults(items);
            setMessage(
              items.length
                ? ""
                : "Alamat tidak ditemukan. Ubah pencarian atau pilih lewat pin.",
            );
          }
        })
        .catch((e) => {
          if (!cancelled) setMessage(e.message);
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, value, demo, mapsReady, locating]);
  const select = (p: Point) => {
    ++gpsRequest.current;
    setLocating(false);
    setGpsMessage("");
    onChange(p);
    setQuery(p.label);
    setResults([]);
    setMessage("");
  };
  function gps() {
    if (!window.isSecureContext || !navigator.geolocation) {
      setGpsMessage("Lokasi perangkat tidak tersedia. Buka aplikasi lewat HTTPS di browser yang mendukung GPS.");
      return;
    }
    const request = ++gpsRequest.current;
    setLocating(true);
    setResults([]);
    setGpsMessage("Mencari posisi perangkat…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request !== gpsRequest.current) return;
        const { latitude: lat, longitude: lng } = coords;
        const [west, south, east, north] = demoBounds;
        if (demo && (lng < west || lng > east || lat < south || lat > north)) {
          setLocating(false);
          setGpsMessage("Lokasi perangkat di luar area demo. Pilih tempat atau pin di sekitar Jatimekar–Padalarang.");
          return;
        }
        select({
          lat,
          lng,
          label: `Lokasi saya · ${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        });
      },
      (error) => {
        if (request !== gpsRequest.current) return;
        setLocating(false);
        setGpsMessage(
          error.code === 1
            ? "Izin lokasi ditolak. Aktifkan izin lokasi untuk situs ini di browser, lalu coba lagi."
            : "Posisi belum didapat. Aktifkan lokasi di perangkat atau pilih tempat dari daftar.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }
  return (
    <div className="location-field">
      <label>
        {label}
        <span className="input-icon">
          <Search size={17} />
          <input
            placeholder={demo ? "Contoh: Pasar Cipeundeuy" : "Ketik nama tempat atau alamat"}
            value={value?.label ?? query}
            onChange={(e) => {
              ++gpsRequest.current;
              setLocating(false);
              setGpsMessage("");
              onChange(null);
              setQuery(e.target.value);
              setResults([]);
              setMessage("");
            }}
          />
        </span>
      </label>
      {results.length > 0 && (
        <div className="suggestions">
          {results.map((p) => (
            <button
              type="button"
              key={p.label + p.lng}
              onClick={() => select(p)}
            >
              <MapPin size={16} />
              {p.label}
            </button>
          ))}
        </div>
      )}
      {(gpsMessage || message) && <small role="status">{gpsMessage || message}</small>}
      <div className="mini-actions">
        <button type="button" className="text-button" onClick={gps} disabled={locating}>
          <LocateFixed size={16} /> {locating ? "Mencari lokasi…" : "Gunakan lokasi saya (GPS)"}
        </button>
        <button
          type="button"
          className="text-button"
          onClick={() => setPin(!pin)}
        >
          <MapPin size={16} /> {pin ? "Tutup peta pin" : "Pilih pin"}
        </button>
      </div>
      {value && (
        <a
          className="text-button"
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${value.lat},${value.lng}`)}`}
          target="_blank"
          rel="noreferrer"
        >
          Buka titik di Google Maps
        </a>
      )}
      {demo && !value && !query.trim() && !locating && (
        <div className="chips">
          {demoPoints.map((p) => (
            <button type="button" key={p.label} onClick={() => select(p)}>
              {p.label}
            </button>
          ))}
        </div>
      )}
      {pin && (
        <MapView demo={demo} points={value ? [value] : []} onPick={select} />
      )}
    </div>
  );
}
