-- #307: özetler, katılım ve açık artırma denetimi.
create extension if not exists pg_cron;

create table public.fairplay_sessions (
  manager_id uuid not null references public.profiles(id) on delete cascade,
  device_hash text not null check (device_hash ~ '^[0-9a-f]{64}$'),
  network_hash text check (network_hash ~ '^[0-9a-f]{64}$'),
  seen_at timestamptz not null default clock_timestamp(),
  unique nulls not distinct (manager_id, device_hash, network_hash)
);
create index fairplay_sessions_expiry_idx on public.fairplay_sessions(seen_at);
alter table public.fairplay_sessions enable row level security;
revoke all on public.fairplay_sessions from public, anon, authenticated, service_role;

create function public.purge_fairplay_sessions()
returns void language sql security definer set search_path = '' as $$
  delete from public.fairplay_sessions where seen_at <= now() - interval '90 days';
$$;
revoke all on function public.purge_fairplay_sessions() from public, anon, authenticated, service_role;
select cron.schedule('fairplay-ozet-temizligi', '0 * * * *', 'select public.purge_fairplay_sessions()');

create function public.record_fairplay_session(p_manager uuid, p_device text, p_network text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(140, 0);
  insert into public.fairplay_sessions(manager_id, device_hash, network_hash)
    values (p_manager, p_device, p_network)
    on conflict (manager_id, device_hash, network_hash) do update set seen_at = excluded.seen_at;
end;
$$;
revoke all on function public.record_fairplay_session(uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.record_fairplay_session(uuid, text, text) to service_role;

create view public.fairplay_recent_sessions as
  select manager_id, device_hash, network_hash from public.fairplay_sessions
  where seen_at > now() - interval '90 days';
revoke all on public.fairplay_recent_sessions from public, anon, authenticated, service_role;

create function public.check_fairplay_device(p_world uuid, p_manager uuid)
returns void language plpgsql set search_path = '' as $$
begin
  if exists (
    select 1 from public.fairplay_recent_sessions own
    join public.fairplay_recent_sessions other on other.device_hash = own.device_hash
    join public.clubs c on c.manager_id = other.manager_id
    where own.manager_id = p_manager and other.manager_id <> p_manager and c.world_id = p_world
  ) then
    raise exception 'Bu cihazdan bu dünyada zaten bir kulüp kurulmuş.' using errcode = 'P2307';
  end if;
end;
$$;

create function public.guard_fairplay_club()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.manager_id is not null then
    if tg_op = 'UPDATE' then
      if new.manager_id is not distinct from old.manager_id and new.world_id = old.world_id then return new; end if;
    end if;
    perform 1 from public.worlds where id = new.world_id for no key update;
    perform public.check_fairplay_device(new.world_id, new.manager_id);
  end if;
  return new;
end;
$$;
create trigger guard_fairplay_club before insert or update of manager_id, world_id on public.clubs
  for each row execute function public.guard_fairplay_club();

alter function public.join_world(text, jsonb, jsonb) rename to join_world_validated_draft;
revoke all on function public.join_world_validated_draft(text, jsonb, jsonb) from public, anon, authenticated, service_role;

create function public.join_world(p_invite_code text, p_club jsonb, p_players jsonb, p_manager uuid, p_device text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_world uuid;
begin
  if not exists (
    select 1 from public.fairplay_recent_sessions where manager_id = p_manager and device_hash = p_device
  ) then
    raise exception 'Cihaz doğrulanamadı. Tekrar giriş yap.' using errcode = 'P2001';
  end if;
  select id into v_world from public.worlds
    where invite_code = translate(btrim(p_invite_code), 'abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')
    for no key update;
  perform public.check_fairplay_device(v_world, p_manager);
  -- Mevcut katılım doğrulayıcısı menajeri auth.uid() üzerinden alır.
  perform set_config('request.jwt.claim.sub', p_manager::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_manager)::text, true);
  return public.join_world_validated_draft(p_invite_code, p_club, p_players);
exception when sqlstate 'P2307' then
  raise exception '%', sqlerrm using errcode = 'P2001';
end;
$$;
revoke all on function public.join_world(text, jsonb, jsonb, uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.join_world(text, jsonb, jsonb, uuid, text) to service_role;

create view public.fairplay_account_links as
  select a.world_id, a.id as first_club, b.id as second_club,
    case when bool_or(sa.device_hash = sb.device_hash) then 'shared-device' else 'shared-network' end as kind
  from public.clubs a join public.clubs b on a.world_id = b.world_id and a.id < b.id
  join public.fairplay_recent_sessions sa on sa.manager_id = a.manager_id
  join public.fairplay_recent_sessions sb on sb.manager_id = b.manager_id
  where sa.device_hash = sb.device_hash or sa.network_hash = sb.network_hash
  group by a.world_id, a.id, b.id;
revoke all on public.fairplay_account_links from public, anon, authenticated, service_role;

create function public.fairplay_linked(p_seller uuid, p_buyer uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.fairplay_account_links
    where first_club = least(p_seller, p_buyer) and second_club = greatest(p_seller, p_buyer)
  );
$$;

-- FAIRPLAY_RULES'un SQL karşılığı. Değerler paketle birlikte güncellenir.
create function public.fairplay_rules()
returns jsonb language sql immutable set search_path = '' as $$
  select '{"overpricedRatio":2.5,"underpricedRatio":0.4,"repeatedPairDays":30,"repeatedPairCount":3,"buybackDays":14,"inflatedBidRatio":2.5,"bidPartnerTransfers":2}'::jsonb;
$$;

-- @futballion/valuation ve @futballion/engine puan hesabı; satış değeri sunucuda okunur.
create function public.fairplay_player_value(p public.players)
returns bigint language sql immutable set search_path = '' as $$
  select round(100000 * power(1.045, least(100, greatest(1, round((
    select sum(coalesce((p.attributes->>key)::numeric, 50) * weight)
    from (values
      ('GK','reflexes',.30),('GK','handling',.25),('GK','goalkeeperPositioning',.25),('GK','positioning',.10),('GK','decisions',.10),
      ('DF','tackling',.25),('DF','marking',.20),('DF','heading',.15),('DF','positioning',.20),('DF','strength',.10),('DF','pace',.10),
      ('MF','passing',.25),('MF','decisions',.20),('MF','dribbling',.15),('MF','stamina',.15),('MF','positioning',.15),('MF','tackling',.10),
      ('FW','finishing',.30),('FW','shotPower',.20),('FW','dribbling',.15),('FW','pace',.15),('FW','positioning',.10),('FW','heading',.10)
    ) as weights(position,key,weight) where position = p.position
  )))) - 50)
    * case when p.age >= 35 then .50 when p.age >= 33 then .60 when p.age >= 31 then .75
        when p.age >= 28 then .92 when p.age >= 21 then 1 else .90 end
    * case p.position when 'GK' then .90 when 'DF' then .95 when 'FW' then 1.10 else 1 end
    * case when p.contract_years > 0 then 1 else .50 end)::bigint;
$$;

create table public.fairplay_sales (
  auction_id uuid primary key references public.auctions(id) on delete cascade,
  buyer_id uuid not null references public.clubs(id) on delete cascade,
  seller_id uuid not null references public.clubs(id) on delete cascade,
  player_id uuid not null,
  sold_at timestamptz not null default clock_timestamp()
);
create index fairplay_sales_pair_idx on public.fairplay_sales(least(buyer_id,seller_id), greatest(buyer_id,seller_id), sold_at);
create table public.fairplay_transfer_flags (
  auction_id uuid not null references public.auctions(id) on delete cascade,
  kind text not null,
  buyer_id uuid not null,
  price bigint not null,
  market_value bigint not null,
  primary key (auction_id, kind)
);
create table public.fairplay_reviews (
  flag_id text primary key,
  approved boolean not null,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz not null default now()
);
alter table public.fairplay_sales enable row level security;
alter table public.fairplay_transfer_flags enable row level security;
alter table public.fairplay_reviews enable row level security;
revoke all on public.fairplay_sales, public.fairplay_transfer_flags, public.fairplay_reviews
  from public, anon, authenticated, service_role;

create function public.fairplay_price_flag(p_price bigint, p_value bigint)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_price <= p_value * (public.fairplay_rules()->>'underpricedRatio')::numeric then 'underpriced-sale'
    when p_price >= p_value * (public.fairplay_rules()->>'overpricedRatio')::numeric then 'overpriced-sale'
  end;
$$;

create function public.fairplay_pair_sales(p_buyer uuid, p_seller uuid)
returns setof public.fairplay_sales language sql stable set search_path = '' as $$
  select * from public.fairplay_sales
  where least(buyer_id,seller_id) = least(p_buyer,p_seller)
    and greatest(buyer_id,seller_id) = greatest(p_buyer,p_seller);
$$;

create function public.guard_fairplay_bid()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_seller uuid;
  v_value bigint;
  v_top uuid;
  v_rules jsonb := public.fairplay_rules();
begin
  select a.seller_club_id, public.fairplay_player_value(p) into strict v_seller, v_value
    from public.auctions a join public.players p on p.id = a.player_id where a.id = new.auction_id;
  if public.fairplay_linked(v_seller, new.club_id) then
    raise exception 'Bağlantılı bir kulübün oyuncusuna teklif veremezsin.' using errcode = 'P2001';
  end if;
  select club_id into v_top from public.bids where auction_id = new.auction_id order by amount desc limit 1;
  insert into public.fairplay_transfer_flags(auction_id, kind, buyer_id, price, market_value)
    select new.auction_id, kind, new.club_id, new.amount, v_value
    from (values
      ('self-raise', v_top = new.club_id),
      ('partner-bidder', (select count(*) from public.fairplay_pair_sales(new.club_id, v_seller)) >= (v_rules->>'bidPartnerTransfers')::integer),
      ('inflated-bid', new.amount >= v_value * (v_rules->>'inflatedBidRatio')::numeric)
    ) as flags(kind, flagged) where flagged
    on conflict do nothing;
  return new;
end;
$$;
create trigger guard_fairplay_bid before insert on public.bids
  for each row execute function public.guard_fairplay_bid();

create or replace function public.admit_waitlist(p_world_id uuid)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_season integer;
  v_league uuid;
  v_first_kickoff timestamptz;
  v_entry public.world_waitlist%rowtype;
  v_admitted integer := 0;
begin
  select season_number into v_season from public.worlds where id = p_world_id for no key update;
  if not found then return 0; end if;

  select id into v_league from public.leagues where world_id = p_world_id and tier = 3;
  if not found then return 0; end if;

  v_first_kickoff := public.world_first_kickoff(p_world_id, v_season);
  if v_first_kickoff is null or v_first_kickoff <= clock_timestamp() then return 0; end if;

  for v_entry in
    select * from public.world_waitlist where world_id = p_world_id and queued_season < v_season
      order by created_at, manager_id for update
  loop
    exit when v_first_kickoff <= clock_timestamp();
    begin
      exit when public.assign_world_club(p_world_id, v_league, v_entry.manager_id, v_entry.draft, true) is null;
    exception when sqlstate 'P2307' then
      delete from public.world_waitlist where world_id = p_world_id and manager_id = v_entry.manager_id;
      continue;
    end;
    delete from public.world_waitlist where world_id = p_world_id and manager_id = v_entry.manager_id;
    v_admitted := v_admitted + 1;
  end loop;
  return v_admitted;
end;
$$;

create function public.fairplay_settlement(p_auction public.auctions, p_bid public.bids, p_value bigint)
returns text language plpgsql set search_path = '' as $$
declare
  v_kind text;
  v_rules jsonb := public.fairplay_rules();
  v_approved boolean;
begin
  if public.fairplay_linked(p_auction.seller_club_id, p_bid.club_id) then
    insert into public.fairplay_transfer_flags values (p_auction.id, 'linked-bidder', p_bid.club_id, p_bid.amount, p_value)
      on conflict do nothing;
    return 'cancel';
  end if;

  -- İnceleme açıldığında teklif ve değer sabitlenir; bekleme süresindeki değer değişiklikleri kararı değiştirmez.
  select kind into v_kind from public.fairplay_transfer_flags
    where auction_id = p_auction.id and kind in ('underpriced-sale', 'overpriced-sale');
  if not found then v_kind := public.fairplay_price_flag(p_bid.amount, p_value); end if;
  if v_kind is not null then
    insert into public.fairplay_transfer_flags values (p_auction.id, v_kind, p_bid.club_id, p_bid.amount, p_value)
      on conflict do nothing;
    select approved into v_approved from public.fairplay_reviews where flag_id = p_auction.id::text || ':' || v_kind;
    if v_approved is null then return 'wait'; end if;
    if not v_approved then return 'cancel'; end if;
  end if;

  insert into public.fairplay_transfer_flags
    select p_auction.id, kind, p_bid.club_id, p_bid.amount, p_value
    from (values
      ('repeated-pair', (select count(*) from public.fairplay_pair_sales(p_bid.club_id, p_auction.seller_club_id)
        where sold_at >= now() - make_interval(days => (v_rules->>'repeatedPairDays')::integer)) + 1 >= (v_rules->>'repeatedPairCount')::integer),
      ('quick-buyback', exists (select 1 from public.fairplay_pair_sales(p_bid.club_id, p_auction.seller_club_id)
        where buyer_id = p_auction.seller_club_id and player_id = p_auction.player_id
        and sold_at >= now() - make_interval(days => (v_rules->>'buybackDays')::integer)))
    ) as flags(kind, flagged) where flagged
    on conflict do nothing;
  return 'sell';
end;
$$;

create or replace function public.settle_auctions()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_auction public.auctions%rowtype;
  v_winner public.bids%rowtype;
  v_player public.players%rowtype;
  v_cutoff timestamptz;
  v_shirt smallint;
  v_fairplay text;
begin
  perform pg_advisory_xact_lock(140, 0);
  v_cutoff := clock_timestamp();

  -- Kulüpleri toplu ve sabit sırada kilitle, sonra oyuncu ve artırma satırlarını değiştir.
  perform 1 from public.clubs where id in (
    select a.seller_club_id from public.auctions a where a.status = 'open' and a.ends_at <= v_cutoff
    union
    select top_bid.club_id from public.auctions a
    cross join lateral (
      select b.club_id from public.bids b where b.auction_id = a.id order by b.amount desc limit 1
    ) top_bid
    where a.status = 'open' and a.ends_at <= v_cutoff
  ) order by id for update;

  for v_auction in
    select * from public.auctions where status = 'open' and ends_at <= v_cutoff
    order by ends_at, id
  loop
    select * into v_winner from public.bids
      where auction_id = v_auction.id order by amount desc limit 1;
    if not found then
      update public.auctions set status = 'unsold' where id = v_auction.id;
      continue;
    end if;

    select * into v_player from public.players
      where id = v_auction.player_id and club_id = v_auction.seller_club_id for update;

    if not found or v_winner.club_id = v_auction.seller_club_id or not exists (
      select 1 from public.clubs buyer join public.clubs seller on seller.world_id = buyer.world_id
      where buyer.id = v_winner.club_id and seller.id = v_auction.seller_club_id
        and buyer.world_id = v_auction.world_id and buyer.budget >= v_winner.amount
    ) or (select count(*) from public.players where club_id = v_winner.club_id) >= 30 then
      update public.auctions set status = 'unsold' where id = v_auction.id;
      continue;
    end if;

    v_fairplay := public.fairplay_settlement(v_auction, v_winner, public.fairplay_player_value(v_player));
    if v_fairplay = 'wait' then continue; end if;
    if v_fairplay = 'cancel' then
      update public.auctions set status = 'unsold' where id = v_auction.id;
      continue;
    end if;

    -- Forma numarası boşsa korunur, doluysa ilk boş numara kullanılır.
    select n into v_shirt from generate_series(1, 99) as numbers(n)
      where not exists (
        select 1 from public.players p where p.club_id = v_winner.club_id and p.shirt_number = n
      )
      order by (n = v_player.shirt_number) desc, n limit 1;

    update public.players set club_id = v_winner.club_id, shirt_number = v_shirt
      where id = v_player.id;
    update public.clubs set budget = budget - v_winner.amount where id = v_winner.club_id;
    update public.clubs set budget = budget + v_winner.amount where id = v_auction.seller_club_id;
    insert into public.fairplay_sales(auction_id, buyer_id, seller_id, player_id)
      values (v_auction.id, v_winner.club_id, v_auction.seller_club_id, v_auction.player_id);
    update public.auctions set status = 'sold' where id = v_auction.id;
  end loop;
end;
$$;

create view public.fairplay_flags as
  select 'account:' || world_id || ':' || first_club || ':' || second_club || ':' || kind as id,
    kind, first_club, second_club, null::bigint as price, null::bigint as market_value
  from public.fairplay_account_links
  union all
  select f.auction_id::text || ':' || f.kind, f.kind, a.seller_club_id, f.buyer_id, f.price, f.market_value
  from public.fairplay_transfer_flags f join public.auctions a on a.id = f.auction_id;
revoke all on public.fairplay_flags from public, anon, authenticated, service_role;

create function public.require_fairplay_admin()
returns void language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null or not exists (
    select 1 from auth.users where id = auth.uid() and raw_app_meta_data->>'role' = 'admin'
  ) then
    raise exception 'Bu işlem yalnızca yöneticilere açık.' using errcode = '42501';
  end if;
end;
$$;

create function public.list_fairplay_flags()
returns table (id text, kind text, first_club uuid, second_club uuid, price bigint, market_value bigint, approved boolean, first_label text, second_label text)
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_fairplay_admin();
  return query select f.id, f.kind, f.first_club, f.second_club, f.price, f.market_value, r.approved,
    concat_ws(' · ', a.name, pa.display_name), concat_ws(' · ', b.name, pb.display_name)
    from public.fairplay_flags f left join public.fairplay_reviews r on r.flag_id = f.id
    join public.clubs a on a.id = f.first_club
    join public.clubs b on b.id = f.second_club
    left join public.profiles pa on pa.id = a.manager_id
    left join public.profiles pb on pb.id = b.manager_id
    order by (r.approved is not null), f.kind, f.id;
end;
$$;

create function public.review_fairplay_flag(p_flag text, p_approved boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_fairplay_admin();
  perform pg_advisory_xact_lock(140, 0);
  if not exists (select 1 from public.fairplay_flags where id = p_flag) then
    raise exception 'İşaret bulunamadı.';
  end if;
  insert into public.fairplay_reviews(flag_id, approved, reviewed_by)
    values (p_flag, p_approved, auth.uid());
end;
$$;

revoke all on function public.check_fairplay_device(uuid, uuid), public.guard_fairplay_club(),
  public.fairplay_linked(uuid, uuid), public.fairplay_rules(), public.fairplay_player_value(public.players),
  public.fairplay_price_flag(bigint, bigint), public.fairplay_pair_sales(uuid, uuid), public.guard_fairplay_bid(),
  public.fairplay_settlement(public.auctions, public.bids, bigint), public.require_fairplay_admin(),
  public.list_fairplay_flags(), public.review_fairplay_flag(text, boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.list_fairplay_flags(), public.review_fairplay_flag(text, boolean) to authenticated;
