import assert from "node:assert/strict";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const directory = await mkdtemp(join(tmpdir(), "superappku-db-"));
const migration = await readFile(
  new URL(
    "../supabase/migrations/202611290001_superappku.sql",
    import.meta.url,
  ),
  "utf8",
);
let db;
const customer = "00000000-0000-4000-8000-000000000001";
const owner = "00000000-0000-4000-8000-000000000002";
const driver = "00000000-0000-4000-8000-000000000003";
const rival = "00000000-0000-4000-8000-000000000004";
const otherOwner = "00000000-0000-4000-8000-000000000005";
const pickup = { label: "Demo · Padalarang", lng: 107.4969, lat: -6.8429 };
const destination = { label: "Demo · Jatimekar", lng: 107.317, lat: -6.745 };
const route = [
  [pickup.lng, pickup.lat],
  [destination.lng, destination.lat],
];

async function as(user, query, params = [], role = "authenticated") {
  assert(["authenticated", "service_role", "anon"].includes(role));
  return db.transaction(async (tx) => {
    await tx.exec("set local role " + role);
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
      user || "",
    ]);
    return (await tx.query(query, params)).rows;
  });
}
const change = (user, id, action) =>
  as(user, "select public.change_order($1,$2)", [id, action]);
const locate = (user, id, demo = true) =>
  as(user, "select public.send_position($1,107.46,-6.84,$2)", [id, demo]);
const read = (user, id) => as(user, "select * from orders where id=$1", [id]);
const state = async (user, id) => (await read(user, id))[0]?.state;
const place = async ({
  kind = "ride",
  rid = null,
  meters = 3000.24,
  subtotal = 0,
  lines = [],
  expected,
} = {}) => {
  const fee =
    kind === "ride"
      ? Math.max(8000, Math.round(meters * 3))
      : Math.max(6000, Math.round(meters * 2.5));
  const rows = await as(
    null,
    "select public.place_order($1,$2,$3,$4,$5,$6,$7,300,true,$8,'Antar ke depan',$9) as id",
    [
      customer,
      kind,
      rid,
      JSON.stringify(pickup),
      JSON.stringify(destination),
      JSON.stringify(route),
      meters,
      JSON.stringify(lines),
      expected ?? fee + subtotal,
    ],
    "service_role",
  );
  return rows[0].id;
};

try {
  db = await PGlite.create(directory);
  // Test harness provides the small part of Supabase's system schemas that the migration uses.
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create table auth.users(id uuid primary key,raw_app_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
    grant usage on schema auth to authenticated,anon,service_role;
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
    create table storage.objects(bucket_id text,name text);
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated;
    grant insert on storage.objects to authenticated;
    create function storage.foldername(text) returns text[] language sql immutable as $$ select string_to_array($1,'/') $$;
    create publication supabase_realtime;
  `);
  await db.exec(migration);
  await db.exec(await readFile(new URL("../supabase/migrations/202611300001_gps_perangkat.sql", import.meta.url), "utf8"));

  for (const [id, role] of [
    [customer, "consumer"],
    [owner, "owner"],
    [driver, "driver"],
    [rival, "driver"],
    [otherOwner, "owner"],
  ]) {
    await db.query("insert into auth.users values($1,'{}')", [id]);
    await db.query("update auth.users set raw_app_meta_data=$2 where id=$1", [
      id,
      JSON.stringify({
        superappku_role: role,
        name: "Akun " + role,
        phone: "081234567890",
      }),
    ]);
    const profiles = await as(id, "select * from profiles");
    assert.equal(profiles.length, 1);
    assert.equal(profiles[0].role, role);
  }
  await assert.rejects(
    as(customer, "update profiles set role='driver'"),
    /permission denied/,
  );
  await assert.rejects(
    as(
      customer,
      "insert into drivers values(auth.uid(),'Honda Beat','D 1234 AB',true)",
    ),
    /row-level security/,
  );
  for (const id of [driver, rival])
    await as(
      id,
      "insert into drivers values(auth.uid(),'Honda Beat','D 1234 AB',true)",
    );
  console.log("PASS profil tiga peran, peran tetap, dan aturan driver online");

  await assert.rejects(place({ expected: 1 }), /Tarif berubah/);
  const ride = await place();
  assert.equal(Number((await read(customer, ride))[0].fee), 9001);
  assert.equal(await state(customer, ride), "searching");
  assert.deepEqual(await read(driver, ride), []);
  const [offer] = await as(driver, "select * from available_orders()");
  assert.equal(offer.id, ride);
  assert.equal(offer.pickup.label, pickup.label);
  assert(!("destination" in offer));
  await assert.rejects(change(owner, ride, "claim"), /Online/);
  const claims = await Promise.allSettled([
    change(driver, ride, "claim"),
    change(rival, ride, "claim"),
  ]);
  assert.equal(
    claims.filter((result) => result.status === "fulfilled").length,
    1,
  );
  const winner = claims[0].status === "fulfilled" ? driver : rival;
  const loser = winner === driver ? rival : driver;
  assert.equal(await state(winner, ride), "to_pickup");
  await assert.rejects(change(customer, ride, "cancel"), /tidak tersedia/);
  await assert.rejects(change(winner, ride, "finish"), /tidak tersedia/);
  await assert.rejects(locate(loser, ride), /Tracking tidak tersedia/);

  await locate(winner, ride);
  assert.equal(
    (await as(customer, "select * from driver_positions"))[0].demo,
    true,
  );
  assert.equal((await as(winner, "select * from driver_positions")).length, 1);
  assert.deepEqual(await as(owner, "select * from driver_positions"), []);
  assert.deepEqual(await as(loser, "select * from driver_positions"), []);
  const second = await place({ meters: 500 });
  assert.equal(Number((await read(customer, second))[0].fee), 8000);
  await assert.rejects(change(winner, second, "claim"), /order aktif/);
  await change(customer, second, "cancel");
  assert.equal(await state(customer, second), "cancelled");
  for (const action of ["arrive", "start", "finish"])
    await change(winner, ride, action);
  assert.equal(await state(customer, ride), "completed");
  assert.deepEqual(await as(customer, "select * from driver_positions"), []);
  await assert.rejects(locate(winner, ride), /Tracking tidak tersedia/);
  console.log(
    "PASS ojek, tarif minimum dan pembulatan, klaim tunggal, pembatalan, dan privasi tracking",
  );

  const [resto] = await as(
    owner,
    `insert into restaurants(owner_id,name,category,point,hours,open,demo)
    values(auth.uid(),'Kedai Demo','Masakan Sunda',$1,'08.00–20.00',true,true) returning id`,
    [JSON.stringify(pickup)],
  );
  const [menu] = await as(
    owner,
    `insert into menu(restaurant_id,name,price) values($1,'Ayam Bakar',24000) returning id`,
    [resto.id],
  );
  assert.equal((await as(customer, "select * from menu")).length, 1);
  assert.deepEqual(await as(otherOwner, "select * from restaurants"), []);
  assert.deepEqual(await as(otherOwner, "select * from menu"), []);
  assert.deepEqual(
    await as(otherOwner, "update menu set price=1 where id=$1 returning id", [
      menu.id,
    ]),
    [],
  );
  await as(
    owner,
    "insert into storage.objects(bucket_id,name) values('catalog-photos',$1)",
    [owner + "/foto.webp"],
  );
  await assert.rejects(
    as(
      owner,
      "insert into storage.objects(bucket_id,name) values('catalog-photos',$1)",
      [otherOwner + "/foto.webp"],
    ),
    /row-level security/,
  );
  const lines = [
    { id: menu.id, quantity: 2, price: 24000, note: "Sambal dipisah" },
  ];
  const foodParams = {
    kind: "food",
    rid: resto.id,
    meters: 1000,
    subtotal: 48000,
    lines,
  };
  await as(owner, "update restaurants set open=false where id=$1", [resto.id]);
  await assert.rejects(place(foodParams), /sedang tutup/);
  await as(owner, "update restaurants set open=true where id=$1", [resto.id]);
  await as(owner, "update menu set available=false where id=$1", [menu.id]);
  await assert.rejects(place(foodParams), /ketersediaan|Menu atau jumlah/);
  await as(owner, "update menu set available=true,price=25000 where id=$1", [
    menu.id,
  ]);
  await assert.rejects(place(foodParams), /Harga menu berubah/);
  await as(owner, "update menu set price=24000 where id=$1", [menu.id]);

  const cancelledFood = await place(foodParams);
  await change(customer, cancelledFood, "cancel");
  const rejected = await place(foodParams);
  await change(owner, rejected, "reject");
  assert.equal(await state(customer, rejected), "rejected");
  const food = await place(foodParams);
  assert.equal(Number((await read(customer, food))[0].total), 54000);
  assert.equal(await state(owner, food), "pending");
  assert.deepEqual(await as(driver, "select * from available_orders()"), []);
  await assert.rejects(change(otherOwner, food, "accept"), /tidak tersedia/);
  await change(owner, food, "accept");
  assert.equal(await state(customer, food), "preparing");
  assert.equal(
    (await as(driver, "select * from available_orders()"))[0].id,
    food,
  );
  await change(driver, food, "claim");
  await assert.rejects(change(driver, food, "collect"), /tidak tersedia/);
  await assert.rejects(change(customer, food, "cancel"), /tidak tersedia/);
  await change(owner, food, "ready");
  await change(driver, food, "collect");
  await locate(driver, food, false);
  assert.equal((await as(customer, "select demo from driver_positions where order_id=$1", [food]))[0].demo, false);
  await change(driver, food, "finish");
  await as(owner, "delete from menu where id=$1", [menu.id]);
  const [saved] = await as(
    customer,
    "select * from order_items where order_id=$1",
    [food],
  );
  assert.deepEqual(
    [saved.name, saved.unit_price, saved.quantity, saved.note],
    ["Ayam Bakar", 24000, 2, "Sambal dipisah"],
  );
  assert.equal(
    (await as(customer, "select * from order_events where order_id=$1", [food]))
      .length,
    5,
  );
  await assert.rejects(
    as(null, "select * from orders", [], "anon"),
    /permission denied/,
  );
  await assert.rejects(
    as(
      customer,
      "select public.place_order($1,'food',$2,$3,$4,$5,1,1,true,$6,'',1)",
      [
        customer,
        resto.id,
        JSON.stringify(pickup),
        JSON.stringify(destination),
        JSON.stringify(route),
        JSON.stringify(lines),
      ],
    ),
    /permission denied/,
  );
  console.log(
    "PASS makanan, hak akses resto, ongkir minimum, penolakan, dan snapshot menu",
  );

  await assert.rejects(
    as(customer, "select public.seed_catalog()"),
    /pemilik resto/,
  );
  await as(owner, "select public.seed_catalog()");
  await as(owner, "select public.seed_catalog()");
  assert.equal(
    (await as(owner, "select id from restaurants where demo")).length,
    3,
  );
  assert.equal((await as(owner, "select id from menu")).length, 4);
  console.log("PASS katalog demo terisi ulang tanpa duplikasi");

  await db.close();
  db = await PGlite.create(directory);
  assert.equal(await state(customer, food), "completed");
  assert.equal(await state(owner, food), "completed");
  assert.equal(await state(driver, food), "completed");
  assert.deepEqual(await as(customer, "select * from driver_positions"), []);
  console.log(
    "PASS data persisten setelah database dibuka ulang untuk tiga identitas",
  );
} finally {
  if (db && !db.closed) await db.close();
  await rm(directory, { recursive: true, force: true });
}
