-- Migration uygulanmış ve en az bir insan menajerli fikstürü olan test veritabanında çalıştırılır.
begin;

do $$
declare
  sample public.fixtures%rowtype;
  viewer uuid;
  test_fixture uuid;
begin
  select f.* into strict sample from public.fixtures f
    join public.clubs c on c.id = f.home_club_id
    where c.manager_id is not null limit 1;
  select manager_id into viewer from public.clubs where id = sample.home_club_id;
  perform set_config('request.jwt.claim.sub', viewer::text, true);

  insert into public.fixtures (league_id, season, round, kickoff_at, home_club_id, away_club_id)
    values (sample.league_id, sample.season, sample.round, clock_timestamp(), sample.home_club_id, sample.away_club_id)
    returning id into test_fixture;
  perform set_config('test.fixture_id', test_fixture::text, true);

  insert into public.fixture_segments (fixture_id, segment, state, events, published_at)
    values (test_fixture, 1, '{}', '[]', now() - interval '1 minute'),
           (test_fixture, 2, '{}', '[]', now() + interval '1 hour');
end;
$$;

set local role authenticated;

do $$
declare
  visible smallint[];
begin
  select array_agg(segment order by segment) into visible
    from public.fixture_segments where fixture_id = current_setting('test.fixture_id')::uuid;
  if visible is distinct from array[1]::smallint[] then
    raise exception 'Üye yalnız yayımlanan parçayı görmeli. Görünen parçalar: %', visible;
  end if;
  if has_column_privilege(current_user, 'public.fixture_segments', 'state', 'SELECT') then
    raise exception 'Devam durumu üye rolüne açık.';
  end if;
end;
$$;

rollback;
