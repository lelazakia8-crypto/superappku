"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Bike,
  CircleHelp,
  Clock3,
  Compass,
  House,
  Leaf,
  LogOut,
  MapPin,
  Navigation,
  Package,
  Plus,
  Radio,
  Search,
  UserRound,
  Utensils,
  X,
} from "lucide-react";
import { api, browserClient } from "@/lib/browser";
import {
  demoPoints,
  km,
  roleNames,
  rupiah,
  states,
  terminal,
  time,
  type Dashboard,
  type Line,
  type Menu,
  type Point,
  type Quote,
  type Restaurant,
  type Role,
} from "@/lib/shared";
import { LocationField, MapView } from "./map";
import { Empty, Photo } from "./widgets";
import { DriverPanel, OwnerPanel, OrderCard } from "./workspaces";

type AuthMode = "login" | "register" | "forgot" | "reset";
type Screen =
  "home" | "ride" | "food" | "checkout" | "orders" | "history" | "profile";

function Logo() {
  return (
    <span className="logo">
      <span className="logo-icon">
        <Navigation size={20} fill="currentColor" />
      </span>
      Superapp<span>ku</span>
    </span>
  );
}

function Landing({
  open,
  configured,
  mapsReady,
}: {
  open: (mode: AuthMode) => void;
  configured: boolean;
  mapsReady: boolean;
}) {
  return (
    <>
      <header className="landing-top">
        <a href="#" aria-label="Superappku beranda">
          <Logo />
        </a>
        <nav aria-label="Navigasi utama">
          <a href="#layanan">Layanan</a>
          <a href="#cara">Cara pakai</a>
        </nav>
        <div className="head-actions">
          <button className="button secondary" onClick={() => open("login")}>
            Masuk
          </button>
          <button className="button primary" onClick={() => open("register")}>
            Daftar <ArrowRight size={16} />
          </button>
        </div>
      </header>
      <main className="landing">
        <section className="hero">
          <div className="hero-content">
            <span className="eyebrow">
              <MapPin size={16} /> BANDUNG BARAT, JAWA BARAT
            </span>
            <h1>
              Jalan dekat.
              <br />
              Jajan <em>lokal.</em>
            </h1>
            <p>
              Pesan ojek dan makanan favoritmu, dari Jatimekar hingga
              Padalarang.
            </p>
            <div className="hero-actions">
              <button
                className="button accent"
                onClick={() => open("register")}
              >
                Daftar sekarang <ArrowRight size={18} />
              </button>
              <a href="#layanan" className="hero-link">
                Lihat layanan <ArrowDown size={16} />
              </a>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true" />
          <span className="hero-caption">
            <MapPin size={16} /> Jatimekar — Padalarang
          </span>
        </section>
        {!configured && (
          <p className="setup-banner">
            <CircleHelp size={18} /> Supabase belum terhubung. Pendaftaran dan
            pemesanan tersedia setelah konfigurasi proyek diisi.
          </p>
        )}
        {configured && !mapsReady && (
          <p className="setup-banner">
            <CircleHelp size={18} /> Peta sungguhan belum dikonfigurasi. Gunakan
            Mode Demo untuk menguji rute dan tracking.
          </p>
        )}
        <section id="layanan" className="landing-section">
          <div className="section-intro">
            <div>
              <span className="eyebrow dark">LAYANAN SUPERAPPKU</span>
              <h2>Mau ke mana hari ini?</h2>
            </div>
          </div>
          <div className="service-grid">
            <button
              className="service ride-service"
              onClick={() => open("login")}
            >
              <span className="service-icon">
                <Bike size={27} />
              </span>
              <span>
                <strong>Ojek</strong>
                <small>
                  Pesan perjalanan dan lihat tarif sebelum berangkat.
                </small>
              </span>
              <ArrowRight className="service-arrow" size={22} />
            </button>
            <button
              className="service food-service"
              onClick={() => open("login")}
            >
              <span className="service-icon">
                <Utensils size={25} />
              </span>
              <span>
                <strong>Pesan Makanan</strong>
                <small>Pilih menu dari kedai dan resto lokal.</small>
              </span>
              <ArrowRight className="service-arrow" size={22} />
            </button>
          </div>
        </section>
        <section id="cara" className="landing-section how">
          <h2>Cara pakai</h2>
          <div className="how-grid">
            <div>
              <UserRound />
              <h3>Buat akun</h3>
              <p>Pilih peran Konsumen, Driver, atau Pemilik Resto.</p>
            </div>
            <div>
              <Compass />
              <h3>Mulai dari dashboard</h3>
              <p>Pesan perjalanan, terima order, atau kelola menu resto.</p>
            </div>
            <div>
              <Radio />
              <h3>Ikuti pesanan</h3>
              <p>
                Lihat perubahan status dan posisi driver selama order aktif.
              </p>
            </div>
          </div>
        </section>
      </main>
      <footer className="footer">
        <Logo />
        <span>
          <Leaf size={16} /> Ojek & kuliner lokal Bandung Barat
        </span>
      </footer>
    </>
  );
}

function AuthForm({
  mode,
  setMode,
  close,
  onSuccess,
  configured,
}: {
  mode: AuthMode;
  setMode: (mode: AuthMode) => void;
  close: () => void;
  onSuccess: () => Promise<void>;
  configured: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const modal = useRef<HTMLElement>(null);
  useEffect(() => {
    const dialog = modal.current;
    const previous = document.activeElement as HTMLElement | null;
    dialog?.querySelector("input")?.focus();
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        dialog?.querySelector<HTMLButtonElement>(".close")?.click();
        return;
      }
      if (e.key !== "Tab" || !dialog) return;
      const controls = [
        ...dialog.querySelectorAll<HTMLElement>(
          "button:not(:disabled), input, select, a[href]",
        ),
      ];
      const first = controls[0],
        last = controls.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      }
      if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    }
    dialog?.addEventListener("keydown", key);
    return () => {
      dialog?.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, []);
  const heading = {
    login: "Masuk ke Superappku",
    register: "Buat akun Superappku",
    forgot: "Atur ulang password",
    reset: "Buat password baru",
  }[mode];
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    setSuccess(false);
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    try {
      if (
        ["reset", "register"].includes(mode) &&
        fields.password !== fields.confirm
      )
        throw new Error("Konfirmasi password belum sama.");
      await api(mode, fields);
      if (mode === "forgot") {
        setMessage(
          "Jika email terdaftar, tautan reset akan dikirim. Buka tautan di browser yang sama.",
        );
        setSuccess(true);
      } else {
        if (mode === "reset") window.history.replaceState(null, "", "/");
        await onSuccess();
      }
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="overlay">
      <section
        ref={modal}
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
      >
        <button
          className="icon-button close"
          aria-label="Tutup formulir"
          onClick={close}
        >
          <X size={22} />
        </button>
        <Logo />
        <h2 id="auth-title">{heading}</h2>
        {!configured && (
          <p className="notice">
            Supabase belum terhubung. Isi konfigurasi proyek untuk menggunakan
            formulir.
          </p>
        )}
        <form onSubmit={submit}>
          {mode === "register" && (
            <>
              <label>
                Nama lengkap
                <input
                  name="name"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={100}
                />
              </label>
              <label>
                Nomor HP
                <input
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="081234567890"
                  pattern="[+]?[0-9]{8,16}"
                  required
                />
              </label>
            </>
          )}
          {mode !== "reset" && (
            <label>
              Email
              <input name="email" type="email" autoComplete="email" required />
            </label>
          )}
          {mode !== "forgot" && (
            <label>
              Password
              <input
                name="password"
                type="password"
                required
                minLength={8}
                maxLength={72}
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
              />
            </label>
          )}
          {["reset", "register"].includes(mode) && (
            <label>
              Konfirmasi password
              <input
                name="confirm"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
              />
            </label>
          )}
          {mode === "register" && (
            <label>
              Daftar sebagai
              <select name="role">
                {Object.entries(roleNames).map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {message && (
            <p className={success ? "success" : "notice"} role="status">
              {message}
            </p>
          )}
          <button
            className="button primary wide"
            disabled={busy || !configured}
          >
            {busy
              ? "Memproses…"
              : {
                  login: "Masuk",
                  register: "Daftar",
                  forgot: "Kirim tautan reset",
                  reset: "Simpan password",
                }[mode]}
            <ArrowRight size={17} />
          </button>
        </form>
        {mode === "login" && (
          <div className="auth-actions">
            <button className="text-button" onClick={() => setMode("forgot")}>
              Lupa password?
            </button>
            <button className="text-button" onClick={() => setMode("register")}>
              Buat akun
            </button>
          </div>
        )}
        {(mode === "forgot" || mode === "register") && (
          <button className="text-button" onClick={() => setMode("login")}>
            Kembali ke Masuk
          </button>
        )}
      </section>
    </div>
  );
}

export default function Superapp({
  configured,
  mapsReady,
}: {
  configured: boolean;
  mapsReady: boolean;
}) {
  const [snapshot, setSnapshot] = useState<Dashboard | null>(null);
  const [auth, setAuth] = useState<AuthMode | null>(null);
  const [loading, setLoading] = useState(configured);
  const [connection, setConnection] = useState<
    "connecting" | "live" | "retry" | "offline"
  >("connecting");
  const [screen, setScreen] = useState<Screen>("home");
  const [demo, setDemo] = useState(!mapsReady);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inProgress = useRef(false);
  const snapshotVersion = useRef(0);
  const profileId = snapshot?.profile.id;
  const refresh = useCallback(async () => {
    const version = ++snapshotVersion.current;
    try {
      const result = await api<Dashboard>("dashboard");
      if (version === snapshotVersion.current) setSnapshot(result);
    } catch (e) {
      if (version !== snapshotVersion.current) return;
      if ((e as { status?: number }).status === 401) {
        setSnapshot(null);
        return;
      }
      throw e;
    }
  }, []);
  useEffect(() => {
    const recovery = new URLSearchParams(location.search).get("reset");
    if (recovery === "1") setAuth("reset");
    if (recovery === "error") {
      setAuth("forgot");
      setError("Tautan reset tidak valid atau sudah kedaluwarsa.");
    }
    if (!configured) return;
    refresh()
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [configured, refresh]);
  useEffect(() => {
    if (!profileId) return;
    const client = browserClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    function queue() {
      clearTimeout(timer);
      timer = setTimeout(
        () => refresh().catch(() => setConnection("retry")),
        180,
      );
    }
    const channel = client
      .channel("superappku-" + profileId)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        queue,
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "driver_positions" },
        queue,
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "driver_positions" },
        queue,
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "offer_signal" },
        queue,
      )
      .subscribe((status: string) =>
        setConnection(status === "SUBSCRIBED" ? "live" : "retry"),
      );
    const poll = setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) queue();
    }, 5000);
    const online = () => {
      setConnection("retry");
      queue();
    };
    const offline = () => setConnection("offline");
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", queue);
    return () => {
      clearInterval(poll);
      clearTimeout(timer);
      void client.removeChannel(channel);
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", queue);
    };
  }, [profileId, refresh]);
  async function perform(fn: () => Promise<unknown>, success: string) {
    if (inProgress.current) return false;
    inProgress.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
      setMessage(success);
      try {
        await refresh();
      } catch {
        setError("Perubahan tersimpan. Pembaruan tampilan tertunda.");
      }
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
      inProgress.current = false;
    }
  }
  const move = (id: string, move: string) =>
    perform(
      () => api("transition", { id, move }),
      move === "claim"
        ? "Order berhasil diterima."
        : "Status pesanan diperbarui.",
    );
  function go(next: Screen) {
    setScreen(next);
    setError("");
    setMessage("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function changeDemo(next: boolean) {
    if (!next && !mapsReady) {
      setError("Peta sungguhan belum dikonfigurasi.");
      return;
    }
    setDemo(next);
    setError("");
  }
  if (loading)
    return (
      <main className="initial">
        <Logo />
        <p role="status">Memuat Superappku…</p>
      </main>
    );
  return (
    <>
      {!snapshot ? (
        <Landing open={setAuth} configured={configured} mapsReady={mapsReady} />
      ) : (
        <>
          <header className="app-top">
            <button className="logo-button" onClick={() => go("home")}>
              <Logo />
            </button>
            <div className="app-top-right">
              <span className="role-chip">
                {roleNames[snapshot.profile.role]}
              </span>
              <button
                className="avatar"
                title="Akun"
                aria-label="Akun"
                onClick={() => go("profile")}
              >
                {snapshot.profile.name.slice(0, 1).toUpperCase()}
              </button>
            </div>
          </header>
          <main className="dashboard">
            <div className="workbar">
              <span>
                <MapPin size={17} /> Bandung Barat
              </span>
              <label className="demo-switch">
                <input
                  type="checkbox"
                  checked={demo}
                  onChange={(e) => changeDemo(e.target.checked)}
                />{" "}
                Mode Demo
              </label>
            </div>
            {demo && (
              <p className="demo-note">
                Mode Demo aktif untuk pesanan baru. Rute dan posisi simulasi
                diberi label demo.
              </p>
            )}
            {error && (
              <p className="notice" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p className="success" role="status">
                {message}
              </p>
            )}
            {screen === "profile" ? (
              <section className="panel">
                <h1>Akun</h1>
                <dl className="details">
                  <div>
                    <dt>Nama lengkap</dt>
                    <dd>{snapshot.profile.name}</dd>
                  </div>
                  <div>
                    <dt>Nomor HP</dt>
                    <dd>{snapshot.profile.phone}</dd>
                  </div>
                  <div>
                    <dt>Peran</dt>
                    <dd>{roleNames[snapshot.profile.role]}</dd>
                  </div>
                </dl>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={async () => {
                    if (await perform(() => api("logout"), "")) {
                      setSnapshot(null);
                      setAuth(null);
                      go("home");
                    }
                  }}
                >
                  <LogOut size={17} /> Keluar
                </button>
              </section>
            ) : snapshot.profile.role === "consumer" ? (
              <Consumer
                snapshot={snapshot}
                screen={screen}
                go={go}
                demo={demo}
                mapsReady={mapsReady}
                connection={connection}
                busy={busy}
                perform={perform}
                move={move}
              />
            ) : snapshot.profile.role === "driver" ? (
              <DriverPanel
                snapshot={snapshot}
                history={screen === "history"}
                busy={busy}
                perform={perform}
                move={move}
                connection={connection}
              />
            ) : (
              <OwnerPanel
                snapshot={snapshot}
                ordersOnly={screen === "orders"}
                busy={busy}
                perform={perform}
                move={move}
                demo={demo}
                mapsReady={mapsReady}
                connection={connection}
              />
            )}
          </main>
          <nav className="bottom-nav" aria-label="Navigasi dashboard">
            <button
              className={
                ["home", "ride", "food", "checkout"].includes(screen)
                  ? "selected"
                  : ""
              }
              onClick={() => go("home")}
            >
              <House size={20} />
              {snapshot.profile.role === "owner" ? "Resto" : "Beranda"}
            </button>
            {snapshot.profile.role !== "driver" && (
              <button
                className={screen === "orders" ? "selected" : ""}
                onClick={() => go("orders")}
              >
                <Package size={20} />
                Pesanan
              </button>
            )}
            {snapshot.profile.role !== "owner" && (
              <button
                className={screen === "history" ? "selected" : ""}
                onClick={() => go("history")}
              >
                <Clock3 size={20} />
                Riwayat
              </button>
            )}
            <button
              className={screen === "profile" ? "selected" : ""}
              onClick={() => go("profile")}
            >
              <UserRound size={20} />
              Akun
            </button>
          </nav>
        </>
      )}
      {!snapshot && error && (
        <p className="notice landing-error" role="alert">
          {error}
        </p>
      )}
      {auth && (
        <AuthForm
          key={auth}
          mode={auth}
          setMode={setAuth}
          close={() => {
            if (auth === "reset") window.history.replaceState(null, "", "/");
            setAuth(null);
          }}
          configured={configured}
          onSuccess={async () => {
            await refresh();
            setAuth(null);
            go("home");
          }}
        />
      )}
    </>
  );
}

export type WorkProps = {
  snapshot: Dashboard;
  busy: boolean;
  perform: (fn: () => Promise<unknown>, success: string) => Promise<boolean>;
  move: (id: string, action: string) => Promise<boolean>;
  connection: string;
};
function Consumer({
  snapshot,
  screen,
  go,
  demo,
  mapsReady,
  busy,
  perform,
  move,
  connection,
}: WorkProps & {
  screen: Screen;
  go: (screen: Screen) => void;
  demo: boolean;
  mapsReady: boolean;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [basket, setBasket] = useState<{ rid: string; lines: Line[] } | null>(
    null,
  );
  const [cartError, setCartError] = useState("");
  const [focused, setFocused] = useState<string | null>(null);
  const resto = snapshot.restos.find((r) => r.id === selected);
  const cartResto = snapshot.restos.find((r) => r.id === basket?.rid);
  const count =
    basket?.lines.reduce((sum, line) => sum + line.quantity, 0) || 0;
  const change = (r: Restaurant, item: Menu, amount: number) => {
    if (basket && basket.rid !== r.id && basket.lines.length) {
      setCartError(
        "Keranjang berisi menu dari resto lain. Kosongkan keranjang untuk berpindah resto.",
      );
      return;
    }
    setCartError("");
    setBasket((current) => {
      const lines = current?.rid === r.id ? current.lines : [];
      const old = lines.find((line) => line.id === item.id);
      const quantity = Math.min(20, (old?.quantity || 0) + amount);
      const updated = lines.filter((line) => line.id !== item.id);
      return {
        rid: r.id,
        lines:
          quantity > 0
            ? [
                ...updated,
                {
                  id: item.id,
                  price: item.price,
                  quantity,
                  note: old?.note || "",
                },
              ]
            : updated,
      };
    });
  };
  if (screen === "orders" || screen === "history") {
    const list = snapshot.orders.filter(
      (o) => terminal(o.state) === (screen === "history"),
    );
    const preferred = list.find((o) => o.id === focused);
    const ended =
      screen === "orders" &&
      snapshot.orders.find((o) => o.id === focused && terminal(o.state));
    const ordered = preferred
      ? [preferred, ...list.filter((o) => o.id !== focused)]
      : list;
    return (
      <section>
        <h1>{screen === "history" ? "Riwayat pesanan" : "Pesanan aktif"}</h1>
        {ended && (
          <div
            className={ended.state === "completed" ? "success" : "notice"}
            role="status"
          >
            Pesanan {ended.kind === "ride" ? "ojek" : "makanan"} ·{" "}
            {states[ended.state]}{" "}
            <button className="text-button" onClick={() => go("history")}>
              Lihat riwayat
            </button>
          </div>
        )}
        {ordered.length ? (
          ordered.map((o) => (
            <OrderCard
              key={o.id}
              order={o}
              role="consumer"
              move={move}
              busy={busy}
              connection={connection}
            />
          ))
        ) : (
          <Empty
            icon="orders"
            text={
              screen === "history"
                ? "Pesanan yang sudah berakhir akan muncul di sini."
                : "Belum ada pesanan aktif."
            }
          />
        )}
      </section>
    );
  }
  if (screen === "ride" || screen === "checkout") {
    const food = screen === "checkout";
    if (food && (!cartResto || !basket?.lines.length))
      return (
        <section>
          <h1>Checkout</h1>
          <Empty icon="food" text="Keranjang masih kosong." />
          <button className="button primary" onClick={() => go("food")}>
            Cari makanan
          </button>
        </section>
      );
    return (
      <Booking
        key={screen + demo + basket?.rid}
        food={food}
        resto={food ? cartResto : undefined}
        demo={demo}
        mapsReady={mapsReady}
        busy={busy}
        lines={food ? basket!.lines : []}
        updateLine={(id, note) =>
          setBasket((cart) =>
            cart
              ? {
                  ...cart,
                  lines: cart.lines.map((l) =>
                    l.id === id ? { ...l, note } : l,
                  ),
                }
              : cart,
          )
        }
        perform={perform}
        back={() => go(food ? "food" : "home")}
        onOrder={(id) => {
          if (food) setBasket(null);
          setFocused(id);
          go("orders");
        }}
      />
    );
  }
  if (screen === "food") {
    const results = snapshot.restos.filter((r) =>
      [r.name, r.category, ...r.menu.map((m) => m.name)].some((s) =>
        s.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    );
    return (
      <section>
        <button
          className="text-button"
          onClick={() => (resto ? setSelected(null) : go("home"))}
        >
          <ArrowLeft size={17} /> Kembali
        </button>
        <div className="title-row">
          <h1>{resto?.name || "Pesan Makanan"}</h1>
          {count > 0 && (
            <button className="button primary" onClick={() => go("checkout")}>
              Keranjang ({count}) <ArrowRight size={17} />
            </button>
          )}
        </div>
        {cartError && (
          <p className="notice" role="alert">
            {cartError}{" "}
            <button
              className="text-button"
              onClick={() => {
                setBasket(null);
                setCartError("");
              }}
            >
              Kosongkan keranjang
            </button>
          </p>
        )}
        {!resto ? (
          <>
            <label className="search-label">
              Cari resto atau makanan
              <span className="input-icon">
                <Search size={18} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Contoh: nasi tutug oncom"
                />
              </span>
            </label>
            {results.length ? (
              <div className="catalog">
                {results.map((r) => (
                  <button
                    className="resto-card"
                    key={r.id}
                    onClick={() => setSelected(r.id)}
                  >
                    <Photo path={r.photo} name={r.name} demo={r.demo} resto />
                    <span className="resto-body">
                      <strong>{r.name}</strong>
                      <small>{r.category}</small>
                      <span className="badges">
                        <span
                          className={r.open ? "badge green" : "badge muted"}
                        >
                          {r.open ? "Buka" : "Tutup"}
                        </span>
                        {r.demo && <span className="badge orange">Demo</span>}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <Empty
                icon="food"
                text={
                  search
                    ? "Resto atau makanan tidak ditemukan."
                    : "Belum ada resto. Pemilik resto dapat menambahkan katalog."
                }
              />
            )}
          </>
        ) : (
          <>
            <div className="badges">
              <span className={resto.open ? "badge green" : "badge muted"}>
                {resto.open ? "Buka" : "Tutup"}
              </span>
              {resto.demo && <span className="badge orange">Demo</span>}
            </div>
            <p className="muted-text">
              {resto.category} · {resto.hours}
            </p>
            {resto.menu.length ? (
              <div className="menu-list">
                {resto.menu.map((item) => {
                  const qty =
                    basket?.rid === resto.id
                      ? basket.lines.find((l) => l.id === item.id)?.quantity ||
                        0
                      : 0;
                  return (
                    <article className="menu-item" key={item.id}>
                      <Photo
                        path={item.photo}
                        name={item.name}
                        demo={resto.demo}
                      />
                      <div>
                        <h3>{item.name}</h3>
                        <p>{item.description}</p>
                        <strong>{rupiah(item.price)}</strong>
                        {!item.available && (
                          <span className="badge muted">Habis</span>
                        )}
                      </div>
                      <div className="quantity">
                        {qty > 0 && (
                          <>
                            <button
                              aria-label={"Kurangi " + item.name}
                              onClick={() => change(resto, item, -1)}
                            >
                              −
                            </button>
                            <span>{qty}</span>
                          </>
                        )}
                        <button
                          aria-label={"Tambah " + item.name}
                          disabled={!item.available || !resto.open || qty >= 20}
                          onClick={() => change(resto, item, 1)}
                        >
                          <Plus size={17} />
                        </button>
                        {qty > 0 && (
                          <button
                            aria-label={"Hapus " + item.name}
                            onClick={() => change(resto, item, -qty)}
                          >
                            <X size={16} />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <Empty icon="food" text="Belum ada menu di resto ini." />
            )}
          </>
        )}
      </section>
    );
  }
  return (
    <section>
      <div className="dashboard-hero">
        <span className="eyebrow">
          <MapPin size={15} /> JATIMEKAR — PADALARANG
        </span>
        <h1>Halo, {snapshot.profile.name.split(" ")[0]}!</h1>
        <p>Mau pergi atau pesan makan?</p>
      </div>
      <div className="service-grid">
        <button className="service ride-service" onClick={() => go("ride")}>
          <span className="service-icon">
            <Bike size={27} />
          </span>
          <span>
            <strong>Ojek</strong>
            <small>Ke tujuanmu</small>
          </span>
          <ArrowRight className="service-arrow" size={20} />
        </button>
        <button className="service food-service" onClick={() => go("food")}>
          <span className="service-icon">
            <Utensils size={25} />
          </span>
          <span>
            <strong>Pesan Makanan</strong>
            <small>Dari resto lokal</small>
          </span>
          <ArrowRight className="service-arrow" size={20} />
        </button>
      </div>
      <div className="title-row">
        <h2>Pesanan aktif</h2>
        <button className="text-button" onClick={() => go("orders")}>
          Lihat pesanan <ArrowRight size={16} />
        </button>
      </div>
      {snapshot.orders.filter((o) => !terminal(o.state)).length ? (
        snapshot.orders
          .filter((o) => !terminal(o.state))
          .map((o) => (
            <OrderCard
              key={o.id}
              order={o}
              role="consumer"
              move={move}
              busy={busy}
              connection={connection}
            />
          ))
      ) : (
        <Empty icon="orders" text="Belum ada pesanan aktif." />
      )}
    </section>
  );
}
function Booking({
  food,
  resto,
  demo,
  mapsReady,
  busy,
  lines,
  updateLine,
  perform,
  back,
  onOrder,
}: {
  food: boolean;
  resto?: Restaurant;
  demo: boolean;
  mapsReady: boolean;
  busy: boolean;
  lines: Line[];
  updateLine: (id: string, note: string) => void;
  perform: WorkProps["perform"];
  back: () => void;
  onOrder: (id: string) => void;
}) {
  const [pickup, setPickup] = useState<Point | null>(null);
  const [destination, setDestination] = useState<Point | null>(null);
  const [note, setNote] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [message, setMessage] = useState("");
  const [quoting, setQuoting] = useState(false);
  const requestVersion = useRef(0);
  const from = resto?.point || pickup;
  const checkoutDemo = demo || Boolean(resto?.demo);
  const quoteTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const payload = {
    kind: food ? "food" : "ride",
    demo: checkoutDemo,
    pickup: from ?? undefined,
    destination,
    rid: resto?.id,
    lines,
    note,
  };
  const canQuote = Boolean(from && destination && (checkoutDemo || mapsReady));
  const quotePayload = JSON.stringify({
    ...payload,
    note: "",
    lines: lines.map((line) => ({ ...line, note: "" })),
  });
  const calculate = useCallback(async (request: string) => {
    clearTimeout(quoteTimer.current);
    const version = ++requestVersion.current;
    setQuoting(true);
    setMessage("");
    setQuote(null);
    try {
      const result = await api<Quote>("quote", JSON.parse(request));
      if (version === requestVersion.current) setQuote(result);
    } catch (e) {
      if (version === requestVersion.current) setMessage((e as Error).message);
    } finally {
      if (version === requestVersion.current) setQuoting(false);
    }
  }, []);
  useEffect(() => {
    if (!canQuote) return;
    setQuote(null);
    quoteTimer.current = setTimeout(() => void calculate(quotePayload), 350);
    return () => {
      clearTimeout(quoteTimer.current);
      ++requestVersion.current;
    };
  }, [canQuote, quotePayload, calculate]);
  function change(set: (point: Point | null) => void, p: Point | null) {
    ++requestVersion.current;
    setQuoting(false);
    set(p);
    setQuote(null);
    setMessage("");
  }
  async function order() {
    if (!quote) return;
    let id = "";
    const success = await perform(async () => {
      id = (
        await api<{ id: string }>("order", {
          ...payload,
          expected: quote.total,
        })
      ).id;
    }, "Pesanan berhasil dibuat.");
    if (success) onOrder(id);
  }
  const tripMap = (
    <MapView
      demo={checkoutDemo}
      points={[from, destination].filter((p): p is Point => Boolean(p))}
      destinationOnly={!from && Boolean(destination)}
      route={quote?.route}
    />
  );
  return (
    <section>
      <button className="text-button" onClick={back}>
        <ArrowLeft size={17} /> Kembali
      </button>
      <h1>{food ? "Checkout" : "Pesan Ojek"}</h1>
      {!food && (
        <section className="ride-map" aria-label="Peta perjalanan ojek">
          {tripMap}
          <div className="ride-map-key">
            <span><b>A</b> Titik jemput</span>
            <span><b>B</b> Tujuan</span>
            <span role="status">
              {quoting
                ? "Menghitung rute…"
                : quote
                  ? `${km(quote.meters)} · ${Math.max(1, Math.ceil(quote.seconds / 60))} menit`
                  : "Pilih titik jemput dan tujuan"}
            </span>
          </div>
        </section>
      )}
      <div className="split">
        <div className="panel">
          {!food && <h2>Lokasi perjalanan</h2>}
          {food && checkoutDemo && <span className="badge orange">Mode Demo</span>}
          {!checkoutDemo && !mapsReady && (
            <p className="notice">
              Peta belum dikonfigurasi. Aktifkan Mode Demo.
            </p>
          )}
          {food ? (
            <>
              <h2>{resto?.name}</h2>
              <div className="cart-lines">
                {lines.map((l) => (
                  <div key={l.id}>
                    <div className="row-between">
                      <strong>
                        {l.quantity} ×{" "}
                        {resto?.menu.find((m) => m.id === l.id)?.name || "Menu"}
                      </strong>
                      <span>{rupiah(l.price * l.quantity)}</span>
                    </div>
                    <label>
                      Catatan item
                      <input
                        value={l.note}
                        maxLength={300}
                        onChange={(e) => updateLine(l.id, e.target.value)}
                        placeholder="Contoh: sambal dipisah"
                      />
                    </label>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <LocationField
              label="Titik Jemput"
              value={pickup}
              onChange={(p) => change(setPickup, p)}
              demo={checkoutDemo}
              mapsReady={mapsReady}
            />
          )}
          <LocationField
            label={food ? "Alamat Antar" : "Tujuan"}
            value={destination}
            onChange={(p) => change(setDestination, p)}
            demo={checkoutDemo}
            mapsReady={mapsReady}
          />
          <label>
            Catatan pesanan
            <textarea
              value={note}
              maxLength={500}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Opsional"
            />
          </label>
          <button
            className="button secondary"
            onClick={() => calculate(quotePayload)}
            disabled={!canQuote || quoting || busy}
          >
            {quoting
              ? "Menghitung rute…"
              : quote
                ? "Hitung ulang"
                : food
                  ? "Hitung ongkir"
                  : "Hitung rute dan tarif"}
          </button>
          {message && (
            <p className="notice" role="alert">
              {message}
            </p>
          )}
        </div>
        <div className="panel">
          {food && tripMap}
          <h2>{food ? "Rincian pembayaran" : "Rincian tarif"}</h2>
          {quote ? (
            <>
              <dl className="details">
                {food && (
                  <div>
                    <dt>Subtotal makanan</dt>
                    <dd>{rupiah(quote.subtotal)}</dd>
                  </div>
                )}
                <div>
                  <dt>Jarak {checkoutDemo ? "simulasi" : "rute"}</dt>
                  <dd>{km(quote.meters)}</dd>
                </div>
                <div>
                  <dt>Estimasi waktu</dt>
                  <dd>{Math.max(1, Math.ceil(quote.seconds / 60))} menit</dd>
                </div>
                <div>
                  <dt>Tarif per km</dt>
                  <dd>{rupiah(quote.rate)}</dd>
                </div>
                <div>
                  <dt>{food ? "Ongkir" : "Tarif perjalanan"}</dt>
                  <dd>{rupiah(quote.fee)}</dd>
                </div>
                <div className="total">
                  <dt>Total tunai</dt>
                  <dd>{rupiah(quote.total)}</dd>
                </div>
              </dl>
              <button
                className="button primary wide"
                disabled={busy || quoting}
                onClick={order}
              >
                {busy ? "Menyimpan…" : food ? "Buat Pesanan" : "Pesan Ojek"}{" "}
                <ArrowRight size={18} />
              </button>
            </>
          ) : (
            <p className="muted-text">
              {food
                ? "Pilih alamat antar lalu hitung ongkir."
                : "Pilih kedua titik lalu hitung rute."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
