-- Migration uygulanmış yerel Supabase üzerinde psql -v ON_ERROR_STOP=1 ile çalıştırılır.
begin;

-- GEL-15: yeni üye geçerli kullanıcı adıyla eklenir ve korunan RPC'ler için onaylanır.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-000000000370', 'test370@uye.futballion.invalid', '{"username":"test370"}');
update public.profiles set approval_status = 'approved' where id = '00000000-0000-4000-8000-000000000370';
insert into public.worlds (id, name, invite_code) values ('00000000-0000-4000-8000-000000000371', 'Seans Testi', 'TST370');
insert into public.leagues (id, world_id, tier, name) values
  ('00000000-0000-4000-8000-000000000372', '00000000-0000-4000-8000-000000000371', 1, 'Deneme Ligi');
insert into public.clubs (id, world_id, league_id, name, short_name, crest, kits, facilities, manager_id) values
  ('00000000-0000-4000-8000-000000000373', '00000000-0000-4000-8000-000000000371',
    '00000000-0000-4000-8000-000000000372', 'Gölge Birlik', 'GBK', '{}', '{}', '{}',
    '00000000-0000-4000-8000-000000000370'),
  ('00000000-0000-4000-8000-000000000374', '00000000-0000-4000-8000-000000000371',
    '00000000-0000-4000-8000-000000000372', 'Çınar Birlik', 'CBK', '{}', '{}', '{}', null);

insert into public.training_sessions (id, club_id, starts_at, duration, player_ids, intensity, focus) values
  ('00000000-0000-4000-8000-000000000375', '00000000-0000-4000-8000-000000000373',
    now() + interval '10 minutes', 90, '{}', 'medium', 'attack'),
  ('00000000-0000-4000-8000-000000000376', '00000000-0000-4000-8000-000000000374',
    now() + interval '1 day', 90, '{}', 'medium', 'attack');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000370', true);

do $$
declare
  own uuid := '00000000-0000-4000-8000-000000000373';
  rival uuid := '00000000-0000-4000-8000-000000000374';
  locked uuid := '00000000-0000-4000-8000-000000000375';
  rival_session uuid := '00000000-0000-4000-8000-000000000376';
  future_start timestamptz := (((now() at time zone 'Europe/Istanbul')::date + 2) + time '14:00') at time zone 'Europe/Istanbul';
begin
  if exists (select id from public.training_sessions where club_id = rival) then
    raise exception 'Rakibin seansı göründü.';
  end if;

  begin
    perform public.save_training_session(own, null, future_start - interval '4 days', 90, '{}', 'medium', 'attack');
    raise exception 'Geçmişe seans eklendi.' using errcode = 'XX000';
  exception when raise_exception then
    if sqlerrm <> 'Gelecekte, 15 dakikalık adımlara uygun bir saat seçin.' then raise; end if;
  end;
  begin
    perform public.save_training_session(own, locked, future_start, 90, '{}', 'medium', 'attack');
    raise exception 'Kilitli seans düzenlendi.' using errcode = 'XX000';
  exception when raise_exception then
    if sqlerrm <> 'Seans düzenlemeye kapalı.' then raise; end if;
  end;
  begin
    perform public.save_training_session(own, locked, null, 90, '{}', 'medium', 'attack', true);
    raise exception 'Kilitli seans silindi.' using errcode = 'XX000';
  exception when raise_exception then
    if sqlerrm <> 'Seans düzenlemeye kapalı.' then raise; end if;
  end;
  begin
    perform public.save_training_session(own, rival_session, future_start, 90, '{}', 'medium', 'attack');
    raise exception 'Rakibin seansı düzenlendi.' using errcode = 'XX000';
  exception when raise_exception then
    if sqlerrm <> 'Seans bulunamadı.' then raise; end if;
  end;
  begin
    perform public.save_training_session(rival, null, future_start, 90, '{}', 'medium', 'attack');
    raise exception 'Rakibe seans eklendi.' using errcode = 'XX000';
  exception when raise_exception then
    if sqlerrm <> 'Kulüp bulunamadı.' then raise; end if;
  end;
  perform public.save_training_session(own, null, future_start, 90, '{}', 'medium', 'attack');
  begin
    perform public.save_training_session(own, null, future_start + interval '2 hours', 90, '{}', 'medium', 'attack');
    raise exception 'Üçüncü seans eklendi.' using errcode = 'XX000';
  exception when raise_exception then
    if sqlerrm <> 'Günde en fazla iki seans planlanabilir.' then raise; end if;
  end;
end;
$$;

reset role;

do $$
declare
  own uuid := '00000000-0000-4000-8000-000000000373';
  rival uuid := '00000000-0000-4000-8000-000000000374';
  league uuid := '00000000-0000-4000-8000-000000000372';
  day date := (now() at time zone 'Europe/Istanbul')::date + 3;
  kickoff timestamptz := (day + time '05:30') at time zone 'Europe/Istanbul';
  session_id uuid;
  default_start timestamptz;
  schedule public.training_schedules;
begin
  insert into public.fixtures (league_id, season, round, kickoff_at, home_club_id, away_club_id, seed)
    values (league, 1, 1, kickoff, own, rival, 370);
  select * into schedule from public.training_schedules where club_id = own;
  perform public.seed_training_day(schedule, day, '-infinity');
  select starts_at into strict default_start from public.training_sessions where schedule_id = schedule.id and schedule_day = day;
  if default_start <> ((day + time '06:00') at time zone 'Europe/Istanbul') then
    raise exception 'Varsayılan şablon, maç aralığına göre doğru saati seçmedi.';
  end if;

  insert into public.training_sessions (club_id, starts_at, duration, player_ids, intensity, focus)
    values (own, now() - interval '2 hours', 90, '{}', 'medium', 'attack') returning id into session_id;
  if not public.apply_training_session(session_id, '[]') then raise exception 'Biten seans işlenmedi.'; end if;
  if public.apply_training_session(session_id, '[]') then raise exception 'Seans iki kez işlendi.'; end if;
end;
$$;

rollback;
