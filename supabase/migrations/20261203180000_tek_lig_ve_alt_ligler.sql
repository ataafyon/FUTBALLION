-- Dünya tek ligle başlar. Yönetici alt lig ekler; eklenen lig sezon arasında açılır.
-- Birden fazla lig açıkken ilk 3 yükselir, son 3 düşer. Tek ligde düşme yoktur.

alter table public.leagues drop constraint leagues_tier_check;
alter table public.leagues add constraint leagues_tier_check check (tier >= 1);
-- false: lig eklendi ama sezon arası gelmedi; fikstürü yok, kimse katılamaz.
alter table public.leagues add column active boolean not null default true;

create or replace function public.create_world(p_name text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_manager uuid := auth.uid();
  v_world uuid;
  v_code text;
  v_bytes bytea;
  v_alphabet constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
begin
  if not public.is_approved() then
    raise exception 'Üyelik onayı gerekli.' using errcode = '42501';
  end if;
  if not public.is_membership_admin() then
    raise exception 'Dünya kurma yalnızca yöneticilere açık.' using errcode = '42501';
  end if;
  if (char_length(btrim(p_name)) between 3 and 40) is not true then
    raise exception 'Dünya adı 3–40 karakter olmalı.' using errcode = 'P2001';
  end if;

  loop
    v_bytes := uuid_send(gen_random_uuid());
    select string_agg(substr(v_alphabet, 1 + get_byte(v_bytes, i) % 36, 1), '' order by i)
      into v_code from generate_series(0, 5) as bytes(i);
    insert into public.worlds (name, invite_code, created_by)
      values (btrim(p_name), v_code, v_manager)
      on conflict (invite_code) do nothing returning id into v_world;
    exit when found;
  end loop;

  insert into public.leagues (world_id, tier, name) values (v_world, 1, '1. Lig');
  return v_world;
end;
$$;

-- Yönetici bir alt lig ekler. Lig sezon arasında açılır; kulüpleri sunucu bot olarak doldurur.
create function public.add_world_league(p_world uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_tier smallint;
  v_league uuid;
begin
  if not public.is_approved() or not public.is_membership_admin() then
    raise exception 'Lig ekleme yalnızca yöneticilere açık.' using errcode = '42501';
  end if;
  perform 1 from public.worlds where id = p_world for no key update;
  if not found then
    raise exception 'Dünya bulunamadı.' using errcode = 'P2001';
  end if;
  select coalesce(max(tier), 0) + 1 into v_tier from public.leagues where world_id = p_world;
  insert into public.leagues (world_id, tier, name, active)
    values (p_world, v_tier, v_tier || '. Lig', false) returning id into v_league;
  return v_league;
end;
$$;

-- Yeni menajerin gireceği lig: boş bot kulübü olan en alt açık lig.
create function public.world_open_league(p_world uuid)
returns uuid language sql stable set search_path = ''
as $$
  select l.id from public.leagues l
  where l.world_id = p_world and l.active
    and exists (select 1 from public.clubs c where c.league_id = l.id and c.manager_id is null)
  order by l.tier desc limit 1;
$$;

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

  v_first_kickoff := public.world_first_kickoff(p_world_id, v_season);
  if v_first_kickoff is null or v_first_kickoff <= clock_timestamp() then return 0; end if;

  for v_entry in
    select * from public.world_waitlist where world_id = p_world_id and queued_season < v_season
      order by created_at, manager_id for update
  loop
    exit when v_first_kickoff <= clock_timestamp();
    v_league := public.world_open_league(p_world_id);
    exit when v_league is null;
    exit when public.assign_world_club(p_world_id, v_league, v_entry.manager_id, v_entry.draft, true) is null;
    delete from public.world_waitlist where world_id = p_world_id and manager_id = v_entry.manager_id;
    v_admitted := v_admitted + 1;
  end loop;
  return v_admitted;
end;
$$;

-- Biten sezonun lig sıralaması. apply_season_prizes ile aynı sıralama kuralı.
create function public.world_final_standings(p_world uuid, p_season integer)
returns table (league_id uuid, tier smallint, club_id uuid, "position" integer)
language sql stable set search_path = ''
as $$
  with matches as (
    select f.league_id, f.home_club_id, f.away_club_id,
      (f.result ->> 'homeGoals')::integer as home_goals,
      (f.result ->> 'awayGoals')::integer as away_goals
    from public.fixtures f join public.leagues l on l.id = f.league_id
    where l.world_id = p_world and f.season = p_season and f.kind = 'league'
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
  )
  select s.league_id, l.tier, s.club_id, (row_number() over (partition by s.league_id
      order by s.points desc, s.difference desc, s.goals desc,
        (select coalesce(sum(r.points), 0) from results r
          join standings o on o.league_id = r.league_id and o.club_id = r.opponent_id
          where r.league_id = s.league_id and r.club_id = s.club_id
            and (o.points, o.difference, o.goals) = (s.points, s.difference, s.goals)) desc,
        s.club_id))::integer
  from standings s join public.leagues l on l.id = s.league_id;
$$;

-- Yeni sezonda her kulübün ligi. Açık ligler arasında ilk 3 yükselir, son 3 düşer;
-- tek ligde düşme yoktur. Sezon arasında açılan ligin kulüpleri yerinde kalır.
create function public.next_season_leagues(p_world uuid, p_season integer)
returns table (club_id uuid, league_id uuid)
language sql stable set search_path = ''
as $$
  with bottom as (
    select max(tier) as tier from public.leagues where world_id = p_world and active
  ), moved as (
    select s.club_id, s.tier + case
      when s.tier > 1 and s."position" <= 3 then -1
      when s.tier < (select tier from bottom) and s."position" > 13 then 1
      else 0 end as tier
    from public.world_final_standings(p_world, p_season) s
  )
  select m.club_id, l.id from moved m
    join public.leagues l on l.world_id = p_world and l.tier = m.tier
  union all
  select c.id, c.league_id from public.clubs c
    join public.leagues l on l.id = c.league_id
    where l.world_id = p_world and not l.active;
$$;

-- Sezon geçişi: düşme/çıkma, bekleyen ligleri açma, yeni fikstür, yaş ve sezon numarası tek işlemde.
-- Fikstürü sunucu üretir; burada her açık ligin tam ve kendi kulüplerinden oluştuğu doğrulanır.
create function public.start_next_season(p_world uuid, p_season integer, p_fixtures jsonb)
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

  update public.players p set age = least(p.age + 1, 45)
    from public.clubs c where c.id = p.club_id and c.world_id = p_world;
  update public.worlds set season_number = v_next where id = p_world;
  return v_count;
end;
$$;

create or replace function public.join_world(p_invite_code text, p_club jsonb, p_players jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_manager uuid := auth.uid();
  v_world uuid;
  v_league uuid;
  v_club uuid;
  v_player jsonb;
  v_role text;
  v_numbers integer[] := '{}';
  v_number integer;
  v_goalkeepers integer := 0;
  v_name text := btrim(p_club->>'name');
  v_short_name text := p_club->>'short_name';
  v_code text := translate(btrim(p_invite_code), 'abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  v_crest jsonb := p_club->'crest';
  v_home jsonb := p_club->'kits'->'home';
  v_kits jsonb;
  v_draft jsonb;
  v_season integer;
  v_first_kickoff timestamptz;
  v_attributes constant jsonb := '{
    "finishing":50,"shotPower":50,"passing":50,"dribbling":50,"crossing":50,
    "tackling":50,"marking":50,"heading":50,"pace":50,"strength":50,"stamina":50,
    "positioning":50,"decisions":50,"leadership":50,"reflexes":50,"handling":50,
    "goalkeeperPositioning":50
  }';
begin
  if v_manager is null then
    raise exception 'Oturum açmalısın.' using errcode = 'P2001';
  end if;
  if (v_code collate pg_catalog."C" ~ '^[A-Z0-9]{6}$') is not true then
    raise exception 'Davet kodu 6 harf veya rakamdan oluşmalı.' using errcode = 'P2001';
  end if;
  if (jsonb_typeof(p_club->'name') = 'string' and char_length(v_name) between 3 and 24
      and v_name ~ '^[[:alnum:] .''-]+$'
      and v_short_name ~ '^[A-ZÇĞİÖŞÜ]{3}$'
      and v_home->>'primary' ~ '^#[0-9A-Fa-f]{6}$'
      and v_home->>'secondary' ~ '^#[0-9A-Fa-f]{6}$') is not true then
    raise exception 'Kulüp adı, kısaltması veya forma renkleri geçersiz.' using errcode = 'P2001';
  end if;
  if ((v_crest->>'type' = 'uploaded'
       and v_crest->>'url' ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$'
       and char_length(v_crest->>'url') <= 400000)
      or (v_crest->>'type' = 'designed'
       and v_crest->>'shape' in ('shield','round','diamond','hexagon','classic')
       and v_crest->>'pattern' in ('solid','stripes','hoops','diagonal','halves','chevron')
       and v_crest->>'symbol' in ('none','lion','eagle','wolf','bull','star','crown','ball','anchor','lightning')
       and v_crest->>'primaryColor' ~ '^#[0-9A-Fa-f]{6}$'
       and v_crest->>'secondaryColor' ~ '^#[0-9A-Fa-f]{6}$'
       and v_crest->>'accentColor' ~ '^#[0-9A-Fa-f]{6}$')) is not true then
    raise exception 'Kulüp arması geçersiz.' using errcode = 'P2001';
  end if;
  if v_crest->>'type' = 'designed' then
    v_crest := jsonb_set(v_crest, '{text}', to_jsonb(v_short_name));
  end if;
  v_kits := jsonb_build_object('home', v_home, 'away',
    jsonb_build_object('primary', v_home->'secondary', 'secondary', v_home->'primary'));

  if jsonb_typeof(p_players) is distinct from 'array' then
    raise exception 'Kadroda tam 25 oyuncu olmalı.' using errcode = 'P2001';
  end if;
  if jsonb_array_length(p_players) <> 25 then
    raise exception 'Kadroda tam 25 oyuncu olmalı.' using errcode = 'P2001';
  end if;
  for v_player in select value from jsonb_array_elements(p_players) loop
    v_role := public.draft_player_role(v_player);
    if public.player_role_line(v_role) is null then
      raise exception 'Kadroda geçersiz oyuncu rolü var.' using errcode = 'P2001';
    end if;
    if (jsonb_typeof(v_player->'first_name') = 'string'
        and char_length(btrim(v_player->>'first_name')) between 2 and 20
        and btrim(v_player->>'first_name') ~ '^[[:alpha:] .''-]+$'
        and jsonb_typeof(v_player->'last_name') = 'string'
        and char_length(btrim(v_player->>'last_name')) between 2 and 20
        and btrim(v_player->>'last_name') ~ '^[[:alpha:] .''-]+$'
        and jsonb_typeof(v_player->'age') = 'number'
        and v_player->>'age' ~ '^(1[7-9]|2[0-9]|3[0-4])$'
        and jsonb_typeof(v_player->'shirt_number') = 'number'
        and v_player->>'shirt_number' ~ '^[1-9][0-9]?$'
        and jsonb_typeof(v_player->'appearance') = 'object'
        and v_player->'attributes' = v_attributes) is not true then
      raise exception 'Kadroda geçersiz oyuncu bilgisi var.' using errcode = 'P2001';
    end if;
    v_number := (v_player->>'shirt_number')::integer;
    if v_number = any(v_numbers) then
      raise exception 'Forma numaraları birbirinden farklı olmalı.' using errcode = 'P2001';
    end if;
    v_numbers := array_append(v_numbers, v_number);
    if v_role = 'GK' then v_goalkeepers := v_goalkeepers + 1; end if;
  end loop;
  if v_goalkeepers < 2 then
    raise exception 'Kadroda en az 2 kaleci olmalı.' using errcode = 'P2001';
  end if;

  select w.id, w.season_number into v_world, v_season
    from public.worlds w where w.invite_code = v_code
    for no key update of w;
  if not found then
    raise exception 'Bu davet koduyla bir dünya bulunamadı.' using errcode = 'P2001';
  end if;
  if exists (select 1 from public.clubs where world_id = v_world and manager_id = v_manager) then
    raise exception 'Bu dünyada zaten bir kulübün var.' using errcode = 'P2001';
  end if;

  v_first_kickoff := public.world_first_kickoff(v_world, v_season);
  if v_first_kickoff is null then
    raise exception 'Dünyanın fikstürü henüz hazır değil. Daha sonra tekrar dene.' using errcode = 'P2001';
  end if;

  if exists (select 1 from public.world_waitlist where world_id = v_world and manager_id = v_manager) then
    return jsonb_build_object('status', 'waitlisted', 'world_id', v_world,
      'message', 'Bu dünya için bekleme listesindesin.');
  end if;

  if exists (select 1 from public.world_waitlist where world_id = v_world and lower(draft->>'name') = lower(v_name)) then
    raise exception 'Bu kulüp adı bu dünyanın bekleme listesinde kullanımda.' using errcode = 'P2001';
  end if;

  v_draft := jsonb_build_object('name', v_name, 'short_name', v_short_name,
    'crest', v_crest, 'kits', v_kits, 'players', p_players);

  if v_first_kickoff <= clock_timestamp() then
    if exists (select 1 from public.clubs where world_id = v_world and lower(name) = lower(v_name)) then
      raise exception 'Bu dünyada kulüp adı kullanımda.' using errcode = 'P2001';
    end if;
    insert into public.world_waitlist (world_id, manager_id, draft, queued_season)
      values (v_world, v_manager, v_draft, v_season);
    return jsonb_build_object('status', 'waitlisted', 'world_id', v_world,
      'message', 'Sezon başladı. Bir sonraki sezon başında katılmak için bekleme listesindesin.');
  end if;

  if exists (select 1 from public.world_waitlist where world_id = v_world and queued_season < v_season) then
    raise exception 'Boş kulüplerde öncelik bekleme listesindeki menajerlerde.' using errcode = 'P2001';
  end if;

  -- Boş kulüp yoksa menajer, yeni lig açıldığında sezon başında katılmak üzere bekler.
  v_league := public.world_open_league(v_world);
  if v_league is null then
    if exists (select 1 from public.clubs where world_id = v_world and lower(name) = lower(v_name)) then
      raise exception 'Bu dünyada kulüp adı kullanımda.' using errcode = 'P2001';
    end if;
    insert into public.world_waitlist (world_id, manager_id, draft, queued_season)
      values (v_world, v_manager, v_draft, v_season);
    return jsonb_build_object('status', 'waitlisted', 'world_id', v_world,
      'message', 'Liglerde boş kulüp yok. Yeni lig açıldığında sezon başında katılmak için bekleme listesindesin.');
  end if;

  v_club := public.assign_world_club(v_world, v_league, v_manager, v_draft, false);
  return jsonb_build_object('status', 'joined', 'club_id', v_club);
exception
  when unique_violation then
    raise exception 'Bu dünyada kulüp adı kullanımda veya zaten bir kulübün var.' using errcode = 'P2001';
end;
$$;

create or replace function public.apply_season_prizes()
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
      as rates(tier, base, step) on rates.tier = least(l.tier, 3)
    order by r.club_id
    on conflict do nothing returning club_id, amount
  )
  update public.clubs c set budget = c.budget + booked.amount
    from booked where c.id = booked.club_id;
  return new;
end;
$$;

create or replace function public.apply_league_matchday_finance()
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
    select s.id, s.ticket, 24000 - least(league.tier, 3) * 4000 as tv,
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

revoke execute on function public.add_world_league(uuid), public.world_open_league(uuid),
  public.world_final_standings(uuid, integer), public.next_season_leagues(uuid, integer),
  public.start_next_season(uuid, integer, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.add_world_league(uuid) to authenticated;
grant execute on function public.world_final_standings(uuid, integer),
  public.next_season_leagues(uuid, integer), public.start_next_season(uuid, integer, jsonb) to service_role;
