-- Migration'lar uygulanmış yerel test veritabanında psql -v ON_ERROR_STOP=1 ile çalıştır.
begin;
do $$
declare
  test_world uuid;
  test_league uuid;
  home_manager uuid := gen_random_uuid();
  home uuid;
  away uuid;
  league_match uuid;
  friendly_match uuid;
  home_before_prize bigint;
  away_before_prize bigint;
begin
  insert into auth.users(id, email, raw_user_meta_data, raw_app_meta_data)
    values (home_manager, 'economy_manager@uye.futballion.invalid', '{"username":"economy_manager"}', '{}');
  update public.profiles set approval_status = 'approved' where id = home_manager;
  insert into public.worlds(name, invite_code) values ('Ekonomi Testi', 'TECOAS') returning id into test_world;
  insert into public.leagues(world_id, tier, name) values (test_world, 3, 'Test Ligi') returning id into test_league;
  insert into public.clubs(world_id, league_id, name, short_name, crest, kits, facilities, budget, manager_id)
    values (test_world, test_league, 'Ay Rüzgârı', 'AYR', '{}', '{}',
      '{"stadium":{"level":1,"upgradeCompletesAt":"2000-01-01T00:00:00Z"}}', 500000, home_manager) returning id into home;
  insert into public.clubs(world_id, league_id, name, short_name, crest, kits, facilities, budget)
    values (test_world, test_league, 'Gece Bulutu', 'GCB', '{}', '{}',
      '{"stadium":{"level":10},"fanShop":{"level":2}}', 0) returning id into away;
  insert into public.players(club_id, first_name, last_name, role, position, age, shirt_number, appearance, attributes, salary)
    select home, 'Test', 'Oyuncusu', 'CM', 'MF', age, number, '{}', '{}', salary
    from (values (21, 1, 0), (29, 2, 0), (30, 3, 0), (25, 4, 1234)) as roster(age, number, salary);
  insert into public.players(club_id, first_name, last_name, role, position, age, shirt_number, appearance, attributes, salary)
    values (away, 'Test', 'Oyuncusu', 'CM', 'MF', 24, 1, '{}', '{}', 30000);

  insert into public.fixtures(league_id, season, round, kickoff_at, home_club_id, away_club_id)
    values (test_league, 1, 1, now() - interval '2 days', home, away) returning id into league_match;
  if public.finish_segmented_matchday(league_match, '{"homeGoals":2,"awayGoals":0}', '[]') then
    raise exception 'Yayın tamamlanmadan lig maçı kapandı.';
  end if;
  insert into public.fixture_segments(fixture_id, segment, state, broadcast, published_at, duration_ms)
    values (league_match, 2, '{"home":{"players":[]},"away":{"players":[]}}', '{}', now() - interval '1 minute', 1000);
  if not public.finish_segmented_matchday(league_match, '{"homeGoals":2,"awayGoals":0}', '[]') then
    raise exception 'Yayını tamamlanan lig maçı kapanmadı.';
  end if;
  if public.finish_segmented_matchday(league_match, '{"homeGoals":2,"awayGoals":0}', '[]') then
    raise exception 'Lig maçı tekrar işlendi.';
  end if;

  if (select count(*) from public.club_ledger where fixture_id = league_match) <> 10
    or exists (
      select * from (values
        ('ticket', 32400, 10800),
        ('tv', 12000, 12000),
        ('shop', 2000, 4000),
        ('wages', -2834, -30000),
        ('maintenance', -8650, -25400)
      ) as expected(kind, home_amount, away_amount)
      left join public.club_ledger h on h.club_id = home and h.fixture_id = league_match and h.kind = expected.kind
      left join public.club_ledger a on a.club_id = away and a.fixture_id = league_match and a.kind = expected.kind
      where h.amount is distinct from expected.home_amount or a.amount is distinct from expected.away_amount
    )
    or (select budget from public.clubs where id = home) <> 534916
    or (select budget from public.clubs where id = away) <> -28600 then
    raise exception 'Lig maçı defteri veya bot kulübün bütçesi hatalı.';
  end if;

  insert into public.fixtures(league_id, season, round, kind, kickoff_at, home_club_id, away_club_id)
    values (test_league, 1, 0, 'friendly', now() - interval '1 day', home, away) returning id into friendly_match;
  update public.fixtures set result = '{"homeGoals":0,"awayGoals":0}' where id = friendly_match;
  if (select count(*) from public.club_ledger
      where fixture_id = friendly_match and kind = 'friendly_ticket' and amount = 21600) <> 2
    or (select count(*) from public.club_ledger where fixture_id = friendly_match) <> 2 then
    raise exception 'Dostluk maçının bilet paylaşımı hatalı.';
  end if;

  insert into public.clubs(world_id, league_id, name, short_name, crest, kits, facilities)
    select test_world, test_league, 'Test Kulübü ' || i, 'TST', '{}', '{}', '{}' from generate_series(1, 14) i;
  -- Geri kalan lig maçlarını geçmiş sonuç olarak kaydet.
  insert into public.fixtures(league_id, season, round, kickoff_at, home_club_id, away_club_id, result)
    select test_league, 1, 30, now(), h.id, a.id,
      case when h.id = home or a.id = away then '{"homeGoals":2,"awayGoals":0}'::jsonb
        when a.id = home or h.id = away then '{"homeGoals":0,"awayGoals":2}'::jsonb
        else '{"homeGoals":0,"awayGoals":0}'::jsonb end
    from public.clubs h cross join public.clubs a
    where h.league_id = test_league and a.league_id = test_league and h.id <> a.id
      and (h.id, a.id) <> (home, away);
  select budget into home_before_prize from public.clubs where id = home;
  select budget into away_before_prize from public.clubs where id = away;

  update public.worlds set season_number = 2 where id = test_world;
  update public.worlds set season_number = 1 where id = test_world;
  update public.worlds set season_number = 2 where id = test_world;
  if (select count(*) from public.club_ledger where world_id = test_world and season = 1 and kind = 'season_prize') <> 16
    or (select budget from public.clubs where id = home) <> home_before_prize + 150000
    or (select budget from public.clubs where id = away) <> away_before_prize + 60000 then
    raise exception 'Sezon ödülü yanlış, eksik veya tekrar ödendi.';
  end if;

  perform set_config('request.jwt.claim.sub', home_manager::text, true);
  set local role authenticated;
  if (select count(*) from public.recent_club_match_ledger(home)) <> 6
    or exists (select 1 from public.recent_club_match_ledger(away)) then
    raise exception 'Maç defterinin menajer erişimi hatalı.';
  end if;
  reset role;
end;
$$;
rollback;
