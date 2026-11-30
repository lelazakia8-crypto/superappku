"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Bike,
  Check,
  CircleHelp,
  Clock3,
  MapPin,
  Music2,
  Navigation,
  Plus,
  Radio,
  Store,
  Trash2,
  Utensils,
} from "lucide-react";
import { api, browserClient } from "@/lib/browser";
import {
  km,
  rupiah,
  states,
  terminal,
  time,
  type Menu,
  type Order,
  type Point,
  type Restaurant,
  type Role,
} from "@/lib/shared";
import { LocationField, MapView } from "./map";
import type { WorkProps } from "./superapp";
import { Empty, Photo } from "./widgets";

type OrderProps = Pick<WorkProps, "move" | "busy" | "connection"> & {
  order: Order;
  role: Role;
};
const directions = (point: Point) =>
  "https://www.google.com/maps/dir/?api=1&destination=" +
  encodeURIComponent(point.lat + "," + point.lng);
const moves: Partial<Record<Order["state"], [string, string]>> = {
  to_pickup: ["arrive", "Saya sudah tiba"],
  arrived: ["start", "Mulai perjalanan"],
  riding: ["finish", "Selesaikan perjalanan"],
  ready: ["collect", "Ambil Pesanan"],
  delivering: ["finish", "Selesaikan pengantaran"],
};

export function OrderCard({
  order: o,
  role,
  move,
  busy,
  connection,
}: OrderProps) {
  const active = !terminal(o.state);
  const position = active ? o.driver_positions : null;
  const driverMove = role === "driver" ? moves[o.state] : undefined;
  const playlistUrl =
    process.env.NEXT_PUBLIC_SPOTIFY_PLAYLIST ||
    "https://open.spotify.com/playlist/37i9dQZF1DX4JAvHpjipBk";
  const playlistId = playlistUrl.match(
    /^https:\/\/open\.spotify\.com\/(?:embed\/)?playlist\/([a-zA-Z0-9]+)(?:[/?#]|$)/,
  )?.[1];
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!active || role !== "consumer") return;
    const clock = () => setNow(Date.now());
    clock();
    const timer = setInterval(clock, 5000);
    return () => clearInterval(timer);
  }, [active, role]);
  return (
    <article className="panel order">
      <div className="order-head">
        <span className="order-icon">
          {o.kind === "ride" ? <Bike size={23} /> : <Utensils size={21} />}
        </span>
        <div>
          <h2>{o.kind === "ride" ? "Ojek" : "Pesan Makanan"}</h2>
          <small>{time(o.created_at)}</small>
        </div>
        <div className="badges">
          <span className={"badge " + (active ? "green" : "muted")}>
            {states[o.state]}
          </span>
          {o.demo && <span className="badge orange">Mode Demo</span>}
        </div>
      </div>
      <dl className="details">
        <div>
          <dt>{o.kind === "ride" ? "Titik jemput" : "Resto"}</dt>
          <dd>{o.pickup.label}</dd>
        </div>
        <div>
          <dt>Tujuan</dt>
          <dd>{o.destination.label}</dd>
        </div>
        <div>
          <dt>Jarak {o.demo ? "simulasi" : "rute"}</dt>
          <dd>{km(o.meters)}</dd>
        </div>
        <div>
          <dt>Tarif per km</dt>
          <dd>{rupiah(o.rate)}</dd>
        </div>
        {o.kind === "food" && (
          <>
            <div>
              <dt>Subtotal</dt>
              <dd>{rupiah(o.subtotal)}</dd>
            </div>
            <div>
              <dt>Ongkir</dt>
              <dd>{rupiah(o.fee)}</dd>
            </div>
          </>
        )}
        <div className="total">
          <dt>Total tunai</dt>
          <dd>{rupiah(o.total)}</dd>
        </div>
      </dl>
      {o.order_items?.length > 0 && (
        <ul className="item-summary">
          {o.order_items.map((item) => (
            <li key={item.item_id}>
              {item.quantity} × {item.name} · {rupiah(item.unit_price)}
              {item.note && <small>{item.note}</small>}
            </li>
          ))}
        </ul>
      )}
      {o.note && <p className="muted-text">Catatan: {o.note}</p>}
      {o.driverInfo && (
        <p className="driver-info">
          <Bike size={18} /> <strong>{o.driverInfo.name}</strong>{" "}
          <span>
            {o.driverInfo.vehicle} · {o.driverInfo.plate}
          </span>
        </p>
      )}
      {role === "consumer" && active && (
        <details className="tracking" open>
          <summary>
            <Radio size={18} /> Tracking perjalanan
          </summary>
          <MapView
            demo={o.demo}
            points={[o.pickup, o.destination]}
            route={o.route}
            driver={position ?? undefined}
          />
          <p className="tracking-state" role="status">
            {connection === "offline"
              ? "Koneksi terputus. Posisi mungkin belum diperbarui."
              : connection === "retry"
                ? "Realtime menyambung kembali. Pembaruan berkala tetap aktif."
                : ""}
          </p>
          <p className="tracking-state" role="status">
            {position
              ? (position.demo ? "Posisi simulasi · " : "GPS perangkat driver · ") +
                time(position.updated_at) +
                (now - new Date(position.updated_at).getTime() > 20000
                  ? " · belum ada pembaruan terbaru"
                  : "")
              : "Posisi driver belum tersedia."}
          </p>
          {playlistId && (
            <div className="spotify">
              <div className="row-between">
                <h3>
                  <Music2 size={19} /> Temani Perjalananmu
                </h3>
                <a
                  className="text-button"
                  href={"https://open.spotify.com/playlist/" + playlistId}
                  target="_blank"
                  rel="noreferrer"
                >
                  Buka di Spotify <ArrowRight size={15} />
                </a>
              </div>
              <iframe
                title="Playlist Spotify Superappku"
                src={"https://open.spotify.com/embed/playlist/" + playlistId}
                loading="lazy"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                height="152"
              />
            </div>
          )}
        </details>
      )}
      {role === "driver" && active && (
        <>
          <div className="mini-actions">
            <a
              className="button secondary"
              href={directions(o.pickup)}
              target="_blank"
              rel="noreferrer"
            >
              <Navigation size={17} />{" "}
              {o.kind === "ride" ? "Ke titik jemput" : "Ke resto"}
            </a>
            <a
              className="button secondary"
              href={directions(o.destination)}
              target="_blank"
              rel="noreferrer"
            >
              <Navigation size={17} /> Ke tujuan
            </a>
          </div>
          <DriverTracking order={o} />
        </>
      )}
      {o.order_events?.length > 0 && (
        <details className="event-log">
          <summary>Riwayat status</summary>
          <ol>
            {[...o.order_events]
              .sort((a, b) => a.created_at.localeCompare(b.created_at))
              .map((event, index) => (
                <li key={index}>
                  {states[event.state]} <small>{time(event.created_at)}</small>
                </li>
              ))}
          </ol>
        </details>
      )}
      <div className="mini-actions">
        {role === "consumer" && ["searching", "pending"].includes(o.state) && (
          <button
            className="button danger"
            disabled={busy}
            onClick={() => move(o.id, "cancel")}
          >
            Batalkan pesanan
          </button>
        )}
        {role === "owner" && o.state === "pending" && (
          <>
            <button
              className="button primary"
              disabled={busy}
              onClick={() => move(o.id, "accept")}
            >
              <Check size={17} /> Konfirmasi
            </button>
            <button
              className="button danger"
              disabled={busy}
              onClick={() => move(o.id, "reject")}
            >
              Tolak
            </button>
          </>
        )}
        {role === "owner" && o.state === "preparing" && (
          <button
            className="button primary"
            disabled={busy}
            onClick={() => move(o.id, "ready")}
          >
            Tandai siap diambil
          </button>
        )}
        {driverMove && (
          <button
            className="button primary"
            disabled={busy}
            onClick={() => move(o.id, driverMove[0])}
          >
            {driverMove[1]} <ArrowRight size={17} />
          </button>
        )}
      </div>
    </article>
  );
}

function DriverTracking({ order }: { order: Order }) {
  const [source, setSource] = useState<"gps" | "simulation" | null>(null);
  const [notice, setNotice] = useState(
    "Pilih cara berbagi lokasi dengan konsumen.",
  );
  const { id, demo, pickup, destination, state } = order;
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const update = () => setVisible(document.visibilityState === "visible");
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  useEffect(() => {
    if (!visible || !source) return;
    const simulated = source === "simulation";
    let alive = true;
    let last = 0;
    const send = (lat: number, lng: number) => {
      if (!alive || !navigator.onLine || Date.now() - last < 3000) return;
      last = Date.now();
      api("position", { id, lat, lng, demo: simulated })
        .then(() => {
          if (alive)
            setNotice(
              simulated
                ? "Posisi simulasi dikirim ke konsumen."
                : "Lokasi GPS dikirim ke konsumen.",
            );
        })
        .catch((e) => {
          if (alive) setNotice(e.message);
        });
    };
    if (simulated) {
      let step = 0;
      const tick = () => {
        const frac = Math.min(step++ / 12, 1);
        const towardCustomer = state === "riding" || state === "delivering";
        const start = towardCustomer
          ? pickup
          : { lng: pickup.lng - 0.008, lat: pickup.lat - 0.006 };
        const end = towardCustomer ? destination : pickup;
        send(
          start.lat + (end.lat - start.lat) * frac,
          start.lng + (end.lng - start.lng) * frac,
        );
      };
      tick();
      const timer = setInterval(tick, 3300);
      return () => {
        alive = false;
        clearInterval(timer);
      };
    }
    if (!navigator.geolocation) {
      setNotice("GPS tidak tersedia di perangkat ini.");
      return;
    }
    let coords: GeolocationCoordinates | undefined;
    const watch = navigator.geolocation.watchPosition(
      ({ coords: next }) => {
        coords = next;
        send(next.latitude, next.longitude);
      },
      () => {
        coords = undefined;
        setNotice(
          "GPS tidak tersedia atau izin ditolak. Izinkan lokasi di pengaturan browser.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 3000 },
    );
    const timer = setInterval(() => {
      if (coords) send(coords.latitude, coords.longitude);
    }, 5000);
    return () => {
      alive = false;
      clearInterval(timer);
      navigator.geolocation.clearWatch(watch);
    };
  }, [
    id,
    source,
    visible,
    state,
    pickup.lng,
    pickup.lat,
    destination.lng,
    destination.lat,
  ]);
  return (
    <div className="driver-tracking">
      <p role="status">
        <Radio size={16} />{" "}
        {visible
          ? notice
          : "Pengiriman lokasi dijeda saat halaman tidak aktif."}
      </p>
      <div className="mini-actions">
        <button
          className="button secondary"
          onClick={() => {
            setSource(source === "gps" ? null : "gps");
            setNotice(source === "gps" ? "Pembaruan GPS dijeda." : "Menunggu izin lokasi perangkat…");
          }}
        >
          {source === "gps" ? "Jeda GPS" : "Pakai GPS perangkat"}
        </button>
        {demo && (
          <button
            className="button secondary"
            onClick={() => {
              setSource(source === "simulation" ? null : "simulation");
              setNotice(source === "simulation" ? "Simulasi dijeda." : "Menyiapkan simulasi…");
            }}
          >
            {source === "simulation" ? "Jeda simulasi" : "Jalankan simulasi lokasi"}
          </button>
        )}
      </div>
    </div>
  );
}

export function DriverPanel({
  snapshot,
  history,
  busy,
  perform,
  move,
  connection,
}: WorkProps & { history: boolean }) {
  const driver = snapshot.driver;
  const [edit, setEdit] = useState(false);
  const active = snapshot.orders.find((o) => !terminal(o.state));
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    if (
      await perform(
        () => api("driver", { ...values, online: driver?.online ?? false }),
        "Data kendaraan disimpan.",
      )
    )
      setEdit(false);
  }
  return (
    <section>
      <h1>{history ? "Riwayat pengantaran" : "Dashboard Driver"}</h1>
      {history ? (
        snapshot.orders.filter((o) => terminal(o.state)).length ? (
          snapshot.orders
            .filter((o) => terminal(o.state))
            .map((o) => (
              <OrderCard
                key={o.id}
                order={o}
                role="driver"
                move={move}
                busy={busy}
                connection={connection}
              />
            ))
        ) : (
          <Empty icon="orders" text="Belum ada riwayat pengantaran." />
        )
      ) : (
        <>
          <div className="panel driver-panel">
            <div className="title-row">
              <h2>Profil kendaraan</h2>
              <span className={"badge " + (driver?.online ? "green" : "muted")}>
                {driver?.online ? "Online" : "Offline"}
              </span>
            </div>
            {!driver || edit ? (
              <form onSubmit={save} className="field-grid">
                <label>
                  Nama kendaraan
                  <input
                    name="vehicle"
                    defaultValue={driver?.vehicle}
                    placeholder="Contoh: Honda Beat"
                    required
                    minLength={2}
                    maxLength={80}
                  />
                </label>
                <label>
                  Nomor polisi
                  <input
                    name="plate"
                    defaultValue={driver?.plate}
                    placeholder="Contoh: D 1234 AB"
                    required
                    minLength={3}
                    maxLength={20}
                  />
                </label>
                <button className="button primary" disabled={busy}>
                  Simpan kendaraan
                </button>
              </form>
            ) : (
              <>
                <p>
                  <strong>{snapshot.profile.name}</strong> · {driver.vehicle} ·{" "}
                  {driver.plate}
                </p>
                <div className="mini-actions">
                  <button
                    disabled={busy}
                    className="button primary"
                    onClick={() =>
                      perform(
                        () =>
                          api("driver", { ...driver, online: !driver.online }),
                        driver.online
                          ? "Driver sekarang offline."
                          : "Driver sekarang online.",
                      )
                    }
                  >
                    {driver.online ? "Jadikan Offline" : "Jadikan Online"}
                  </button>
                  <button
                    className="button secondary"
                    onClick={() => setEdit(true)}
                  >
                    Edit kendaraan
                  </button>
                </div>
              </>
            )}
            {!driver && (
              <p className="muted-text">
                Lengkapi kendaraan sebelum beralih ke Online.
              </p>
            )}
          </div>
          <h2>Order aktif</h2>
          {active ? (
            <OrderCard
              order={active}
              role="driver"
              move={move}
              busy={busy}
              connection={connection}
            />
          ) : (
            <Empty icon="orders" text="Belum ada order aktif." />
          )}
          <h2>Tawaran order</h2>
          {driver?.online && !active && snapshot.offers.length > 0 ? (
            snapshot.offers.map((offer) => (
              <article className="panel offer" key={offer.id}>
                <div>
                  <h3>
                    {offer.kind === "ride" ? "Ojek" : "Antar makanan"}{" "}
                    {offer.demo && <span className="badge orange">Demo</span>}
                  </h3>
                  <p>
                    <MapPin size={16} /> {offer.pickup.label} ·{" "}
                    {km(offer.meters)} · {rupiah(offer.fee)}
                  </p>
                </div>
                <button
                  className="button primary"
                  disabled={busy}
                  onClick={() => move(offer.id, "claim")}
                >
                  Ambil Order <ArrowRight size={17} />
                </button>
              </article>
            ))
          ) : (
            <Empty
              icon="orders"
              text={
                active
                  ? "Selesaikan order aktif untuk menerima tawaran berikutnya."
                  : driver?.online
                    ? "Belum ada tawaran order."
                    : "Beralih ke Online untuk melihat tawaran order."
              }
            />
          )}
        </>
      )}
    </section>
  );
}

async function upload(file: File | undefined, owner: string) {
  if (!file?.size) return null;
  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  const ext = extensions[file.type];
  if (!ext || file.size > 5 * 1024 * 1024)
    throw new Error(
      "Pilih foto JPG, PNG, atau WebP dengan ukuran maksimal 5 MB.",
    );
  const path = owner + "/" + crypto.randomUUID() + "." + ext;
  const { error } = await browserClient()
    .storage.from("catalog-photos")
    .upload(path, file, { contentType: file.type });
  if (error) throw error;
  return path;
}
function RestaurantEditor({
  current,
  owner,
  busy,
  perform,
  demo,
  mapsReady,
  close,
}: {
  current?: Restaurant;
  owner: string;
  demo: boolean;
  mapsReady: boolean;
  close: () => void;
} & Pick<WorkProps, "busy" | "perform">) {
  const [point, setPoint] = useState<Point | null>(current?.point ?? null);
  const [demoResto, setDemoResto] = useState(current?.demo ?? demo);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!point) return;
    const form = new FormData(e.currentTarget);
    if (
      await perform(async () => {
        const photo = await upload(form.get("photo") as File, owner);
        await api("restaurant", {
          id: current?.id,
          name: form.get("name"),
          category: form.get("category"),
          hours: form.get("hours"),
          open: form.has("open"),
          photo: photo ?? current?.photo ?? null,
          point,
          demo: demoResto,
        });
      }, "Profil resto disimpan.")
    )
      close();
  }
  return (
    <form className="panel" onSubmit={save}>
      <h2>{current ? "Edit profil resto" : "Tambah resto"}</h2>
      <div className="field-grid">
        <label>
          Nama resto
          <input
            name="name"
            required
            minLength={2}
            maxLength={100}
            defaultValue={current?.name}
          />
        </label>
        <label>
          Kategori
          <input
            name="category"
            required
            minLength={2}
            maxLength={80}
            defaultValue={current?.category}
          />
        </label>
      </div>
      <label>
        Jam operasional (WIB)
        <input
          name="hours"
          required
          maxLength={160}
          defaultValue={current?.hours}
          placeholder="Contoh: Senin–Minggu, 08.00–20.00"
        />
      </label>
      <label>
        Foto resto
        <input
          name="photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
        />
      </label>
      <label className="checkbox">
        <input
          name="open"
          type="checkbox"
          defaultChecked={current?.open ?? true}
        />{" "}
        Resto buka
      </label>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={demoResto}
          disabled={!mapsReady}
          onChange={(e) => {
            setDemoResto(e.target.checked);
            setPoint(null);
          }}
        />{" "}
        Resto demo
      </label>
      <LocationField
        key={String(demoResto)}
        label="Lokasi resto"
        value={point}
        onChange={setPoint}
        demo={demoResto}
        mapsReady={mapsReady}
      />
      <div className="mini-actions">
        <button className="button primary" disabled={busy || !point}>
          Simpan resto
        </button>
        <button className="button secondary" type="button" onClick={close}>
          Batal
        </button>
      </div>
    </form>
  );
}
function MenuEditor({
  resto,
  current,
  owner,
  busy,
  perform,
  close,
}: {
  resto: Restaurant;
  current?: Menu;
  owner: string;
  close: () => void;
} & Pick<WorkProps, "busy" | "perform">) {
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (
      await perform(async () => {
        const rawPrice = String(form.get("price") ?? "").trim();
        const validFormat = /^(?:[0-9]+|[0-9]{1,3}(?:\.[0-9]{3})+)$/.test(rawPrice);
        const price = Number(rawPrice.replaceAll(".", ""));
        if (!validFormat || !Number.isSafeInteger(price) || price < 1 || price > 10000000) {
          throw new Error("Masukkan harga antara Rp1 dan Rp10.000.000, misalnya 15000 atau 15.000.");
        }
        const photo = await upload(form.get("photo") as File, owner);
        await api("menu", {
          id: current?.id,
          restaurant_id: resto.id,
          name: form.get("name"),
          description: form.get("description"),
          price,
          available: form.has("available"),
          photo: photo ?? current?.photo ?? null,
        });
      }, "Menu berhasil disimpan.")
    )
      close();
  }
  return (
    <form className="panel" onSubmit={save}>
      <h3>
        {current ? "Edit menu" : "Tambah menu"} · {resto.name}
      </h3>
      <div className="field-grid">
        <label>
          Nama menu
          <input
            name="name"
            required
            minLength={2}
            maxLength={100}
            defaultValue={current?.name}
          />
        </label>
        <label>
          Harga (rupiah)
          <input
            name="price"
            type="text"
            inputMode="numeric"
            placeholder="Contoh: 15.000"
            required
            defaultValue={current?.price.toLocaleString("id-ID")}
          />
        </label>
      </div>
      <label>
        Deskripsi
        <textarea
          name="description"
          maxLength={1000}
          defaultValue={current?.description}
        />
      </label>
      <label>
        Foto menu
        <input
          name="photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
        />
      </label>
      <label className="checkbox">
        <input
          name="available"
          type="checkbox"
          defaultChecked={current?.available ?? true}
        />{" "}
        Menu tersedia
      </label>
      <div className="mini-actions">
        <button className="button primary" disabled={busy}>
          Simpan menu
        </button>
        <button type="button" className="button secondary" onClick={close}>
          Batal
        </button>
      </div>
    </form>
  );
}
export function OwnerPanel({
  snapshot,
  ordersOnly,
  busy,
  perform,
  move,
  demo,
  mapsReady,
  connection,
}: WorkProps & { ordersOnly: boolean; demo: boolean; mapsReady: boolean }) {
  const [restaurant, setRestaurant] = useState<string | null>(
    snapshot.restos.length ? null : "new",
  );
  const [menu, setMenu] = useState<{ rid: string; id?: string } | null>(null);
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  const editing = snapshot.restos.find((r) => r.id === restaurant);
  const menuResto = snapshot.restos.find((r) => r.id === menu?.rid);
  const orders = snapshot.orders.filter((o) => terminal(o.state) === history);
  if (ordersOnly)
    return (
      <section>
        <div className="title-row">
          <h1>{history ? "Riwayat pesanan resto" : "Pesanan masuk"}</h1>
          <button
            className="button secondary"
            onClick={() => setHistory(!history)}
          >
            <Clock3 size={17} />
            {history ? "Pesanan aktif" : "Riwayat"}
          </button>
        </div>
        {orders.length ? (
          orders.map((o) => (
            <OrderCard
              key={o.id}
              order={o}
              role="owner"
              move={move}
              busy={busy}
              connection={connection}
            />
          ))
        ) : (
          <Empty
            icon="orders"
            text={
              history
                ? "Belum ada riwayat pesanan."
                : "Belum ada pesanan masuk."
            }
          />
        )}
      </section>
    );
  return (
    <section>
      <div className="title-row">
        <h1>Dashboard Resto</h1>
        <button
          className="button primary"
          onClick={() => {
            setRestaurant("new");
            setMenu(null);
          }}
        >
          <Plus size={18} /> Tambah resto
        </button>
      </div>
      <div className="title-row">
        <p className="muted-text">
          {snapshot.restos.length
            ? "Atur profil resto dan ketersediaan menu."
            : "Buat resto pertama untuk mulai menerima pesanan."}
        </p>

      </div>
      {restaurant && (
        <RestaurantEditor
          key={restaurant}
          current={editing}
          owner={snapshot.profile.id}
          busy={busy}
          perform={perform}
          demo={demo}
          mapsReady={mapsReady}
          close={() => setRestaurant(null)}
        />
      )}
      {menuResto && (
        <MenuEditor
          key={menu!.id ?? menu!.rid}
          resto={menuResto}
          current={menuResto.menu.find((m) => m.id === menu?.id)}
          owner={snapshot.profile.id}
          busy={busy}
          perform={perform}
          close={() => setMenu(null)}
        />
      )}
      {snapshot.restos.map((r) => (
        <article className="panel" key={r.id}>
          <div className="title-row">
            <div>
              <h2>
                <Store size={21} /> {r.name}
              </h2>
              <p className="muted-text">
                {r.category} · {r.hours}
              </p>
              <div className="badges">
                <span className={r.open ? "badge green" : "badge muted"}>
                  {r.open ? "Buka" : "Tutup"}
                </span>
                {r.demo && <span className="badge orange">Demo</span>}
              </div>
            </div>
            <div className="mini-actions">
              <button
                className="button secondary"
                onClick={() => {
                  setRestaurant(r.id);
                  setMenu(null);
                  window.scrollTo({ top: 0 });
                }}
              >
                Edit resto
              </button>
              <button
                className="button primary"
                onClick={() => {
                  setMenu({ rid: r.id });
                  setRestaurant(null);
                  window.scrollTo({ top: 0 });
                }}
              >
                <Plus size={17} /> Tambah menu
              </button>
            </div>
          </div>
          <div className="menu-list">
            {r.menu.length ? (
              r.menu.map((m) => (
                <div className="menu-item" key={m.id}>
                  <Photo path={m.photo} name={m.name} demo={r.demo} />
                  <div>
                    <h3>{m.name}</h3>
                    <p>
                      {rupiah(m.price)} · {m.available ? "Tersedia" : "Habis"}
                    </p>
                  </div>
                  <div className="mini-actions">
                    <button
                      className="text-button"
                      onClick={() => {
                        setMenu({ rid: r.id, id: m.id });
                        setRestaurant(null);
                        window.scrollTo({ top: 0 });
                      }}
                    >
                      Edit
                    </button>
                    {toDelete === m.id ? (
                      <>
                        <button
                          className="button danger"
                          disabled={busy}
                          onClick={async () => {
                            if (
                              await perform(
                                () => api("delete-menu", { id: m.id }),
                                "Menu dihapus.",
                              )
                            )
                              setToDelete(null);
                          }}
                        >
                          Ya, hapus
                        </button>
                        <button
                          className="text-button"
                          onClick={() => setToDelete(null)}
                        >
                          Batal
                        </button>
                      </>
                    ) : (
                      <button
                        className="icon-button"
                        aria-label={"Hapus " + m.name}
                        onClick={() => setToDelete(m.id)}
                      >
                        <Trash2 size={17} />
                      </button>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <p className="muted-text">
                <CircleHelp size={16} /> Belum ada menu.
              </p>
            )}
          </div>
        </article>
      ))}
    </section>
  );
}
