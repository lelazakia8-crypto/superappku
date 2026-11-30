-- Jalankan migrasi ini pada proyek Superappku yang sudah disiapkan.
create or replace function public.send_position(order_key uuid,p_lng double precision,p_lat double precision,p_demo boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.orders where id=order_key and driver_id=auth.uid() and (demo or not p_demo) and state in ('to_pickup','arrived','riding','preparing','ready','delivering') for update;
 if not found then raise exception 'Tracking tidak tersedia.'; end if;
 insert into public.driver_positions(order_id,lng,lat,demo) values(order_key,p_lng,p_lat,p_demo)
 on conflict(order_id) do update set lng=excluded.lng,lat=excluded.lat,demo=excluded.demo,updated_at=now()
 where public.driver_positions.updated_at < now()-interval '2 seconds';
end $$;
