-- #472: Lig maçları #474'ün kulüp defterini kullanır.
create function public.apply_league_matchday_finance()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  league public.leagues;
  ticket_total bigint;
begin
  select * into strict league from public.leagues where id = new.league_id;
  ticket_total := public.friendly_ticket_income(new.home_club_id);

  with sides as (
    select c.id, public.finish_due_facilities(c.facilities, statement_timestamp()) as facilities,
      case when c.id = new.home_club_id then ticket_total - ticket_total / 4
        else ticket_total / 4 end as ticket
    from public.clubs c where c.id in (new.home_club_id, new.away_club_id)
  ), amounts as (
    select s.id, s.ticket, 24000 - league.tier * 4000 as tv,
      coalesce((s.facilities -> 'fanShop' ->> 'level')::integer, 1) * 2000 as shop,
      (select sum(cost * coalesce((s.facilities -> facility ->> 'level')::integer, 1))
        from (values ('stadium', 2000), ('trainingGround', 1200), ('physioClinic', 1000),
          ('fitnessCenter', 900), ('fanShop', 750), ('youthAcademy', 800)) as rates(facility, cost)) as maintenance,
      (select coalesce(sum(case when p.salary > 0 then p.salary
        when p.age <= 21 then 400 when p.age <= 29 then 650 else 550 end), 0)
        from public.players p where p.club_id = s.id) as wages
    from sides s
  ), booked as (
    insert into public.club_ledger (club_id, world_id, fixture_id, season, kind, amount)
    select a.id, league.world_id, new.id, new.season, entry.kind, entry.amount
    from amounts a cross join lateral (values
      ('ticket', a.ticket), ('tv', a.tv), ('shop', a.shop),
      ('wages', -a.wages), ('maintenance', -a.maintenance)
    ) as entry(kind, amount)
    on conflict do nothing
    returning club_id, amount
  ), totals as (
    select club_id, sum(amount) as delta from booked group by club_id
  )
  update public.clubs c set budget = c.budget + totals.delta
    from totals where c.id = totals.club_id;
  return new;
end;
$$;

create trigger apply_league_matchday_finance after update of result on public.fixtures
  for each row when (new.kind = 'league' and old.result is null and new.result is not null)
  execute function public.apply_league_matchday_finance();

create function public.apply_season_prizes()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Sıralama biten sezonun fikstüründen çıkar; lig değiştiren kulüpler eski kademeden ödül alır.
  with matches as (
    select f.league_id, f.home_club_id, f.away_club_id,
      (f.result ->> 'homeGoals')::integer as home_goals,
      (f.result ->> 'awayGoals')::integer as away_goals
    from public.fixtures f join public.leagues l on l.id = f.league_id
    where l.world_id = old.id and f.season = old.season_number and f.kind = 'league'
  ), completed_leagues as (
    select league_id from matches group by league_id
    having count(*) = 240 and count(home_goals) = 240 and count(away_goals) = 240
  ), results as (
    select m.league_id, side.club_id, side.opponent_id, side.scored, side.conceded,
      case when side.scored > side.conceded then 3 when side.scored = side.conceded then 1 else 0 end as points
    from matches m join completed_leagues l using (league_id)
    cross join lateral (values
      (m.home_club_id, m.away_club_id, m.home_goals, m.away_goals),
      (m.away_club_id, m.home_club_id, m.away_goals, m.home_goals)
    ) as side(club_id, opponent_id, scored, conceded)
  ), standings as (
    select league_id, club_id, sum(points) as points, sum(scored - conceded) as difference,
      sum(scored) as goals
    from results group by league_id, club_id
  ), ranked as (
    select s.league_id, s.club_id, row_number() over (partition by s.league_id
      order by s.points desc, s.difference desc, s.goals desc,
        (select coalesce(sum(r.points), 0) from results r
          join standings o on o.league_id = r.league_id and o.club_id = r.opponent_id
          where r.league_id = s.league_id and r.club_id = s.club_id
            and (o.points, o.difference, o.goals) = (s.points, s.difference, s.goals)) desc,
        s.club_id) as position
    from standings s
  ), booked as (
    insert into public.club_ledger (club_id, world_id, season, kind, amount)
    select r.club_id, old.id, old.season_number, 'season_prize',
      rates.base + (16 - r.position) * rates.step
    from ranked r join public.leagues l on l.id = r.league_id
    join (values (1, 120000, 12000), (2, 90000, 8000), (3, 60000, 6000))
      as rates(tier, base, step) on rates.tier = l.tier
    order by r.club_id
    on conflict do nothing returning club_id, amount
  )
  update public.clubs c set budget = c.budget + booked.amount
    from booked where c.id = booked.club_id;
  return new;
end;
$$;

create trigger apply_season_prizes before update of season_number on public.worlds
  for each row when (new.season_number > old.season_number)
  execute function public.apply_season_prizes();

-- Yetkiyi defterin RLS kuralı ve üye fikstürü görünümü denetler.
create function public.recent_club_match_ledger(p_club uuid)
returns table (id uuid, fixture_id uuid, kind text, amount bigint, season integer, round smallint, kickoff_at timestamptz)
language sql stable set search_path = '' as $$
  with recent as (
    select f.id, f.round, f.kickoff_at
    from public.member_fixtures f
    where exists (select 1 from public.club_ledger e where e.club_id = p_club and e.fixture_id = f.id)
    order by f.kickoff_at desc, f.id
    limit 5
  )
  select e.id, e.fixture_id, e.kind, e.amount, e.season, recent.round, recent.kickoff_at
  from recent join public.club_ledger e on e.fixture_id = recent.id
  where e.club_id = p_club
  order by recent.kickoff_at desc, recent.id, e.kind;
$$;

revoke execute on function public.apply_league_matchday_finance(), public.apply_season_prizes(),
  public.recent_club_match_ledger(uuid) from public, anon, authenticated, service_role;
grant execute on function public.recent_club_match_ledger(uuid) to authenticated;

-- Transfer ve maç kapanışı, oyuncu satırlarından önce kulüp satırlarını kilitler.
create or replace function public.finish_segmented_matchday(
  target_fixture uuid, match_result jsonb, player_states jsonb
)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  fixture public.fixtures;
  checkpoint jsonb;
  updated integer;
begin
  select * into fixture from public.fixtures where id = target_fixture and result is null for update;
  if not found then return false; end if;

  select s.state into checkpoint from public.fixture_segments s
    where s.fixture_id = target_fixture and s.segment = 2
      and s.published_at + s.duration_ms * interval '1 millisecond' <= statement_timestamp()
  union all
  select s.state from public.legacy_fixture_segments s
    where s.fixture_id = target_fixture and s.segment = 6
      and s.published_at + interval '4 minutes' <= statement_timestamp();
  if not found then return false; end if;

  perform 1 from public.training_schedules where club_id in (fixture.home_club_id, fixture.away_club_id)
    order by club_id for update;
  if fixture.kind = 'league' then
    perform 1 from public.clubs where id in (fixture.home_club_id, fixture.away_club_id)
      order by id for no key update;
  end if;

  update public.players p
  set condition = case when p.condition_updated_at = s.previous_condition_updated_at then s.condition
      when s.condition_change is null then s.condition
      else greatest(0, least(100, p.condition + s.condition_change)) end,
    condition_updated_at = greatest(p.condition_updated_at, fixture.kickoff_at),
    injury = case when coalesce((s.injury->>'matchesRemaining')::integer, 0) >=
        coalesce((p.injury->>'matchesRemaining')::integer, 0) then nullif(s.injury, 'null'::jsonb)
      when coalesce(p.injury, 'null'::jsonb) is distinct from coalesce(roster->'injury', 'null'::jsonb)
        then p.injury
      else nullif(s.injury, 'null'::jsonb)
    end,
    suspension_matches = s.suspension_matches, yellow_cards = s.yellow_cards
  from jsonb_to_recordset(player_states) as s(
    id uuid, condition double precision, condition_change double precision, previous_condition_updated_at timestamptz, injury jsonb, suspension_matches smallint, yellow_cards smallint
  ), jsonb_array_elements((checkpoint #> '{home,players}') || (checkpoint #> '{away,players}')) as roster
  where p.id = s.id and roster->>'id' = p.id::text;
  get diagnostics updated = row_count;
  if updated <> jsonb_array_length(player_states) then
    raise exception 'Maçın oyuncu durumları kaydedilemedi.';
  end if;

  update public.fixtures set result = match_result where id = target_fixture;
  return true;
end;
$$;
