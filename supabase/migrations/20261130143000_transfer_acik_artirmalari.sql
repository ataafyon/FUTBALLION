create table public.auctions (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references public.worlds (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  seller_club_id uuid not null references public.clubs (id) on delete cascade,
  start_price bigint not null check (start_price between 1 and 9007199254740991),
  ends_at timestamptz not null default (now() + interval '24 hours'),
  status text not null default 'open' check (status in ('open', 'sold', 'unsold'))
);

create unique index auctions_open_player_idx on public.auctions (player_id) where status = 'open';
create index auctions_open_end_idx on public.auctions (ends_at, id) where status = 'open';
create index auctions_world_idx on public.auctions (world_id);

create table public.bids (
  id uuid primary key default gen_random_uuid(),
  auction_id uuid not null references public.auctions (id) on delete cascade,
  club_id uuid not null references public.clubs (id) on delete cascade,
  amount bigint not null check (amount between 1 and 9007199254740991),
  created_at timestamptz not null default now(),
  unique (auction_id, amount)
);

alter table public.auctions enable row level security;
alter table public.bids enable row level security;

revoke all on public.auctions, public.bids from public, anon, authenticated, service_role;
grant select on public.auctions, public.bids to authenticated;
grant select, insert on public.auctions to service_role;
grant select on public.bids to service_role;

create policy "auctions: dünya üyesi okur" on public.auctions
  for select to authenticated using (public.is_world_member(world_id));

create policy "bids: dünya üyesi okur" on public.bids
  for select to authenticated using (
    exists (select 1 from public.auctions a where a.id = auction_id)
  );

create function public.validate_auction_listing()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.players p join public.clubs c on c.id = p.club_id
    where p.id = new.player_id and c.id = new.seller_club_id and c.world_id = new.world_id
  ) then
    raise exception 'Oyuncu bu dünyada satış yapan kulübe ait olmalıdır.';
  end if;
  return new;
end;
$$;

create trigger validate_auction_listing before insert on public.auctions
  for each row execute function public.validate_auction_listing();
revoke execute on function public.validate_auction_listing() from public, anon, authenticated, service_role;

create function public.place_bid(p_auction uuid, p_amount bigint)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_manager uuid := auth.uid();
  v_auction public.auctions%rowtype;
  v_bidder public.clubs%rowtype;
  v_now timestamptz;
  v_minimum bigint;
  v_blocked numeric;
  v_reserved_slots bigint;
  v_bid_id uuid;
begin
  if v_manager is null then
    raise exception 'Teklif vermek için oturum açmalısınız.';
  end if;
  if (p_amount between 1 and 9007199254740991) is not true then
    raise exception 'Teklif tutarı geçerli bir pozitif tam sayı olmalıdır.';
  end if;

  -- Teklif ve sonuçlandırma işlemleri aynı işlem kilidini paylaşır.
  perform pg_advisory_xact_lock(140, 0);

  select * into v_auction from public.auctions where id = p_auction;
  select * into v_bidder from public.clubs
    where world_id = v_auction.world_id and manager_id = v_manager;
  if not found then
    raise exception 'Bu açık artırmaya teklif veremezsiniz.';
  end if;
  if v_bidder.id = v_auction.seller_club_id then
    raise exception 'Kendi oyuncunuza teklif veremezsiniz.';
  end if;

  -- Kulüp kilitleri, bütçe güncellemeleri ve bot devralma işlemleriyle eşzamanlılığı sağlar.
  perform 1 from public.clubs where id in (v_bidder.id, v_auction.seller_club_id)
    order by id for update;
  select * into v_bidder from public.clubs
    where id = v_bidder.id and world_id = v_auction.world_id and manager_id = v_manager;
  if not found then
    raise exception 'Bu açık artırmaya teklif veremezsiniz.';
  end if;

  select a.* into v_auction from public.auctions a
    join public.players p on p.id = a.player_id and p.club_id = a.seller_club_id
    join public.clubs s on s.id = a.seller_club_id and s.world_id = a.world_id
    where a.id = p_auction and a.world_id = v_bidder.world_id and a.status = 'open'
    for update of a;
  v_now := clock_timestamp();
  if not found or v_auction.ends_at <= v_now then
    raise exception 'Açık artırma sona erdi veya geçersiz.';
  end if;

  select amount + (amount + 19) / 20 into v_minimum from public.bids
    where auction_id = p_auction order by amount desc limit 1;
  v_minimum := coalesce(v_minimum, v_auction.start_price);
  if p_amount < v_minimum then
    raise exception 'En düşük teklif tutarı %.', v_minimum;
  end if;

  -- Yalnızca sonuçlandırılmamış diğer artırmalardaki en yüksek teklifler bloke edilir.
  select coalesce(sum(leading.amount), 0), count(*) into v_blocked, v_reserved_slots
    from public.auctions a
    cross join lateral (
      select b.club_id, b.amount from public.bids b
        where b.auction_id = a.id order by b.amount desc limit 1
    ) leading
    where a.world_id = v_bidder.world_id and a.status = 'open'
      and a.id <> p_auction and leading.club_id = v_bidder.id;

  if v_bidder.budget - v_blocked < p_amount then
    raise exception 'Teklif için yeterli bütçeniz yok.';
  end if;
  if (select count(*) from public.players where club_id = v_bidder.id) + v_reserved_slots >= 30 then
    raise exception 'Kadro sınırı 30 oyuncudur.';
  end if;

  insert into public.bids (auction_id, club_id, amount, created_at)
    values (p_auction, v_bidder.id, p_amount, v_now) returning id into v_bid_id;

  if v_auction.ends_at - v_now <= interval '5 minutes' then
    update public.auctions set ends_at = ends_at + interval '5 minutes' where id = p_auction;
  end if;
  return v_bid_id;
end;
$$;

create function public.settle_auctions()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_auction public.auctions%rowtype;
  v_winner public.bids%rowtype;
  v_player public.players%rowtype;
  v_cutoff timestamptz;
  v_shirt smallint;
begin
  perform pg_advisory_xact_lock(140, 0);
  v_cutoff := clock_timestamp();

  -- Kulüpleri toplu ve sabit sırada kilitle, sonra oyuncu ve artırma satırlarını değiştir.
  perform 1 from public.clubs where id in (
    select a.seller_club_id from public.auctions a where a.status = 'open' and a.ends_at <= v_cutoff
    union
    select leading.club_id from public.auctions a
    cross join lateral (
      select b.club_id from public.bids b where b.auction_id = a.id order by b.amount desc limit 1
    ) leading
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
    update public.auctions set status = 'sold' where id = v_auction.id;
  end loop;
end;
$$;

revoke execute on function public.place_bid(uuid, bigint) from public, anon, authenticated, service_role;
grant execute on function public.place_bid(uuid, bigint) to authenticated;
revoke execute on function public.settle_auctions() from public, anon, authenticated, service_role;
grant execute on function public.settle_auctions() to service_role;
