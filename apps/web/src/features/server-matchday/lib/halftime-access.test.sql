-- Migration uygulanmış, onaylı ev sahibi olan test veritabanında yönetici olarak çalıştırılır.
begin;

do $$
declare
  sample public.fixtures%rowtype;
  manager uuid;
  target uuid;
  starts timestamptz := clock_timestamp();
begin
  select f.* into strict sample
    from public.fixtures f join public.clubs c on c.id = f.home_club_id
    join public.profiles p on p.id = c.manager_id
    where p.approval_status = 'approved' limit 1;
  select manager_id into manager from public.clubs where id = sample.home_club_id;

  insert into public.fixtures (league_id, season, round, kickoff_at, home_club_id, away_club_id)
    values (sample.league_id, sample.season, sample.round, starts, sample.home_club_id, sample.away_club_id)
    returning id into target;
  perform set_config('request.jwt.claim.sub', manager::text, true);
  perform set_config('test.fixture_id', target::text, true);
  perform set_config('test.home_id', sample.home_club_id::text, true);
  perform set_config('test.away_id', sample.away_club_id::text, true);

  insert into public.fixture_segments (fixture_id, segment, state, published_at, duration_ms, halftime_starts_at, broadcast)
    values (target, 1, '{"state":{"homeState":{"changes":0,"windows":[],"lineup":[],"bench":[]}}}',
      starts, 60_000, starts + interval '1 minute',
      jsonb_build_object('events', jsonb_build_array(
        jsonb_build_object('event', '{"type":"corner"}'::jsonb, 'reveal_at', starts - interval '1 minute'),
        jsonb_build_object('event', '{"type":"goal"}'::jsonb, 'reveal_at', starts + interval '1 minute')
      )));
  insert into public.fixture_interventions (fixture_id, club_id, request_id, segment, intervention)
    values (target, sample.away_club_id, gen_random_uuid(), 2, '{"formation":"3-5-2"}');
end;
$$;

set local role authenticated;
do $$
declare
  fixture uuid := current_setting('test.fixture_id')::uuid;
  home uuid := current_setting('test.home_id')::uuid;
  payload jsonb := public.live_fixture_broadcast(fixture);
begin
  if payload #> '{halves,0,events}' is distinct from '[{"type":"corner"}]'::jsonb then
    raise exception 'Üye rolü yalnız oynatma zamanı gelen olayı görmeli.';
  end if;
  begin
    perform public.submit_fixture_intervention(fixture, home, gen_random_uuid(), '{}');
    raise exception 'Devre arası başlamadan müdahale kabul edildi.';
  exception when raise_exception then
    if sqlerrm <> 'Devre arası müdahale süresi kapalı.' then raise; end if;
  end;
end;
$$;

reset role;
update public.fixture_segments set halftime_starts_at = clock_timestamp() - interval '1 second'
  where fixture_id = current_setting('test.fixture_id')::uuid;

set local role authenticated;
do $$
declare
  fixture uuid := current_setting('test.fixture_id')::uuid;
  home uuid := current_setting('test.home_id')::uuid;
  away uuid := current_setting('test.away_id')::uuid;
  payload jsonb := public.live_fixture_broadcast(fixture);
  invalid jsonb;
begin
  if payload #>> '{manager,clubId}' is distinct from home::text
    or payload #> '{manager,saved}' is distinct from 'null'::jsonb
    or has_table_privilege(current_user, 'public.fixture_interventions', 'SELECT') then
    raise exception 'Menajer yalnız kendi panelini ve kaydını görmeli.';
  end if;
  begin
    perform public.submit_fixture_intervention(fixture, away, gen_random_uuid(), '{}');
    raise exception 'Rakip kulübe müdahale kabul edildi.';
  exception when insufficient_privilege then null;
  end;
  if public.submit_fixture_intervention(fixture, home, gen_random_uuid(), '{}') <> 2 then
    raise exception 'Devre arası müdahalesi kabul edilmeli.';
  end if;
  if public.submit_fixture_intervention(fixture, home, gen_random_uuid(), '{"formation":"4-1-2-1-2"}') <> 2 then
    raise exception 'Geçerli diziliş kabul edilmeli.';
  end if;
  if public.live_fixture_broadcast(fixture) #>> '{manager,saved,formation}' is distinct from '4-1-2-1-2' then
    raise exception 'Kaydedilen diziliş menajerin kendi panelinde görünmeli.';
  end if;
  for invalid in select value from jsonb_array_elements('["1-9", null, ["4-4-2"], 442]'::jsonb) loop
    begin
      perform public.submit_fixture_intervention(fixture, home, gen_random_uuid(),
        jsonb_build_object('formation', invalid));
      raise exception 'Geçersiz diziliş kabul edildi.';
    exception when raise_exception then
      if sqlerrm <> 'Taktik veya oyuncu değişikliği geçersiz.' then raise; end if;
    end;
  end loop;
end;
$$;

reset role;
do $$
declare
  fixture uuid := current_setting('test.fixture_id')::uuid;
  second_half jsonb := '{"duration":60000,"events":[],"actions":[],"substitutes":[]}';
begin
  if public.save_matchday_segment(fixture, 2::smallint, '{}', '[]', second_half) then
    raise exception 'Devre arası bitmeden ikinci yarı yazıldı.';
  end if;
  update public.fixture_segments set halftime_starts_at = clock_timestamp() - interval '4 minutes'
    where fixture_id = fixture and segment = 1;
  if not public.save_matchday_segment(fixture, 2::smallint, '{}', '[]', second_half) then
    raise exception 'İkinci yarı vakti gelince yazılmalı.';
  end if;
  if public.save_matchday_segment(fixture, 2::smallint, '{}', '[]', second_half) then
    raise exception 'İkinci yarı tekrar yazıldı.';
  end if;
end;
$$;

set local role authenticated;
do $$
begin
  perform public.submit_fixture_intervention(
    current_setting('test.fixture_id')::uuid, current_setting('test.home_id')::uuid, gen_random_uuid(), '{}'
  );
  raise exception 'Devre arası bittikten sonra müdahale kabul edildi.';
exception when raise_exception then
  if sqlerrm <> 'Devre arası müdahale süresi kapalı.' then raise; end if;
end;
$$;

rollback;
