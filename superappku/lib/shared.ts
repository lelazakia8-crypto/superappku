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
export const demoPoints: Point[] = [
  { label: "Demo · Stasiun Padalarang", lng: 107.4969, lat: -6.8429 },
  { label: "Demo · Alun-alun Padalarang", lng: 107.474, lat: -6.8411 },
  { label: "Demo · Cipeundeuy", lng: 107.344, lat: -6.736 },
  { label: "Demo · Jatimekar", lng: 107.317, lat: -6.745 },
];
