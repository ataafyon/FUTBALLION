create function public.create_world(p_name text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_manager uuid := auth.uid();
  v_world uuid;
  v_code text;
  v_bytes bytea;
  v_alphabet constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
begin
  if v_manager is null then
    raise exception 'Oturum açmalısın.' using errcode = 'P2001';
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

  insert into public.leagues (world_id, tier, name)
    select v_world, tier, tier || '. Lig' from generate_series(1, 3) as tiers(tier);
  return v_world;
end;
$$;

create function public.join_world(p_invite_code text, p_club jsonb, p_players jsonb)
returns uuid language plpgsql security definer set search_path = ''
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
  v_budget constant bigint := 1000000;
  v_facilities constant jsonb := '{
    "stadium":{"level":1,"upgradeCompletesAt":null},
    "trainingGround":{"level":1,"upgradeCompletesAt":null},
    "physioClinic":{"level":1,"upgradeCompletesAt":null},
    "fitnessCenter":{"level":1,"upgradeCompletesAt":null},
    "fanShop":{"level":1,"upgradeCompletesAt":null},
    "youthAcademy":{"level":1,"upgradeCompletesAt":null}
  }';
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

  select w.id, l.id into v_world, v_league
    from public.worlds w join public.leagues l on l.world_id = w.id
    where w.invite_code = v_code and l.tier = 3
    for update of l;
  if not found then
    raise exception 'Bu davet koduyla bir dünya bulunamadı.' using errcode = 'P2001';
  end if;
  if exists (select 1 from public.clubs where world_id = v_world and manager_id = v_manager) then
    raise exception 'Bu dünyada zaten bir kulübün var.' using errcode = 'P2001';
  end if;

  select id into v_club from public.clubs
    where world_id = v_world and league_id = v_league and manager_id is null
    order by (lower(name) = lower(v_name)) desc, id limit 1 for update;
  if found then
    -- Kulüp kimliği korunur, böylece fikstür bağlantıları kalır.
    update public.clubs set name = v_name, short_name = v_short_name, crest = v_crest,
      kits = v_kits, manager_id = v_manager, budget = v_budget, facilities = v_facilities
      where id = v_club;
    delete from public.tactics where club_id = v_club;
    delete from public.players where club_id = v_club;
  else
    if (select count(*) from public.clubs where league_id = v_league) >= 16 then
      raise exception 'Bu dünyanın 3. Ligi dolu.' using errcode = 'P2001';
    end if;
    insert into public.clubs (world_id, league_id, name, short_name, crest, kits, manager_id, budget, facilities)
      values (v_world, v_league, v_name, v_short_name, v_crest, v_kits, v_manager, v_budget, v_facilities)
      returning id into v_club;
  end if;

  insert into public.players (club_id, first_name, last_name, position, age, shirt_number, appearance, attributes)
    select v_club, btrim(p->>'first_name'), btrim(p->>'last_name'), p->>'position',
      (p->>'age')::smallint, (p->>'shirt_number')::smallint, p->'appearance', v_attributes
    from jsonb_array_elements(p_players) as players(p);
  return v_club;
exception
  when unique_violation then
    raise exception 'Bu dünyada kulüp adı kullanımda veya zaten bir kulübün var.' using errcode = 'P2001';
end;
$$;

revoke execute on function public.create_world(text), public.join_world(text, jsonb, jsonb)
  from public, anon, service_role;
grant execute on function public.create_world(text), public.join_world(text, jsonb, jsonb)
  to authenticated;
