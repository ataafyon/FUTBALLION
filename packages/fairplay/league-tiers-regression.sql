-- Yerel test Supabase veritabanında migration'lar uygulandıktan sonra çalıştır.
-- Tek lig, sonradan eklenen alt lig, sezon geçişi ve düşme/çıkma kuralları. Her şey geri alınır.
begin;

create function pg_temp.row_of(p_ids uuid[], p_row integer)
returns uuid[] language sql as $$
  select array_agg(x order by o) from unnest(p_ids[p_row:p_row][1:16]) with ordinality as u(x, o);
$$;

-- 16 kulüplük çift devreli fikstür (daire yöntemi). Sonuçlu istenirse sırası önde olan kulüp kazanır.
create function pg_temp.round_robin(p_ids uuid[], p_league uuid, p_start timestamptz, p_results boolean)
returns jsonb language plpgsql as $$
declare
  v_out jsonb := '[]';
  v_rot uuid[];
  v_home uuid;
  v_away uuid;
  r integer;
  i integer;
  k integer;
begin
  for r in 0..14 loop
    v_rot := array[p_ids[1]];
    for k in 2..16 loop
      v_rot := v_rot || p_ids[2 + ((k - 2 + r) % 15)];
    end loop;
    for i in 1..8 loop
      v_home := v_rot[i];
      v_away := v_rot[17 - i];
      v_out := v_out || jsonb_build_array(
        jsonb_build_object('league_id', p_league, 'round', r + 1, 'kickoff_at', p_start + r * interval '2 days',
          'home_club_id', v_home, 'away_club_id', v_away),
        jsonb_build_object('league_id', p_league, 'round', r + 16, 'kickoff_at', p_start + (r + 15) * interval '2 days',
          'home_club_id', v_away, 'away_club_id', v_home));
    end loop;
  end loop;
  if p_results then
    select jsonb_agg(f || jsonb_build_object('result', case
      when array_position(p_ids, (f->>'home_club_id')::uuid) < array_position(p_ids, (f->>'away_club_id')::uuid)
        then '{"homeGoals":1,"awayGoals":0}'::jsonb else '{"homeGoals":0,"awayGoals":1}'::jsonb end))
      into v_out from jsonb_array_elements(v_out) as fixtures(f);
  end if;
  return v_out;
end;
$$;

do $$
declare
  world uuid;
  single uuid;
  lig uuid[] := '{}';
  ids uuid[][];
  tier_ids uuid[];
  club uuid;
  facilities constant jsonb := '{
    "stadium":{"level":1,"upgradeCompletesAt":null},"trainingGround":{"level":1,"upgradeCompletesAt":null},
    "physioClinic":{"level":1,"upgradeCompletesAt":null},"fitnessCenter":{"level":1,"upgradeCompletesAt":null},
    "fanShop":{"level":1,"upgradeCompletesAt":null},"youthAcademy":{"level":1,"upgradeCompletesAt":null}}';
  next_fixtures jsonb := '[]';
  attrs constant jsonb := '{"finishing":50,"shotPower":50,"passing":50,"dribbling":50,"crossing":50,"tackling":50,"marking":50,"heading":50,"pace":50,"strength":50,"stamina":50,"positioning":50,"decisions":50,"leadership":50,"reflexes":50,"handling":50,"goalkeeperPositioning":50}';
  t integer;
  i integer;
  moved integer;
  league_of uuid;
begin
  if has_function_privilege('authenticated', 'public.start_next_season(uuid,integer,jsonb)', 'EXECUTE')
    or has_function_privilege('anon', 'public.add_world_league(uuid)', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.start_next_season(uuid,integer,jsonb)', 'EXECUTE') then
    raise exception 'Lig ve sezon RPC izinleri hatalı.';
  end if;

  insert into public.worlds (name, invite_code) values ('Lig testi', 'LGTST1') returning id into world;
  for t in 1..3 loop
    insert into public.leagues (world_id, tier, name, active) values (world, t, t || '. Lig', t < 3)
      returning id into league_of;
    lig := lig || league_of;
    tier_ids := '{}';
    for i in 1..16 loop
      insert into public.clubs (world_id, league_id, name, short_name, crest, kits, budget, facilities)
        values (world, league_of, 'Test ' || t || '-' || i, 'TST', '{}', '{}', 0, facilities)
        returning id into club;
      tier_ids := tier_ids || club;
    end loop;
    ids := ids || array[tier_ids];
  end loop;
  insert into public.players (club_id, first_name, last_name, position, age, shirt_number, appearance, attributes)
    values (ids[1][1], 'Yaşlı', 'Oyuncu', 'MF', 45, 10, '{}', '{}'), (ids[3][1], 'Genç', 'Oyuncu', 'MF', 20, 10, '{}', '{}');
  -- Sezon sonu kuralları için: 30→31 (fizik düşer), 32→33 (hepsi düşer), 33→34 (emekli olmaz),
  -- 39→40 açık artırmada (emekli olmaz), sarı kartlı oyuncu.
  insert into public.players (club_id, first_name, last_name, position, age, shirt_number, appearance, attributes, yellow_cards)
    values (ids[2][1], 'Otuz', 'Bir', 'DF', 30, 11, '{}', attrs, 4),
           (ids[2][1], 'Otuz', 'Uc', 'DF', 32, 12, '{}', attrs, 0),
           (ids[2][1], 'Otuz', 'Dort', 'DF', 33, 13, '{}', attrs, 0),
           (ids[2][1], 'Kirk', 'Pazar', 'DF', 39, 14, '{}', attrs, 0);
  insert into public.auctions (world_id, player_id, seller_club_id, start_price, ends_at)
    select world, id, ids[2][1], 1000, now() + interval '1 day' from public.players where club_id = ids[2][1] and age = 39;

  -- Botlarla dolu dünyada yeni menajer en alt AÇIK lige girer (bekleyen 3. Lig'e değil).
  if public.world_open_league(world) is distinct from lig[2] then
    raise exception 'Yeni menajer en alt açık lige yerleşmeli.';
  end if;

  -- Biten 1. sezon: 1. ve 2. Lig oynadı; sıralama kulüp ekleme sırasıyla aynı.
  for t in 1..2 loop
    insert into public.fixtures (league_id, season, round, kickoff_at, home_club_id, away_club_id, result, kind)
      select lig[t], 1, (f->>'round')::smallint, (f->>'kickoff_at')::timestamptz,
        (f->>'home_club_id')::uuid, (f->>'away_club_id')::uuid, f->'result', 'league'
      from jsonb_array_elements(pg_temp.round_robin(pg_temp.row_of(ids, t), lig[t], now() - interval '70 days', true)) as x(f);
  end loop;
  if (select array_agg(club_id order by "position") from public.world_final_standings(world, 1) where league_id = lig[2])
      is distinct from (select array_agg(x) from unnest(ids[2:2][1:16]) as x) then
    raise exception 'Sezon sonu sıralaması beklenenden farklı.';
  end if;

  -- 1. Lig'in son 3'ü düşer, 2. Lig'in ilk 3'ü çıkar. 2. Lig şu an en alt açık lig: son 3 düşmez.
  -- Bekleyen 3. Lig'in kulüpleri yerinde kalır.
  select count(*) into moved from public.next_season_leagues(world, 1) n
    join public.clubs c on c.id = n.club_id where c.league_id <> n.league_id;
  if moved <> 6
    or (select league_id from public.next_season_leagues(world, 1) where club_id = ids[1][14]) <> lig[2]
    or (select league_id from public.next_season_leagues(world, 1) where club_id = ids[2][3]) <> lig[1]
    or (select league_id from public.next_season_leagues(world, 1) where club_id = ids[2][16]) <> lig[2]
    or (select league_id from public.next_season_leagues(world, 1) where club_id = ids[3][1]) <> lig[3] then
    raise exception 'Düşme/çıkma dağılımı hatalı.';
  end if;

  -- Eksik fikstür reddedilir ve hiçbir şey değişmez.
  begin
    perform public.start_next_season(world, 1, '[]');
    raise exception 'Eksik fikstür kabul edildi.';
  exception when sqlstate 'P2001' then null;
  end;
  if (select season_number from public.worlds where id = world) <> 1
    or (select league_id from public.clubs where id = ids[1][14]) <> lig[1]
    or (select active from public.leagues where id = lig[3]) then
    raise exception 'Reddedilen sezon geçişi veriyi değiştirdi.';
  end if;

  -- Geçerli fikstürle sezon geçişi.
  for t in 1..3 loop
    select array_agg(n.club_id order by n.club_id) into tier_ids
      from public.next_season_leagues(world, 1) n where n.league_id = lig[t];
    next_fixtures := next_fixtures || pg_temp.round_robin(tier_ids, lig[t], now() + interval '4 days', false);
  end loop;
  if public.start_next_season(world, 1, next_fixtures) <> 720 then
    raise exception 'Yeni sezon fikstürü eksik yazıldı.';
  end if;
  if (select season_number from public.worlds where id = world) <> 2
    or exists (select 1 from public.leagues where world_id = world and not active)
    or (select league_id from public.clubs where id = ids[1][16]) <> lig[2]
    or (select league_id from public.clubs where id = ids[2][1]) <> lig[1]
    or exists (select 1 from public.players where club_id = ids[1][1])
    or (select age from public.retired_players where club_id = ids[1][1]) <> 46 - 1
    or (select age from public.players where club_id = ids[3][1]) <> 21
    or (select count(*) from public.players where club_id = ids[2][1]) <> 4
    or exists (select 1 from public.players where club_id = ids[2][1] and yellow_cards <> 0)
    -- 31: fizik 47–49, diğerleri 50
    or exists (select 1 from public.players p, jsonb_each_text(p.attributes) a where p.club_id = ids[2][1] and p.age = 31
        and ((a.key in ('pace', 'strength', 'stamina') and a.value::int not between 47 and 49)
          or (a.key not in ('pace', 'strength', 'stamina') and a.value::int <> 50)))
    -- 33: fizik 47–49, diğerleri 48–49
    or exists (select 1 from public.players p, jsonb_each_text(p.attributes) a where p.club_id = ids[2][1] and p.age = 33
        and ((a.key in ('pace', 'strength', 'stamina') and a.value::int not between 47 and 49)
          or (a.key not in ('pace', 'strength', 'stamina') and a.value::int not between 48 and 49)))
    or (select count(*) from public.fixtures f where f.league_id = any(lig) and f.season = 2 and f.seed is not null) <> 0 then
    raise exception 'Sezon geçişi sonucu hatalı.';
  end if;
  if public.world_open_league(world) is distinct from lig[3] then
    raise exception 'Açılan alt lig yeni menajerlere açılmalı.';
  end if;

  -- Aynı sezon ikinci kez ilerletilemez.
  begin
    perform public.start_next_season(world, 1, next_fixtures);
    raise exception 'Sezon iki kez ilerletildi.';
  exception when sqlstate 'P2001' then null;
  end;

  -- Tek lig: düşme yok, kimse yer değiştirmez.
  insert into public.worlds (name, invite_code) values ('Tek lig testi', 'LGTST2') returning id into world;
  insert into public.leagues (world_id, tier, name) values (world, 1, '1. Lig') returning id into single;
  tier_ids := '{}';
  for i in 1..16 loop
    insert into public.clubs (world_id, league_id, name, short_name, crest, kits, budget, facilities)
      values (world, single, 'Tekil ' || i, 'TEK', '{}', '{}', 0, facilities) returning id into club;
    tier_ids := tier_ids || club;
  end loop;
  insert into public.fixtures (league_id, season, round, kickoff_at, home_club_id, away_club_id, result, kind)
    select single, 1, (f->>'round')::smallint, (f->>'kickoff_at')::timestamptz,
      (f->>'home_club_id')::uuid, (f->>'away_club_id')::uuid, f->'result', 'league'
    from jsonb_array_elements(pg_temp.round_robin(tier_ids, single, now() - interval '70 days', true)) as x(f);
  if exists (select 1 from public.next_season_leagues(world, 1) where league_id <> single)
    or (select count(*) from public.next_season_leagues(world, 1)) <> 16 then
    raise exception 'Tek ligde düşme olmamalı.';
  end if;
end;
$$;
rollback;
