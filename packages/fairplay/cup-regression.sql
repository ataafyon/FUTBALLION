-- Yerel test Supabase veritabanında migration'lar uygulandıktan sonra çalıştır.
-- Lig kupası: kura (3. haftadan sonra), tur ilerlemesi, kupa kaydı, ödüller ve tarafsız saha bilet geliri. Her şey geri alınır.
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

create function pg_temp.play(p_fixture uuid, p_result jsonb) returns void language sql as $$
  update public.fixtures set seed = 1, result = p_result where id = p_fixture;
$$;

do $$
declare
  world uuid;
  league uuid;
  ids uuid[] := '{}';
  club uuid;
  facilities constant jsonb := '{
    "stadium":{"level":1,"upgradeCompletesAt":null},"trainingGround":{"level":1,"upgradeCompletesAt":null},
    "physioClinic":{"level":1,"upgradeCompletesAt":null},"fitnessCenter":{"level":1,"upgradeCompletesAt":null},
    "fanShop":{"level":1,"upgradeCompletesAt":null},"youthAcademy":{"level":1,"upgradeCompletesAt":null}}';
  f record;
  r integer;
  champion uuid;
  runner_up uuid;
  home_win constant jsonb := '{"homeGoals":2,"awayGoals":1}';
  shootout_away constant jsonb := '{"homeGoals":1,"awayGoals":1,"extraTime":true,"shootout":{"home":3,"away":4,"kicks":[]}}';
  share bigint;
begin
  if has_function_privilege('authenticated', 'public.ensure_season_cups(uuid)', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.ensure_season_cups(uuid)', 'EXECUTE') then
    raise exception 'Kupa RPC izinleri hatalı.';
  end if;

  insert into public.worlds (name, invite_code) values ('Kupa testi', 'KUPTS1') returning id into world;
  insert into public.leagues (world_id, tier, name) values (world, 1, '1. Lig') returning id into league;
  for r in 1..16 loop
    insert into public.clubs (world_id, league_id, name, short_name, crest, kits, budget, facilities)
      values (world, league, 'Kupa ' || r, 'KUP', '{}', '{}', 0, facilities) returning id into club;
    ids := ids || club;
  end loop;
  insert into public.fixtures (league_id, season, round, kickoff_at, home_club_id, away_club_id, kind)
    select league, 1, (x->>'round')::smallint, (x->>'kickoff_at')::timestamptz,
      (x->>'home_club_id')::uuid, (x->>'away_club_id')::uuid, 'league'
    from jsonb_array_elements(pg_temp.round_robin(ids, league, now() + interval '1 day', false)) as j(x);

  -- Kura ligin 3. haftası oynanmadan çekilmez.
  if public.ensure_season_cups(world) <> 0 then
    raise exception 'Kupa kurası 3. haftadan önce çekildi.';
  end if;
  update public.fixtures set seed = 1, result = '{"homeGoals":1,"awayGoals":0}'
    where league_id = league and kind = 'league' and round <= 2;
  update public.fixtures set seed = 1, result = '{"homeGoals":1,"awayGoals":0}'
    where league_id = league and kind = 'league' and round = 3 and id <> (
      select id from public.fixtures where league_id = league and kind = 'league' and round = 3 limit 1);
  if public.ensure_season_cups(world) <> 0 then
    raise exception 'Kupa kurası 3. hafta bitmeden çekildi.';
  end if;
  update public.fixtures set seed = 1, result = '{"homeGoals":1,"awayGoals":0}'
    where league_id = league and kind = 'league' and round = 3 and result is null;

  -- Kura bir kez çekilir: 8 eşleşme, 16 farklı kulüp, 4. haftanın ertesi günü.
  if public.ensure_season_cups(world) <> 1 or public.ensure_season_cups(world) <> 0 then
    raise exception 'Kupa kurası bir kez çekilmeli.';
  end if;
  if (select count(*) from public.fixtures where league_id = league and kind = 'cup' and round = 1) <> 8
    or (select count(distinct c) from public.fixtures, unnest(array[home_club_id, away_club_id]) as c
        where league_id = league and kind = 'cup') <> 16
    or exists (select 1 from public.fixtures where league_id = league and kind = 'cup'
        and kickoff_at <> (select min(kickoff_at) + interval '1 day' from public.fixtures
          where league_id = league and kind = 'league' and round = 4)) then
    raise exception 'Kupa kurası hatalı.';
  end if;

  -- Berabere kupa sonucu kabul edilmez.
  select * into f from public.fixtures where league_id = league and kind = 'cup' and cup_slot = 0;
  begin
    perform pg_temp.play(f.id, '{"homeGoals":1,"awayGoals":1}');
    raise exception 'Kazanansız kupa maçı kabul edildi.';
  exception when sqlstate 'P2001' then null;
  end;

  -- Tarafsız saha geliri: iki kulübün bilet gelirleri toplamının yarısı her kulübe.
  share := (public.friendly_ticket_income(f.home_club_id) + public.friendly_ticket_income(f.away_club_id)) / 2;

  -- Turları oynat: ev sahibi kazanır; 0. eşleşmede deplasman penaltılarla kazanır.
  for r in 1..4 loop
    for f in select * from public.fixtures where league_id = league and kind = 'cup' and round = r order by cup_slot loop
      perform pg_temp.play(f.id, case when f.cup_slot = 0 then shootout_away else home_win end);
    end loop;
    if r < 4 and (select count(*) from public.fixtures where league_id = league and kind = 'cup' and round = r + 1) <> 8 / power(2, r) then
      raise exception 'Kupa %. turu kurulmadı.', r + 1;
    end if;
  end loop;

  select case when cup_slot = 0 then away_club_id end, home_club_id into champion, runner_up
    from public.fixtures where league_id = league and kind = 'cup' and round = 4;
  if (select club_id from public.club_trophies where league_id = league and season = 1) <> champion then
    raise exception 'Kupa şampiyona yazılmadı.';
  end if;
  if (select sum(amount) from public.club_ledger where kind = 'cup_prize' and world_id = world) <> 340000
    or (select amount from public.club_ledger where kind = 'cup_prize' and club_id = champion) <> 150000
    or (select amount from public.club_ledger where kind = 'cup_prize' and club_id = runner_up) <> 90000
    or (select count(*) from public.club_ledger where kind = 'cup_prize' and amount = 50000) <> 2 then
    raise exception 'Kupa ödülleri hatalı.';
  end if;
  if (select count(*) from public.club_ledger where kind = 'cup_ticket' and world_id = world) <> 30
    or (select amount from public.club_ledger l join public.fixtures x on x.id = l.fixture_id
        where l.kind = 'cup_ticket' and x.round = 1 and x.cup_slot = 0 and l.club_id = x.home_club_id) <> share
    or (select budget from public.clubs where id = champion) <>
       (select sum(amount) from public.club_ledger where club_id = champion) then
    raise exception 'Kupa bilet geliri veya bütçe hatalı.';
  end if;
end;
$$;
rollback;
