-- #201: sezon başında katılım ve bekleme listesi.
create table public.world_waitlist (
  world_id uuid not null references public.worlds (id) on delete cascade,
  manager_id uuid not null references public.profiles (id) on delete cascade,
  draft jsonb not null,
  queued_season integer not null,
  created_at timestamptz not null default clock_timestamp(),
  primary key (world_id, manager_id)
);

create index world_waitlist_order_idx on public.world_waitlist (world_id, created_at, manager_id);
create unique index world_waitlist_club_name_idx on public.world_waitlist (world_id, lower(draft->>'name'));

alter table public.world_waitlist enable row level security;
revoke all on public.world_waitlist from public, anon, authenticated;
grant select, delete on public.world_waitlist to authenticated;
create policy "world_waitlist: menajer okur" on public.world_waitlist
  for select to authenticated using (manager_id = (select auth.uid()));
create policy "world_waitlist: menajer siler" on public.world_waitlist
  for delete to authenticated using (manager_id = (select auth.uid()));

create function public.world_first_kickoff(p_world_id uuid, p_season integer)
returns timestamptz language sql stable set search_path = ''
as $$
  select min(f.kickoff_at) from public.fixtures f
    join public.leagues l on l.id = f.league_id
    where l.world_id = p_world_id and f.season = p_season;
$$;

create function public.my_world_waitlist()
returns table (world_id uuid, world_name text, season_number integer, kickoff_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select w.id, w.name, w.season_number + 1, public.world_first_kickoff(w.id, w.season_number + 1)
  from public.world_waitlist q join public.worlds w on w.id = q.world_id
  where q.manager_id = (select auth.uid())
  order by q.created_at, q.world_id;
$$;

create function public.assign_world_club(
  p_world uuid, p_league uuid, p_manager uuid, p_draft jsonb, p_bot_only boolean
)
returns uuid language plpgsql set search_path = ''
as $$
declare
  v_club uuid;
  v_name text := p_draft->>'name';
  v_short_name text := p_draft->>'short_name';
  v_crest jsonb := p_draft->'crest';
  v_kits jsonb := p_draft->'kits';
  v_budget constant bigint := 500000;
  v_facilities constant jsonb := '{
    "stadium":{"level":1,"upgradeCompletesAt":null},
    "trainingGround":{"level":1,"upgradeCompletesAt":null},
    "physioClinic":{"level":1,"upgradeCompletesAt":null},
    "fitnessCenter":{"level":1,"upgradeCompletesAt":null},
    "fanShop":{"level":1,"upgradeCompletesAt":null},
    "youthAcademy":{"level":1,"upgradeCompletesAt":null}
  }';
begin
  select id into v_club from public.clubs
    where world_id = p_world and league_id = p_league and manager_id is null
    order by (lower(name) = lower(v_name)) desc, id limit 1 for update;
  if found then
    -- Kulüp kimliği korunur, böylece fikstür bağlantıları kalır.
    update public.clubs set name = v_name, short_name = v_short_name, crest = v_crest,
      kits = v_kits, manager_id = p_manager, budget = v_budget, facilities = v_facilities
      where id = v_club;
    delete from public.tactics where club_id = v_club;
    delete from public.players where club_id = v_club;
  elsif p_bot_only then
    return null;
  else
    if (select count(*) from public.clubs where league_id = p_league) >= 16 then
      raise exception 'Bu dünyanın 3. Ligi dolu.' using errcode = 'P2001';
    end if;
    insert into public.clubs (world_id, league_id, name, short_name, crest, kits, manager_id, budget, facilities)
      values (p_world, p_league, v_name, v_short_name, v_crest, v_kits, p_manager, v_budget, v_facilities)
      returning id into v_club;
  end if;

  insert into public.players (club_id, first_name, last_name, position, age, shirt_number, appearance, attributes)
    select v_club, btrim(p->>'first_name'), btrim(p->>'last_name'), p->>'position',
      (p->>'age')::smallint, (p->>'shirt_number')::smallint, p->'appearance', p->'attributes'
    from jsonb_array_elements(p_draft->'players') as players(p);
  return v_club;
end;
$$;

create function public.admit_waitlist(p_world_id uuid)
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
    exit when public.assign_world_club(p_world_id, v_league, v_entry.manager_id, v_entry.draft, true) is null;
    delete from public.world_waitlist where world_id = p_world_id and manager_id = v_entry.manager_id;
    v_admitted := v_admitted + 1;
  end loop;
  return v_admitted;
end;
$$;

create function public.admit_waitlist_on_new_season()
returns trigger language plpgsql set search_path = ''
as $$
begin
  perform public.admit_waitlist(new.id);
  return new;
end;
$$;

create trigger worlds_admit_waitlist
  after update of season_number on public.worlds
  for each row when (new.season_number > old.season_number)
  execute function public.admit_waitlist_on_new_season();

-- Postgres dönüş tipi değiştiğinde eski imzanın kaldırılması gerekir.
drop function public.join_world(text, jsonb, jsonb);

create or replace function public.join_world(p_invite_code text, p_club jsonb, p_players jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_manager uuid := auth.uid();
  v_world uuid;
  v_league uuid;
  v_club uuid;
  v_player jsonb;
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
    if (jsonb_typeof(v_player->'first_name') = 'string'
        and char_length(btrim(v_player->>'first_name')) between 2 and 20
        and btrim(v_player->>'first_name') ~ '^[[:alpha:] .''-]+$'
        and jsonb_typeof(v_player->'last_name') = 'string'
        and char_length(btrim(v_player->>'last_name')) between 2 and 20
        and btrim(v_player->>'last_name') ~ '^[[:alpha:] .''-]+$'
        and v_player->>'position' in ('GK','DF','MF','FW')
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
    if v_player->>'position' = 'GK' then v_goalkeepers := v_goalkeepers + 1; end if;
  end loop;
  if v_goalkeepers < 2 then
    raise exception 'Kadroda en az 2 kaleci olmalı.' using errcode = 'P2001';
  end if;

  select w.id, l.id, w.season_number into v_world, v_league, v_season
    from public.worlds w join public.leagues l on l.world_id = w.id
    where w.invite_code = v_code and l.tier = 3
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
      'message', 'Sezon başladı. Bir sonraki sezon başında 3. Lig için bekleme listesindesin.');
  end if;

  if exists (select 1 from public.world_waitlist where world_id = v_world and queued_season < v_season) then
    raise exception '3. Lig’de öncelik bekleme listesindeki menajerlerde.' using errcode = 'P2001';
  end if;


  v_club := public.assign_world_club(v_world, v_league, v_manager, v_draft, false);
  return jsonb_build_object('status', 'joined', 'club_id', v_club);
exception
  when unique_violation then
    raise exception 'Bu dünyada kulüp adı kullanımda veya zaten bir kulübün var.' using errcode = 'P2001';
end;
$$;

revoke execute on function public.world_first_kickoff(uuid, integer),
  public.assign_world_club(uuid, uuid, uuid, jsonb, boolean),
  public.admit_waitlist_on_new_season(), public.admit_waitlist(uuid),
  public.my_world_waitlist(), public.join_world(text, jsonb, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.admit_waitlist(uuid) to service_role;
grant execute on function public.my_world_waitlist(), public.join_world(text, jsonb, jsonb) to authenticated;
