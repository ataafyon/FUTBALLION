-- Menajer ve bot ilanları aynı satış sınırını paylaşır.
create function public.create_transfer_listing(p_club uuid, p_player uuid, p_start_price bigint)
returns uuid language plpgsql set search_path = '' as $$
declare
  v_auction uuid;
  v_world uuid;
begin
  select world_id into strict v_world from public.clubs where id = p_club;
  if p_start_price is null or p_start_price not between 1 and 9007199254740991 then
    raise exception 'Başlangıç fiyatı geçersiz.' using errcode = 'P2001';
  end if;
  if exists (select 1 from public.auctions where player_id = p_player and status = 'open') then
    raise exception 'Bu oyuncunun açık ilanı var.' using errcode = 'P2001';
  end if;
  if (select count(*) from public.players p where p.club_id = p_club and not exists (
    select 1 from public.auctions a where a.player_id = p.id and a.status = 'open'
  )) <= 18 then
    raise exception 'Kadroda en az 18 oyuncu kalmalıdır.' using errcode = 'P2001';
  end if;
  insert into public.auctions(world_id, player_id, seller_club_id, start_price, ends_at)
    values (v_world, p_player, p_club, p_start_price, clock_timestamp() + interval '24 hours')
    returning id into v_auction;
  return v_auction;
end;
$$;

create function public.list_player_for_sale(p_player uuid, p_start_price bigint)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_club uuid;
begin
  if auth.uid() is null or not public.is_approved() then
    raise exception 'Bu işlem üyelik onayı gerektirir.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(140, 0);
  select c.id into v_club from public.players p join public.clubs c on c.id = p.club_id
    where p.id = p_player and c.manager_id = auth.uid() for update of c;
  if not found then
    raise exception 'Yalnızca kendi oyuncunu satışa çıkarabilirsin.' using errcode = '42501';
  end if;
  return public.create_transfer_listing(v_club, p_player, p_start_price);
end;
$$;

create function public.cancel_listing(p_auction uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_club uuid;
begin
  if auth.uid() is null or not public.is_approved() then
    raise exception 'Bu işlem üyelik onayı gerektirir.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(140, 0);
  select c.id into v_club from public.auctions a join public.clubs c on c.id = a.seller_club_id
    where a.id = p_auction and c.manager_id = auth.uid() for update of c;
  update public.auctions a set status = 'unsold' where a.id = p_auction
    and a.seller_club_id = v_club and a.status = 'open'
    and not exists (select 1 from public.bids where auction_id = a.id);
  if not found then
    raise exception 'Yalnızca kendi teklifsiz açık ilanını iptal edebilirsin.' using errcode = 'P2001';
  end if;
end;
$$;

create table public.bot_listing_runs (
  world_id uuid primary key references public.worlds(id) on delete cascade,
  listing_day date not null
);
alter table public.bot_listing_runs enable row level security;
revoke all on public.bot_listing_runs from public, anon, authenticated, service_role;

-- Adaylar yalnızca günlük turu bekleyen dünyalar için okunur.
create function public.pending_bot_listing_worlds()
returns table (world_id uuid, listing_day date)
language sql security definer set search_path = '' as $$
  select w.id, t.local_now::date from public.worlds w
  cross join (select statement_timestamp() at time zone 'Europe/Istanbul' as local_now) t
  left join public.bot_listing_runs r on r.world_id = w.id
  where t.local_now::time >= time '22:00' and
    (r.listing_day is null or r.listing_day < t.local_now::date)
  order by w.id
$$;

create function public.publish_bot_listings(p_world uuid, p_day date, p_listings jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_listing record;
  v_now timestamp;
begin
  perform pg_advisory_xact_lock(140, 0);
  v_now := clock_timestamp() at time zone 'Europe/Istanbul';
  if p_day is distinct from v_now::date then return; end if;
  insert into public.bot_listing_runs as r(world_id, listing_day) values (p_world, p_day)
    on conflict (world_id) do update set listing_day = excluded.listing_day
    where r.listing_day < excluded.listing_day;
  if not found then return; end if;

  for v_listing in
    select c.id as club_id, l.player_id, l.start_price
    from jsonb_to_recordset(p_listings) as l(player_id uuid, start_price bigint)
    join public.players p on p.id = l.player_id
    join public.clubs c on c.id = p.club_id
    where c.world_id = p_world and c.manager_id is null
    order by c.id, p.id for update of c
  loop
    begin
      perform public.create_transfer_listing(v_listing.club_id, v_listing.player_id, v_listing.start_price);
    exception when sqlstate 'P2001' then
      -- Kadro veya açık ilan durumu aday seçildikten sonra değişmiş olabilir.
      continue;
    end;
  end loop;
end;
$$;

revoke execute on function public.create_transfer_listing(uuid, uuid, bigint),
  public.list_player_for_sale(uuid, bigint), public.cancel_listing(uuid),
  public.pending_bot_listing_worlds(), public.publish_bot_listings(uuid, date, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.list_player_for_sale(uuid, bigint), public.cancel_listing(uuid) to authenticated;
grant execute on function public.pending_bot_listing_worlds(),
  public.publish_bot_listings(uuid, date, jsonb) to service_role;
