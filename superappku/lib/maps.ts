import { demoPoints, type Point } from "./shared";

const center = [107.437, -6.798];
function bounds() {
  const box = process.env.SERVICE_BBOX?.split(",").map(Number);
  if (
    !box ||
    box.length !== 4 ||
    !box.every(Number.isFinite) ||
    box[0] >= box[2] ||
    box[1] >= box[3] ||
    box[0] < -180 ||
    box[2] > 180 ||
    box[1] < -90 ||
    box[3] > 90
  ) {
    throw new Error(
      "Atur SERVICE_BBOX sebelum mengaktifkan pesanan rute sungguhan.",
    );
  }
  return box;
}

function ensureArea(point: Point, label: string, demo: boolean) {
  const [west, south, east, north] = demo
    ? [107.25, -6.93, 107.59, -6.67]
    : bounds();
  if (
    point.lng < west ||
    point.lng > east ||
    point.lat < south ||
    point.lat > north
  ) {
    throw new Error(
      label + " berada di luar area layanan. Ubah titik tersebut.",
    );
  }
}

async function mapbox(path: string, params: Record<string, string>) {
  const token = process.env.MAPBOX_SERVER_TOKEN;
  if (!token || !process.env.NEXT_PUBLIC_MAPBOX_TOKEN)
    throw new Error(
      "API peta belum dikonfigurasi. Aktifkan Mode Demo untuk mencoba pemesanan.",
    );
  const url = new URL(path, "https://api.mapbox.com");
  url.search = new URLSearchParams({
    ...params,
    access_token: token,
  }).toString();
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (response.status === 422 && path.startsWith("/directions/")) {
    throw new Error("Rute jalan tidak ditemukan. Ubah titik atau coba lagi.");
  }
  if (!response.ok)
    throw new Error(
      "Peta tidak dapat diakses. Periksa konfigurasi atau coba lagi.",
    );
  return response.json();
}

export async function searchPlaces(
  query: string,
  demo: boolean,
): Promise<Point[]> {
  if (demo)
    return demoPoints.filter((point) =>
      point.label.toLowerCase().includes(query.toLowerCase()),
    );
  const data = await mapbox("/search/geocode/v6/forward", {
    q: query,
    language: "id",
    country: "id",
    proximity: center.join(","),
    autocomplete: "true",
    limit: "6",
    permanent: "true",
  });
  return data.features.map(
    (item: {
      geometry: { coordinates: [number, number] };
      properties: {
        full_address?: string;
        name: string;
        place_formatted?: string;
      };
    }) => ({
      lng: item.geometry.coordinates[0],
      lat: item.geometry.coordinates[1],
      label:
        item.properties.full_address ||
        [item.properties.name, item.properties.place_formatted]
          .filter(Boolean)
          .join(", "),
    }),
  );
}

export async function getRoute(
  pickup: Point,
  destination: Point,
  demo: boolean,
  food: boolean,
) {
  ensureArea(pickup, food ? "Titik resto" : "Titik jemput", demo);
  ensureArea(destination, food ? "Alamat antar" : "Tujuan", demo);
  if (
    Math.hypot(pickup.lng - destination.lng, pickup.lat - destination.lat) <
    0.00001
  )
    throw new Error("Pilih dua titik yang berbeda.");
  if (demo) {
    const meters = Math.max(
      100,
      Math.round(
        Math.hypot(
          (pickup.lng - destination.lng) * 110400,
          (pickup.lat - destination.lat) * 110600,
        ) * 1.24,
      ),
    );
    return {
      meters,
      seconds: Math.round(meters / 7.5),
      route: [
        [pickup.lng, pickup.lat],
        [pickup.lng, (pickup.lat + destination.lat) / 2],
        [destination.lng, (pickup.lat + destination.lat) / 2],
        [destination.lng, destination.lat],
      ],
    };
  }
  const response = await mapbox(
    "/directions/v5/mapbox/driving/" +
      [pickup, destination].map((p) => p.lng + "," + p.lat).join(";"),
    {
      geometries: "geojson",
      overview: "full",
      alternatives: "false",
      radiuses: "150;150",
    },
  );
  const result = response.routes?.[0];
  if (
    !result ||
    !Number.isFinite(result.distance) ||
    result.distance < 1 ||
    !Number.isFinite(result.duration) ||
    !Array.isArray(result.geometry?.coordinates) ||
    result.geometry.coordinates.length < 2
  )
    throw new Error("Rute jalan tidak ditemukan. Ubah titik atau coba lagi.");
  return {
    meters: result.distance,
    seconds: Math.round(result.duration),
    route: result.geometry.coordinates,
  };
}
