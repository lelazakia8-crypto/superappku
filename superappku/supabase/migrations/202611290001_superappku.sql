create type public.account_role as enum ('consumer','driver','owner');
create type public.order_kind as enum ('ride','food');
create type public.order_state as enum ('searching','to_pickup','arrived','riding','pending','preparing','ready','delivering','completed','rejected','cancelled');

create table public.profiles (
 id uuid primary key references auth.users on delete cascade,
 name text not null check (length(name) between 2 and 100),
 phone text not null check (phone ~ '^[+]?[0-9]{8,16}$'),
 role public.account_role not null
);
create function public.register_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 if new.raw_app_meta_data->>'superappku_role' is not null then
  insert into public.profiles (id,name,phone,role)
  values (new.id,new.raw_app_meta_data->>'name',new.raw_app_meta_data->>'phone',(new.raw_app_meta_data->>'superappku_role')::public.account_role)
  on conflict (id) do nothing;
 end if;
 return new;
end $$;
-- Auth can write the application metadata after the initial user insert.
create trigger superappku_new_user after insert or update of raw_app_meta_data on auth.users for each row execute function public.register_profile();

create table public.drivers (
 user_id uuid primary key references public.profiles,
 vehicle text not null check (length(trim(vehicle)) between 2 and 80),
 plate text not null check (length(trim(plate)) between 3 and 20),
 online boolean not null default false
);
create table public.restaurants (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.profiles,
 name text not null check (length(trim(name)) between 2 and 100),
 category text not null check (length(trim(category)) between 2 and 80),
 photo text, point jsonb not null, hours text not null,
 open boolean not null default false, demo boolean not null default false
);
create table public.menu (
 id uuid primary key default gen_random_uuid(),
 restaurant_id uuid not null references public.restaurants,
 name text not null check (length(trim(name)) between 2 and 100),
 description text not null default '', photo text,
 price integer not null check (price between 1 and 10000000),
 available boolean not null default true
);
create table public.tariffs (
 kind public.order_kind primary key, per_km integer not null check(per_km > 0),
 minimum integer not null check(minimum > 0)
);
insert into public.tariffs values ('ride',3000,8000),('food',2500,6000);
create table public.orders (
 id uuid primary key default gen_random_uuid(),
 consumer_id uuid not null references public.profiles,
 driver_id uuid references public.drivers(user_id),
 restaurant_id uuid references public.restaurants,
 kind public.order_kind not null, state public.order_state not null,
 pickup jsonb not null, destination jsonb not null, route jsonb not null,
 meters numeric not null check(meters > 0), seconds integer not null check(seconds >= 0),
 rate integer not null, fee bigint not null, subtotal bigint not null,
 total bigint generated always as (fee + subtotal) stored,
 note text not null default '', demo boolean not null,
 created_at timestamptz not null default now(),
 check ((kind = 'food') = (restaurant_id is not null))
);
create unique index one_active_driver on public.orders(driver_id) where driver_id is not null and state not in ('completed','rejected','cancelled');
create index orders_consumer on public.orders(consumer_id,created_at desc);
create index orders_restaurant on public.orders(restaurant_id,created_at desc);
create index menu_restaurant on public.menu(restaurant_id);
create table public.order_items (
 order_id uuid references public.orders on delete cascade, item_id uuid,
 name text not null, unit_price integer not null, quantity integer not null, note text not null,
 primary key(order_id,item_id)
);
create table public.order_events (
 id bigint generated always as identity primary key,
 order_id uuid not null references public.orders on delete cascade,
 state public.order_state not null, actor uuid not null references public.profiles,
 created_at timestamptz not null default now()
);
create table public.driver_positions (
 order_id uuid primary key references public.orders on delete cascade,
 lng double precision not null check (lng between -180 and 180),
 lat double precision not null check (lat between -90 and 90),
 demo boolean not null, updated_at timestamptz not null default now()
);

create function public.my_role() returns public.account_role language sql stable security definer set search_path='' as $$
 select role from public.profiles where id=auth.uid()
$$;
create function public.owns_restaurant(rid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.restaurants where id=rid and owner_id=auth.uid())
$$;
alter table public.profiles enable row level security;
alter table public.drivers enable row level security;
alter table public.restaurants enable row level security;
alter table public.menu enable row level security;
alter table public.tariffs enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;
alter table public.driver_positions enable row level security;
revoke all on public.profiles, public.drivers, public.restaurants, public.menu, public.tariffs, public.orders, public.order_items, public.order_events, public.driver_positions from anon, authenticated;
grant select on public.profiles, public.drivers, public.restaurants, public.menu, public.tariffs, public.orders, public.order_items, public.order_events, public.driver_positions to authenticated;
grant insert, update on public.drivers, public.restaurants to authenticated;
grant insert, update, delete on public.menu to authenticated;
create policy profile_self on public.profiles for select to authenticated using (id=auth.uid());
create policy driver_self on public.drivers for select to authenticated using (user_id=auth.uid());
create policy driver_write on public.drivers for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid() and public.my_role()='driver');
create policy resto_read on public.restaurants for select to authenticated using (public.my_role()='consumer' or owner_id=auth.uid());
create policy resto_write on public.restaurants for all to authenticated using (owner_id=auth.uid()) with check (owner_id=auth.uid() and public.my_role()='owner');
create policy menu_read on public.menu for select to authenticated using (public.my_role()='consumer' or public.owns_restaurant(restaurant_id));
create policy menu_write on public.menu for all to authenticated using (public.owns_restaurant(restaurant_id)) with check (public.owns_restaurant(restaurant_id));
create policy tariff_read on public.tariffs for select to authenticated using (true);
create policy order_read on public.orders for select to authenticated using (consumer_id=auth.uid() or driver_id=auth.uid() or public.owns_restaurant(restaurant_id));
create policy items_read on public.order_items for select to authenticated using (exists (select 1 from public.orders where id=order_id));
create policy events_read on public.order_events for select to authenticated using (exists (select 1 from public.orders where id=order_id));
create policy position_read on public.driver_positions for select to authenticated using (exists (
 select 1 from public.orders where id=order_id and (consumer_id=auth.uid() or driver_id=auth.uid()) and state not in ('completed','rejected','cancelled')
));

create function public.seed_catalog() returns void
language plpgsql set search_path='' as $$
declare actor uuid:=auth.uid(); sample record; item record; rid uuid;
begin
 if public.my_role() is distinct from 'owner'::public.account_role then
  raise exception 'Hanya pemilik resto yang dapat mengisi katalog demo.';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,20261129));
 for sample in select * from (values
  ('Nasi Daun Padalarang','Masakan Sunda','Demo · Stasiun Padalarang',107.4969,-6.8429),
  ('Kedai Sore Jatimekar','Kopi & Camilan','Demo · Jatimekar',107.317,-6.745)
 ) as demo_restos(name,category,label,lng,lat) loop
  select r.id into rid from public.restaurants r where r.owner_id=actor and r.name=sample.name and r.demo order by r.id limit 1;
  if not found then
   insert into public.restaurants(owner_id,name,category,point,hours,open,demo)
   values(actor,sample.name,sample.category,jsonb_build_object('label',sample.label,'lng',sample.lng,'lat',sample.lat),'Setiap hari, 08.00–20.00 WIB',true,true)
   returning id into rid;
  end if;
  for item in select name,price from (values
   ('Nasi Daun Padalarang','Nasi Tutug Oncom',18000),
   ('Nasi Daun Padalarang','Ayam Bakar Sambal',26000),
   ('Kedai Sore Jatimekar','Es Kopi Gula Aren',16000),
   ('Kedai Sore Jatimekar','Pisang Bakar Keju',14000)
  ) as demo_items(resto,name,price) where resto=sample.name loop
   insert into public.menu(restaurant_id,name,price,description)
   select rid,item.name,item.price,'Menu fiktif untuk pengujian Superappku.'
   where not exists(select 1 from public.menu m where m.restaurant_id=rid and m.name=item.name);
  end loop;
 end loop;
end $$;
revoke execute on function public.seed_catalog() from public,anon,authenticated;
grant execute on function public.seed_catalog() to authenticated;

create function public.available_orders() returns table(id uuid,kind public.order_kind,meters numeric,pickup jsonb,fee bigint,demo boolean)
language sql stable security definer set search_path='' as $$
 select o.id,o.kind,o.meters,o.pickup,o.fee,o.demo from public.orders o
 where o.driver_id is null and o.state in ('searching','preparing','ready')
 and exists(select 1 from public.drivers where user_id=auth.uid() and online)
 order by o.created_at
$$;
create function public.assigned_driver(order_key uuid)
returns table(name text,vehicle text,plate text) language sql stable security definer set search_path='' as $$
 select p.name,d.vehicle,d.plate from public.orders o
 join public.drivers d on d.user_id=o.driver_id join public.profiles p on p.id=d.user_id
 where o.id=order_key and (o.consumer_id=auth.uid() or o.driver_id=auth.uid())
$$;

create function public.place_order(actor uuid,p_kind public.order_kind,rid uuid,p_pickup jsonb,p_destination jsonb,p_route jsonb,
 p_meters numeric,p_seconds int,p_demo boolean,lines jsonb,p_note text,expected_total bigint)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 order_key uuid; initial public.order_state; tariff public.tariffs; resto public.restaurants;
 entry jsonb; item public.menu; quantity int; subtotal_amount bigint:=0; fee_amount bigint;
begin
 if not exists(select 1 from public.profiles where id=actor and role='consumer') then raise exception 'Hanya konsumen yang dapat memesan.'; end if;
 select * into strict tariff from public.tariffs where kind=p_kind for share;
 fee_amount:=greatest(tariff.minimum,round(p_meters::numeric*tariff.per_km/1000)::bigint);
 initial:='searching';
 if p_kind='food' then
  select * into resto from public.restaurants where id=rid for share;
  if not found or not resto.open then raise exception 'Resto sedang tutup.'; end if;
  if resto.point is distinct from p_pickup then raise exception 'Lokasi resto berubah. Hitung ulang ongkir.'; end if;
  if resto.demo and not p_demo then raise exception 'Resto demo memerlukan Mode Demo.'; end if;
  if jsonb_array_length(lines) not between 1 and 30 then raise exception 'Isi keranjang harus 1–30 jenis menu.'; end if;
  initial:='pending';
  for entry in select value from jsonb_array_elements(lines) loop
   select * into item from public.menu where id=(entry->>'id')::uuid and restaurant_id=rid for share;
   quantity:=(entry->>'quantity')::int;
   if not found or not item.available or quantity is null or quantity not between 1 and 20 then raise exception 'Menu atau jumlah pesanan sudah berubah.'; end if;
   if item.price is distinct from (entry->>'price')::int then raise exception 'Harga menu berubah. Muat ulang katalog.'; end if;
   subtotal_amount:=subtotal_amount+item.price*quantity;
  end loop;
 end if;
 if expected_total is distinct from (subtotal_amount+fee_amount) then raise exception 'Tarif berubah. Hitung ulang sebelum memesan.'; end if;
 insert into public.orders(consumer_id,restaurant_id,kind,state,pickup,destination,route,meters,seconds,rate,fee,subtotal,demo,note)
 values(actor,rid,p_kind,initial,p_pickup,p_destination,p_route,p_meters,p_seconds,tariff.per_km,fee_amount,subtotal_amount,p_demo,p_note)
 returning id into order_key;
 if p_kind='food' then
  insert into public.order_items select order_key,m.id,m.name,m.price,(e.value->>'quantity')::int,coalesce(e.value->>'note','')
  from jsonb_array_elements(lines) e join public.menu m on m.id=(e.value->>'id')::uuid;
 end if;
 insert into public.order_events(order_id,state,actor) values(order_key,initial,actor);
 return order_key;
end $$;

create function public.change_order(order_key uuid,action text) returns void
language plpgsql security definer set search_path='' as $$
declare o public.orders; actor uuid:=auth.uid(); next_state public.order_state;
begin
 if actor is null then raise exception 'Masuk kembali untuk melanjutkan.'; end if;
 select * into o from public.orders where id=order_key for update;
 if not found then raise exception 'Pesanan tidak ditemukan.'; end if;
 if action='claim' then
  perform 1 from public.drivers where user_id=actor and online for update;
  if not found then raise exception 'Aktifkan status Online terlebih dahulu.'; end if;
  if o.driver_id is not null or o.state not in ('searching','preparing','ready') then raise exception 'Order sudah diambil atau tidak tersedia.'; end if;
  if exists(select 1 from public.orders where driver_id=actor and state not in ('completed','rejected','cancelled')) then raise exception 'Selesaikan order aktif terlebih dahulu.'; end if;
  next_state:=case when o.state='searching' then 'to_pickup'::public.order_state else o.state end;
  update public.orders set driver_id=actor,state=next_state where id=o.id;
 else
  case
   when action='cancel' and o.consumer_id=actor and o.state in ('searching','pending') then next_state:='cancelled';
   when public.owns_restaurant(o.restaurant_id) and action='accept' and o.state='pending' then next_state:='preparing';
   when public.owns_restaurant(o.restaurant_id) and action='reject' and o.state='pending' then next_state:='rejected';
   when public.owns_restaurant(o.restaurant_id) and action='ready' and o.state='preparing' then next_state:='ready';
   when o.driver_id=actor and action='arrive' and o.state='to_pickup' then next_state:='arrived';
   when o.driver_id=actor and action='start' and o.state='arrived' then next_state:='riding';
   when o.driver_id=actor and action='collect' and o.state='ready' then next_state:='delivering';
   when o.driver_id=actor and action='finish' and o.state in ('riding','delivering') then next_state:='completed';
   else raise exception 'Tindakan tidak tersedia untuk status ini.';
  end case;
  update public.orders set state=next_state where id=o.id;
 end if;
 if next_state is distinct from o.state then
  insert into public.order_events(order_id,state,actor) values(o.id,next_state,actor);
 end if;
 if next_state in ('completed','rejected','cancelled') then delete from public.driver_positions where order_id=o.id; end if;
end $$;

create function public.send_position(order_key uuid,p_lng double precision,p_lat double precision,p_demo boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.orders where id=order_key and driver_id=auth.uid() and demo=p_demo and state in ('to_pickup','arrived','riding','preparing','ready','delivering') for update;
 if not found then raise exception 'Tracking tidak tersedia.'; end if;
 insert into public.driver_positions(order_id,lng,lat,demo) values(order_key,p_lng,p_lat,p_demo)
 on conflict(order_id) do update set lng=excluded.lng,lat=excluded.lat,demo=excluded.demo,updated_at=now()
 where public.driver_positions.updated_at < now()-interval '2 seconds';
end $$;

revoke execute on function public.register_profile(),public.my_role(),public.owns_restaurant(uuid),public.available_orders(),public.assigned_driver(uuid),public.change_order(uuid,text),public.send_position(uuid,double precision,double precision,boolean),public.place_order(uuid,public.order_kind,uuid,jsonb,jsonb,jsonb,numeric,int,boolean,jsonb,text,bigint) from public,anon,authenticated;
grant execute on function public.my_role(),public.owns_restaurant(uuid),public.available_orders(),public.assigned_driver(uuid),public.change_order(uuid,text),public.send_position(uuid,double precision,double precision,boolean) to authenticated;
grant execute on function public.place_order(uuid,public.order_kind,uuid,jsonb,jsonb,jsonb,numeric,int,boolean,jsonb,text,bigint) to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('catalog-photos','catalog-photos',true,5242880,array['image/jpeg','image/png','image/webp']);
create policy catalog_upload on storage.objects for insert to authenticated with check (
 bucket_id='catalog-photos' and (storage.foldername(name))[1]=auth.uid()::text and public.my_role()='owner'
);
create table public.offer_signal (
 id boolean primary key default true check(id),
 updated_at timestamptz not null default now()
);
insert into public.offer_signal default values;
alter table public.offer_signal enable row level security;
revoke all on public.offer_signal from anon,authenticated;
grant select on public.offer_signal to authenticated;
create policy online_driver_signal on public.offer_signal for select to authenticated using (
 exists(select 1 from public.drivers where user_id=auth.uid() and online)
);
create function public.notify_offers() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if (new.driver_id is null and new.state in ('searching','preparing','ready'))
    or (tg_op='UPDATE' and old.driver_id is null and old.state in ('searching','preparing','ready')) then
  update public.offer_signal set updated_at=clock_timestamp() where id;
 end if;
 return new;
end $$;
revoke execute on function public.notify_offers() from public,anon,authenticated;
create trigger published_offers after insert or update on public.orders
for each row execute function public.notify_offers();
alter publication supabase_realtime add table public.orders,public.driver_positions,public.offer_signal;

