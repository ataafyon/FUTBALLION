-- Her açık lig her sezon 16 takımlı eleme kupası oynar (son 16, çeyrek final, yarı final, final).
-- Maçlar tarafsız sahada, lig arası günlerde. Berabere biterse uzatma ve penaltı atışları (maç motoru).
-- Gelir: lig maçı bilet gelirinin 2 katı, iki takıma yarı yarıya. Ödül: 150.000 / 90.000 / 50.000 + 50.000.

alter table public.fixtures drop constraint fixtures_kind_check;
alter table public.fixtures add constraint fixtures_kind_check check (kind in ('league', 'friendly', 'cup'));
alter table public.fixtures drop constraint fixtures_round_check;
alter table public.fixtures add constraint fixtures_round_check check (
  (kind = 'league' and round between 1 and 30) or (kind = 'friendly' and round = 0)
  or (kind = 'cup' and round between 1 and 4)
);
-- Kupa ağacındaki yer: 1. turda 0–7. Bir sonraki turda (slot / 2) yerinde eşleşilir.
alter table public.fixtures add column cup_slot smallint check (cup_slot between 0 and 7);
alter table public.fixtures add constraint fixtures_cup_slot_kind_check check ((kind = 'cup') = (cup_slot is not null));
create unique index fixtures_cup_slot_idx on public.fixtures (league_id, season, round, cup_slot) where kind = 'cup';

alter table public.club_ledger drop constraint club_ledger_kind_check;
alter table public.club_ledger add constraint club_ledger_kind_check check (kind in (
  'ticket', 'tv', 'shop', 'wages', 'maintenance', 'season_prize', 'friendly_ticket', 'cup_ticket', 'cup_prize'
));
create unique index club_ledger_cup_prize_idx on public.club_ledger (club_id, season, kind) where kind = 'cup_prize';

-- Kulübün kazandığı kupalar (kulüp profilinde gösterilir).
create table public.club_trophies (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  world_id uuid not null references public.worlds (id) on delete cascade,
  league_id uuid not null references public.leagues (id) on delete cascade,
  season integer not null,
  tier smallint not null,
  kind text not null check (kind in ('cup')),
  created_at timestamptz not null default now(),
  unique (league_id, season, kind)
);
create index club_trophies_club_idx on public.club_trophies (club_id, season desc);
alter table public.club_trophies enable row level security;
revoke all on public.club_trophies from public, anon, authenticated, service_role;
grant select on public.club_trophies to authenticated;
grant select on public.club_trophies to service_role;
create policy "club_trophies: dünya üyeleri okur" on public.club_trophies
  for select to authenticated using (public.is_approved() and public.is_world_member(world_id));

-- Kupa turunun saati: lig haftasından (4, 11, 19, 27) bir gün sonra, aynı saatte.
create function public.cup_kickoff(p_league uuid, p_season integer, p_round integer)
returns timestamptz language sql stable set search_path = ''
as $$
  select min(f.kickoff_at) + interval '1 day' from public.fixtures f
  where f.league_id = p_league and f.season = p_season and f.kind = 'league'
    and f.round = (array[4, 11, 19, 27])[p_round];
$$;

-- Maçı kazanan: gol, eşitlikte penaltı atışları. Sonuç yoksa veya berabereyse null.
create function public.cup_winner(p_result jsonb, p_home uuid, p_away uuid)
returns uuid language sql immutable set search_path = ''
as $$
  select case when h > a then p_home when a > h then p_away end
  from (select (p_result ->> 'homeGoals')::integer + coalesce((p_result -> 'shootout' ->> 'home')::integer, 0) as h,
               (p_result ->> 'awayGoals')::integer + coalesce((p_result -> 'shootout' ->> 'away')::integer, 0) as a) s;
$$;

-- Sezonun kupa kurası: 16 kulüplü her açık lig için son 16 eşleşmeleri rastgele çekilir.
-- İlk tur saati geçmişse (sezon ortasında) o sezon kupa yapılmaz.
create function public.ensure_season_cups(p_world uuid)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_season integer;
  v_league uuid;
  v_kickoff timestamptz;
  v_ids uuid[];
  v_created integer := 0;
  i integer;
begin
  select season_number into v_season from public.worlds where id = p_world for no key update;
  if not found then return 0; end if;
  for v_league in
    select l.id from public.leagues l where l.world_id = p_world and l.active
      and (select count(*) from public.clubs c where c.league_id = l.id) = 16
      and not exists (select 1 from public.fixtures f
        where f.league_id = l.id and f.season = v_season and f.kind = 'cup')
    order by l.tier
  loop
    v_kickoff := public.cup_kickoff(v_league, v_season, 1);
    continue when v_kickoff is null or v_kickoff <= statement_timestamp() + interval '1 hour';
    v_ids := array(select c.id from public.clubs c where c.league_id = v_league order by gen_random_uuid());
    for i in 0..7 loop
      insert into public.fixtures (league_id, season, round, kickoff_at, home_club_id, away_club_id, kind, cup_slot)
        values (v_league, v_season, 1, v_kickoff, v_ids[2 * i + 1], v_ids[2 * i + 2], 'cup', i);
    end loop;
    v_created := v_created + 1;
  end loop;
  return v_created;
end;
$$;

-- Kupa maçı bitince: bilet geliri, bir sonraki tur eşleşmesi, finalde kupa ve ödüller.
create function public.apply_cup_result()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_world uuid;
  v_tier smallint;
  v_share bigint;
  v_winner uuid := public.cup_winner(new.result, new.home_club_id, new.away_club_id);
  v_loser uuid;
  v_sibling public.fixtures%rowtype;
  v_sibling_winner uuid;
  v_kickoff timestamptz;
begin
  if v_winner is null then
    raise exception 'Kupa maçı kazanansız bitemez.' using errcode = 'P2001';
  end if;
  v_loser := case when v_winner = new.home_club_id then new.away_club_id else new.home_club_id end;
  select world_id, tier into v_world, v_tier from public.leagues where id = new.league_id;

  -- Tarafsız saha: iki kulübün lig bilet gelirlerinin toplamı (ortalamanın 2 katı), yarı yarıya.
  v_share := (coalesce(public.friendly_ticket_income(new.home_club_id), 0)
    + coalesce(public.friendly_ticket_income(new.away_club_id), 0)) / 2;
  with rows as (
    insert into public.club_ledger (club_id, world_id, fixture_id, season, kind, amount)
      values (new.home_club_id, v_world, new.id, new.season, 'cup_ticket', v_share),
             (new.away_club_id, v_world, new.id, new.season, 'cup_ticket', v_share)
      on conflict do nothing returning club_id, amount
  )
  update public.clubs c set budget = c.budget + rows.amount from rows where c.id = rows.club_id;

  if new.round < 4 then
    select * into v_sibling from public.fixtures
      where league_id = new.league_id and season = new.season and kind = 'cup'
        and round = new.round and cup_slot = (new.cup_slot # 1);
    if found and v_sibling.result is not null then
      v_sibling_winner := public.cup_winner(v_sibling.result, v_sibling.home_club_id, v_sibling.away_club_id);
      v_kickoff := greatest(public.cup_kickoff(new.league_id, new.season, new.round + 1),
        statement_timestamp() + interval '1 hour');
      insert into public.fixtures (league_id, season, round, kickoff_at, home_club_id, away_club_id, kind, cup_slot)
        values (new.league_id, new.season, new.round + 1, v_kickoff,
          case when new.cup_slot % 2 = 0 then v_winner else v_sibling_winner end,
          case when new.cup_slot % 2 = 0 then v_sibling_winner else v_winner end,
          'cup', new.cup_slot / 2)
        on conflict do nothing;
    end if;
    return new;
  end if;

  -- Final: kupa kazanana; ödüller şampiyon, finalist ve yarı finalde elenenlere.
  insert into public.club_trophies (club_id, world_id, league_id, season, tier, kind)
    values (v_winner, v_world, new.league_id, new.season, v_tier, 'cup')
    on conflict do nothing;
  with prizes as (
    select v_winner as club_id, 150000::bigint as amount
    union all select v_loser, 90000
    union all
    select case when public.cup_winner(f.result, f.home_club_id, f.away_club_id) = f.home_club_id
        then f.away_club_id else f.home_club_id end, 50000
      from public.fixtures f
      where f.league_id = new.league_id and f.season = new.season and f.kind = 'cup' and f.round = 3
  ), rows as (
    insert into public.club_ledger (club_id, world_id, season, kind, amount)
      select club_id, v_world, new.season, 'cup_prize', amount from prizes
      on conflict do nothing returning club_id, amount
  )
  update public.clubs c set budget = c.budget + rows.amount from rows where c.id = rows.club_id;
  return new;
end;
$$;

create trigger apply_cup_result after update of result on public.fixtures
  for each row when (new.kind = 'cup' and old.result is null and new.result is not null)
  execute function public.apply_cup_result();

-- Dostluk maçı teklifindeki çakışma mesajı kupa maçını da adıyla söyler.
create or replace function public.friendly_slot_problem(p_club_a uuid, p_club_b uuid, p_kickoff timestamptz)
returns text language sql stable set search_path = ''
as $$
  select coalesce(
    (select format('Bu saatte %s kulübünün %s maçı var.', c.name,
        case f.kind when 'league' then 'lig' when 'cup' then 'kupa' else 'dostluk' end)
      from public.fixtures f join public.clubs c on c.id in (f.home_club_id, f.away_club_id)
      where c.id in (p_club_a, p_club_b)
        and f.kickoff_at > p_kickoff - interval '90 minutes' and f.kickoff_at < p_kickoff + interval '90 minutes'
      order by f.kind, f.kickoff_at limit 1),
    (select format('%s bu gün zaten bir dostluk maçı oynuyor.', c.name)
      from public.fixtures f join public.clubs c on c.id in (f.home_club_id, f.away_club_id)
      where c.id in (p_club_a, p_club_b) and f.kind = 'friendly'
        and (f.kickoff_at at time zone 'Europe/Istanbul')::date = (p_kickoff at time zone 'Europe/Istanbul')::date
      limit 1)
  );
$$;

revoke execute on function public.cup_kickoff(uuid, integer, integer), public.cup_winner(jsonb, uuid, uuid),
  public.ensure_season_cups(uuid), public.apply_cup_result()
  from public, anon, authenticated, service_role;
grant execute on function public.ensure_season_cups(uuid) to service_role;
