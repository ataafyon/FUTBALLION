-- Sezon sonu: sarı kart sayacı sıfırlanır, yaşlı oyuncuların özellikleri düşer (karar 0009),
-- 35 yaşından sonra artan ihtimalle emeklilik. Sözleşmeler bitmez (oyunun sahibi kararı, 4 Aralık 2026).

-- Oyuncu + sezon + etiketten türeyen, tekrarlanabilir 0–1 arası sayı (kimse önceden değiştiremez).
create function public.season_roll(p_player uuid, p_season integer, p_label text)
returns double precision language sql immutable set search_path = ''
as $$
  select ('x' || substr(md5(p_player::text || ':' || p_season || ':' || p_label), 1, 8))::bit(32)::bigint / 4294967296.0;
$$;

-- Emekli oyuncu silinince eski açık artırmalar (transfer geçmişi, fair play kayıtları) silinmesin.
alter table public.auctions alter column player_id drop not null;
alter table public.auctions drop constraint auctions_player_id_fkey;
alter table public.auctions add constraint auctions_player_id_fkey
  foreign key (player_id) references public.players (id) on delete set null;

-- Emekli oyuncuların kaydı (haberler ve kulüp geçmişi için).
create table public.retired_players (
  player_id uuid primary key,
  club_id uuid references public.clubs (id) on delete set null,
  world_id uuid not null references public.worlds (id) on delete cascade,
  season integer not null,
  first_name text not null,
  last_name text not null,
  position text not null,
  role text,
  age smallint not null,
  retired_at timestamptz not null default now()
);
create index retired_players_world_idx on public.retired_players (world_id, season);
alter table public.retired_players enable row level security;
revoke all on public.retired_players from public, anon, authenticated, service_role;
grant select on public.retired_players to authenticated, service_role;
create policy "retired_players: dünya üyeleri okur" on public.retired_players
  for select to authenticated using (public.is_approved() and public.is_world_member(world_id));

create or replace function public.start_next_season(p_world uuid, p_season integer, p_fixtures jsonb)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_next constant integer := p_season + 1;
  v_count integer;
begin
  perform 1 from public.worlds where id = p_world and season_number = p_season for update;
  if not found then
    raise exception 'Sezon zaten ilerlemiş.' using errcode = 'P2001';
  end if;
  if not exists (select 1 from public.leagues where world_id = p_world and active) or exists (
    select 1 from public.leagues l where l.world_id = p_world and l.active and (
      select count(*) filter (where f.result is not null) <> 240 or count(*) <> 240
      from public.fixtures f where f.league_id = l.id and f.season = p_season and f.kind = 'league')
  ) then
    raise exception 'Sezon henüz bitmedi.' using errcode = 'P2001';
  end if;

  update public.clubs c set league_id = n.league_id
    from public.next_season_leagues(p_world, p_season) n
    where c.id = n.club_id and c.league_id <> n.league_id;
  update public.leagues set active = true where world_id = p_world and not active;

  insert into public.fixtures (league_id, season, round, kickoff_at, home_club_id, away_club_id, kind)
    select l.id, v_next, (f->>'round')::smallint, (f->>'kickoff_at')::timestamptz,
      (f->>'home_club_id')::uuid, (f->>'away_club_id')::uuid, 'league'
    from jsonb_array_elements(p_fixtures) as fixtures(f)
    join public.leagues l on l.id = (f->>'league_id')::uuid and l.world_id = p_world;
  get diagnostics v_count = row_count;

  if v_count <> jsonb_array_length(p_fixtures) or exists (
    select 1 from public.leagues l where l.world_id = p_world and (
      (select count(*) from public.clubs c where c.league_id = l.id) <> 16
      or (select count(*) from public.fixtures f
        where f.league_id = l.id and f.season = v_next and f.kind = 'league') <> 240)
  ) or exists (
    select 1 from public.fixtures f
      join public.leagues l on l.id = f.league_id and l.world_id = p_world
      join public.clubs h on h.id = f.home_club_id
      join public.clubs a on a.id = f.away_club_id
    where f.season = v_next and f.kind = 'league'
      and (h.league_id <> f.league_id or a.league_id <> f.league_id or f.kickoff_at <= clock_timestamp())
  ) or exists (
    select 1 from public.clubs c
    where c.world_id = p_world and (select count(*) from public.fixtures f
      where f.season = v_next and f.kind = 'league' and c.id in (f.home_club_id, f.away_club_id)) <> 30
  ) then
    raise exception 'Yeni sezon fikstürü geçersiz.' using errcode = 'P2001';
  end if;

  update public.players p set age = least(p.age + 1, 45), yellow_cards = 0
    from public.clubs c where c.id = p.club_id and c.world_id = p_world;

  -- Yaşlanma (karar 0009): 31+ fiziksel özellikler 1–3, 33+ diğer özellikler 1–2 puan düşer.
  -- Miktar oyuncu, sezon ve özellikten türeyen tohumla belirlenir; en az 1.
  update public.players p set attributes = coalesce((
    select jsonb_object_agg(a.key, greatest(1, (a.value)::integer - case
      when a.key in ('pace', 'strength', 'stamina') then 1 + floor(public.season_roll(p.id, v_next, a.key) * 3)::integer
      when p.age >= 33 then 1 + floor(public.season_roll(p.id, v_next, a.key) * 2)::integer
      else 0 end))
    from jsonb_each_text(p.attributes) as a(key, value)), '{}')
  from public.clubs c
  where c.id = p.club_id and c.world_id = p_world and p.age >= 31;

  -- Emeklilik: 35 yaşında %25, 36'da %50, 37'de %75, 38 ve üzeri kesin.
  -- Açık artırmadaki oyuncu (teklif parası askıda) bu sezon emekli olmaz.
  with retiring as (
    select p.* from public.players p join public.clubs c on c.id = p.club_id
    where c.world_id = p_world and p.age >= 35
      and public.season_roll(p.id, v_next, 'emeklilik') < least(1, (p.age - 34) * 0.25)
      and not exists (select 1 from public.auctions a where a.player_id = p.id and a.status = 'open')
  ), recorded as (
    insert into public.retired_players (player_id, club_id, world_id, season, first_name, last_name, position, role, age)
      select id, club_id, p_world, p_season, first_name, last_name, position, role, age from retiring
      returning player_id
  )
  delete from public.players where id in (select player_id from recorded);
  update public.worlds set season_number = v_next where id = p_world;
  return v_count;
end;
$$;

revoke execute on function public.season_roll(uuid, integer, text) from public, anon, authenticated, service_role;
