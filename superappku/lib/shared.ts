export type Role = "consumer" | "driver" | "owner";
export type Kind = "ride" | "food";
export type Point = { lng: number; lat: number; label: string };
export type Quote = {
  meters: number;
  seconds: number;
  route: [number, number][];
  rate: number;
  fee: number;
  subtotal: number;
  total: number;
};
export type Profile = { id: string; name: string; phone: string; role: Role };
export type Driver = { vehicle: string; plate: string; online: boolean };
export type Menu = {
  id: string;
  restaurant_id: string;
  name: string;
  description: string;
  photo: string | null;
  price: number;
  available: boolean;
};
export type Restaurant = {
  id: string;
  owner_id: string;
  name: string;
  category: string;
  photo: string | null;
  point: Point;
  hours: string;
  open: boolean;
  demo: boolean;
  menu: Menu[];
};
export const states = {
  searching: "Mencari Driver",
  to_pickup: "Driver Menuju Titik Jemput",
  arrived: "Driver Tiba",
  riding: "Perjalanan Berlangsung",
  pending: "Menunggu Konfirmasi Resto",
  preparing: "Sedang Disiapkan",
  ready: "Siap Diambil",
  delivering: "Diantar",
  completed: "Selesai",
  rejected: "Ditolak Resto",
  cancelled: "Dibatalkan",
};
export type State = keyof typeof states;
export type Order = {
  id: string;
  kind: Kind;
  state: State;
  pickup: Point;
  destination: Point;
  route: Quote["route"];
  meters: number;
  fee: number;
  rate: number;
  subtotal: number;
  total: number;
  demo: boolean;
  driver_id: string | null;
  created_at: string;
  note: string;
  order_items: {
    item_id: string;
    name: string;
    unit_price: number;
    quantity: number;
    note: string;
  }[];
  order_events: { state: State; created_at: string }[];
  driver_positions: {
    lng: number;
    lat: number;
    demo: boolean;
    updated_at: string;
  } | null;
  driverInfo?: Pick<Profile, "name"> & Pick<Driver, "vehicle" | "plate">;
};
export type Offer = Pick<
  Order,
  "id" | "kind" | "meters" | "pickup" | "fee" | "demo"
>;
export type Dashboard = {
  profile: Profile;
  driver: Driver | null;
  orders: Order[];
  offers: Offer[];
  restos: Restaurant[];
};
export type Line = {
  id: string;
  quantity: number;
  price: number;
  note: string;
};
export const terminal = (state: State) =>
  ["completed", "rejected", "cancelled"].includes(state);
export const rupiah = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
export const km = (value: number) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(
    value / 1000,
  ) + " km";
export const time = (value: string) =>
  new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value)) + " WIB";
export const roleNames: Record<Role, string> = {
  consumer: "Konsumen",
  driver: "Driver",
  owner: "Pemilik Resto",
};
export const demoBounds = [107.25, -6.93, 107.59, -6.67] as const;

export const demoPoints: Point[] = [
  // Pin Desa Jatimekar dari tautan Google Maps pengguna.
  { label: "Desa Jatimekar, Cipeundeuy", lng: 107.376013, lat: -6.7491378 },
  { label: "Desa Nanggeleng, Cipeundeuy", lng: 107.3539, lat: -6.7772 },
  // Koordinat sekolah dari Data Pendidikan Kemendikdasmen.
  { label: "SMP Negeri 1 Cipeundeuy", lng: 107.3608, lat: -6.7373 },
  { label: "SMA Negeri 1 Cipeundeuy", lng: 107.366, lat: -6.7624 },
  { label: "SMA Negeri 1 Cikalong Wetan", lng: 107.443, lat: -6.7476 },
  { label: "SD Negeri 2 Nanggeleng", lng: 107.3661, lat: -6.7634 },
  { label: "SD Negeri 1 Cikalong Wetan", lng: 107.4354, lat: -6.7355 },
  { label: "SD Negeri 1 Cipeundeuy, Padalarang", lng: 107.4983, lat: -6.8588 },
  // Koordinat Kampung Jatimekar, Peta RBI / SINAR BIG toponim 93711.
  { label: "Kampung Jatimekar", lng: 107.373313, lat: -6.742676 },
  // Titik tengah Plus Code 6P597966+5J8 dan 6P597C5R+C73 dari Waze.
  { label: "Pasar Cipeundeuy, Bandung Barat", lng: 107.361578, lat: -6.739588 },
  { label: "Pasar Induk Cikalong Wetan", lng: 107.440672, lat: -6.741487 },
  // Titik perhentian OpenStreetMap node 10694595318, melalui Mapcarta.
  { label: "Stasiun Sasaksaat", lng: 107.43149, lat: -6.77908 },
  // Pasar Tagog: alamat Waze dan koordinat SejarahAlamat, Jl. Raya Purwakarta No. 20.
  { label: "Pasar Tagog Padalarang", lng: 107.4858, lat: -6.8405 },
  // Koordinat kompleks Stasiun Padalarang.
  { label: "Stasiun Padalarang", lng: 107.497328, lat: -6.843025 },
  // Peta titik posko Pemerintah Provinsi Jawa Barat (Barata).
  { label: "Underpass Simpang Padalarang", lng: 107.493432, lat: -6.848643 },
];

export function findDemoPlaces(query: string): Point[] {
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .replaceAll("cipendeuy", "cipeundeuy")
      .replaceAll("ckw", "cikalongwetan")
      .replace(/^(sma|smp|sd)negeri/, "$1n");
  const phrase = normalize(query);
  const terms = query.trim().split(/\s+/).map(normalize).filter(Boolean);
  return demoPoints.filter(({ label }) =>
    normalize(label).includes(phrase) ||
    terms.every((term) => normalize(label).includes(term)),
  );
}
