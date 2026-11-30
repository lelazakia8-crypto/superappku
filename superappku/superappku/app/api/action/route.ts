import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { adminClient, configured, sessionClient } from "@/lib/server";
import { getRoute, searchPlaces } from "@/lib/maps";
import type { Order } from "@/lib/shared";

const point = z.object({
  label: z.string().trim().min(1).max(500),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
const uuid = z.uuid();
const name = z.string().trim().min(2).max(100);
const password = z.string().min(8).max(72);
const role = z.enum(["consumer", "driver", "owner"]);
const quoteInput = z.object({
  kind: z.enum(["ride", "food"]),
  demo: z.boolean(),
  pickup: point.optional(),
  destination: point,
  rid: uuid.optional(),
  note: z.string().max(500).default(""),
  lines: z
    .array(
      z.object({
        id: uuid,
        price: z.number().int().positive().max(10000000),
        quantity: z.number().int().min(1).max(20),
        note: z.string().max(300),
      }),
    )
    .max(30)
    .default([]),
  expected: z.number().int().positive().optional(),
});
const fail = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });
const ok = (value: unknown = true) =>
  NextResponse.json(value, { headers: { "Cache-Control": "no-store" } });
function data<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

export async function POST(req: NextRequest) {
  try {
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== req.headers.get("host"))
      return fail("Permintaan lintas situs ditolak.", 403);
    const body = await req.json();
    const action = z.string().parse(body.action);
    if (!configured())
      return fail(
        "Hubungkan proyek Supabase untuk membuat akun dan menyimpan pesanan.",
        503,
      );
    const db = await sessionClient();

    if (action === "login" || action === "register") {
      const email = z.email().max(254).parse(body.email).toLowerCase();
      const secret = password.parse(body.password);
      if (action === "register") {
        const fields = z
          .object({
            name,
            role,
            phone: z.string().regex(/^\+?[0-9]{8,16}$/),
            confirm: password,
          })
          .parse(body);
        if (secret !== fields.confirm)
          return fail("Konfirmasi password belum sama.");
        const created = await adminClient().auth.admin.createUser({
          email,
          password: secret,
          email_confirm: true,
          app_metadata: {
            superappku_role: fields.role,
            name: fields.name,
            phone: fields.phone,
          },
        });
        if (created.error)
          return fail(
            created.error.code === "email_exists"
              ? "Email sudah terdaftar."
              : "Pendaftaran belum berhasil. Periksa email dan konfigurasi Auth.",
          );
      }
      const session = await db.auth.signInWithPassword({
        email,
        password: secret,
      });
      if (session.error)
        return fail("Gagal masuk. Periksa email dan password kamu.", 401);
      return ok();
    }
    if (action === "forgot") {
      const email = z.email().parse(body.email);
      const site = process.env.APP_URL || req.nextUrl.origin;
      const result = await db.auth.resetPasswordForEmail(email, {
        redirectTo: new URL("/auth/callback", site).href,
      });
      if (result.error && result.error.status !== 404)
        return fail("Email reset belum bisa dikirim. Coba lagi nanti.");
      return ok();
    }
    const auth = await db.auth.getUser();
    if (!auth.data.user) return fail("Masuk terlebih dahulu.", 401);
    const user = auth.data.user.id;
    if (action === "logout") {
      const { error } = await db.auth.signOut({ scope: "local" });
      if (error) throw error;
      return ok();
    }
    if (action === "reset") {
      const { error } = await db.auth.updateUser({
        password: password.parse(body.password),
      });
      if (error) throw error;
      return ok();
    }
    const profile = data(
      await db.from("profiles").select("*").eq("id", user).single(),
    );
    const requireRole = (expected: string) => {
      if (profile.role !== expected)
        throw new Error("Tindakan ini tidak tersedia untuk peran kamu.");
    };

    if (action === "dashboard") {
      const restoQuery = db
        .from("restaurants")
        .select("*,menu(*)")
        .order("name");
      if (profile.role === "owner") restoQuery.eq("owner_id", user);
      const [restos, orders, driver, offers] = await Promise.all([
        profile.role === "driver" ? [] : restoQuery.then(data),
        db
          .from("orders")
          .select("*,order_items(*),order_events(*),driver_positions(*)")
          .order("created_at", { ascending: false })
          .then(data),
        profile.role === "driver"
          ? db
              .from("drivers")
              .select("*")
              .eq("user_id", user)
              .maybeSingle()
              .then(data)
          : null,
        profile.role === "driver" ? db.rpc("available_orders").then(data) : [],
      ]);
      const enriched = await Promise.all(
        (orders as Order[]).map(async (order) => {
          if (profile.role !== "consumer" || !order.driver_id) return order;
          const info = data(
            await db.rpc("assigned_driver", { order_key: order.id }),
          );
          return { ...order, driverInfo: info[0] };
        }),
      );
      const visibleRestos = profile.role === "consumer"
        ? restos?.filter((resto) => !resto.demo || !(
            (resto.name === "Nasi Daun Padalarang" && resto.point?.label === "Demo · Stasiun Padalarang") ||
            (resto.name === "Kedai Sore Jatimekar" && resto.point?.label === "Demo · Jatimekar")
          ))
        : restos;
      return ok({ profile, restos: visibleRestos, orders: enriched, driver, offers });
    }
    if (action === "search") {
      const query = z.string().trim().min(2).max(200).parse(body.query);
      return ok(await searchPlaces(query, z.boolean().parse(body.demo)));
    }
    if (action === "quote" || action === "order") {
      requireRole("consumer");
      const input = quoteInput.parse(body);
      let pickup = input.pickup;
      let subtotal = 0;
      if (input.kind === "food") {
        const rid = uuid.parse(input.rid);
        if (
          !input.lines.length ||
          new Set(input.lines.map((line) => line.id)).size !==
            input.lines.length
        )
          return fail("Periksa isi keranjang.");
        const resto = data(
          await db
            .from("restaurants")
            .select("point,open,demo")
            .eq("id", rid)
            .single(),
        );
        if (!resto?.open) return fail("Resto sedang tutup.");
        if (resto.demo && !input.demo)
          return fail("Resto demo memerlukan Mode Demo.");
        pickup = point.parse(resto.point);
        const rows = data(
          await db
            .from("menu")
            .select("id,price,available")
            .eq("restaurant_id", rid)
            .in(
              "id",
              input.lines.map((line) => line.id),
            ),
        );
        for (const line of input.lines) {
          const item = rows?.find((row) => row.id === line.id);
          if (!item?.available || item.price !== line.price)
            return fail(
              "Harga atau ketersediaan menu berubah. Muat ulang katalog.",
            );
          subtotal += item.price * line.quantity;
        }
      }
      if (!pickup) return fail("Pilih titik jemput.");
      const route = await getRoute(
        pickup,
        input.destination,
        input.demo,
        input.kind === "food",
      );
      const tariff = data(
        await db
          .from("tariffs")
          .select("per_km,minimum")
          .eq("kind", input.kind)
          .single(),
      );
      if (!tariff) return fail("Konfigurasi tarif belum tersedia.");
      const fee = Math.max(
        tariff.minimum,
        Math.round((route.meters * tariff.per_km) / 1000),
      );
      if (action === "quote")
        return ok({
          ...route,
          rate: tariff.per_km,
          fee,
          subtotal,
          total: fee + subtotal,
        });
      if (input.expected !== fee + subtotal)
        return fail("Tarif berubah. Hitung ulang sebelum memesan.");
      const id = data(
        await adminClient().rpc("place_order", {
          actor: user,
          p_kind: input.kind,
          rid: input.kind === "food" ? input.rid : null,
          p_pickup: pickup,
          p_destination: input.destination,
          p_route: route.route,
          p_meters: route.meters,
          p_seconds: route.seconds,
          p_demo: input.demo,
          p_note: input.note,
          lines: input.lines,
          expected_total: input.expected,
        }),
      );
      return ok({ id });
    }
    if (action === "transition") {
      data(
        await db.rpc("change_order", {
          order_key: uuid.parse(body.id),
          action: z
            .enum([
              "claim",
              "cancel",
              "accept",
              "reject",
              "ready",
              "arrive",
              "start",
              "collect",
              "finish",
            ])
            .parse(body.move),
        }),
      );
      return ok();
    }
    if (action === "position") {
      requireRole("driver");
      const coords = point.omit({ label: true }).parse(body);
      data(
        await db.rpc("send_position", {
          order_key: uuid.parse(body.id),
          p_lat: coords.lat,
          p_lng: coords.lng,
          p_demo: z.boolean().parse(body.demo),
        }),
      );
      return ok();
    }
    if (action === "driver") {
      requireRole("driver");
      const fields = z
        .object({
          vehicle: z.string().trim().min(2).max(80),
          plate: z.string().trim().min(3).max(20),
          online: z.boolean(),
        })
        .parse(body);
      data(
        await db
          .from("drivers")
          .upsert({
            ...fields,
            plate: fields.plate.toUpperCase(),
            user_id: user,
          }),
      );
      return ok();
    }
    const photo = z
      .string()
      .max(300)
      .startsWith(user + "/")
      .nullable();
    if (action === "restaurant") {
      requireRole("owner");
      const fields = z
        .object({
          name,
          category: z.string().trim().min(2).max(80),
          hours: z.string().trim().min(1).max(160),
          photo,
          point,
          open: z.boolean(),
          demo: z.boolean(),
        })
        .parse(body);
      if (body.id)
        data(
          await db
            .from("restaurants")
            .update(fields)
            .eq("id", uuid.parse(body.id))
            .select("id")
            .single(),
        );
      else
        data(
          await db.from("restaurants").insert({ ...fields, owner_id: user }),
        );
      return ok();
    }
    if (action === "menu") {
      requireRole("owner");
      const fields = z
        .object({
          restaurant_id: uuid,
          name,
          description: z.string().max(1000),
          photo,
          price: z.number().int().min(1).max(10000000),
          available: z.boolean(),
        })
        .parse(body);
      if (body.id)
        data(
          await db
            .from("menu")
            .update(fields)
            .eq("id", uuid.parse(body.id))
            .select("id")
            .single(),
        );
      else data(await db.from("menu").insert(fields));
      return ok();
    }
    if (action === "delete-menu") {
      requireRole("owner");
      data(
        await db
          .from("menu")
          .delete()
          .eq("id", uuid.parse(body.id))
          .select("id")
          .single(),
      );
      return ok();
    }
    return fail("Tindakan tidak dikenal.", 404);
  } catch (error) {
    if (error instanceof z.ZodError)
      return fail(
        "Periksa kembali isian " +
          (error.issues[0]?.path.join(".") || "formulir") +
          ".",
      );
    return fail(
      error instanceof Error ? error.message : "Terjadi kesalahan. Coba lagi.",
    );
  }
}
