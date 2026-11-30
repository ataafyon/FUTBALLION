begin;

create table public.training_schedules (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null unique references public.clubs on delete cascade,
  weekdays integer[] not null default array[1,2,3,4,5,6,7],
  start_minute integer check (start_minute between 0 and 1425 and start_minute % 15 = 0),
  duration integer not null default 90 check (duration in (60,90,120)),
  player_ids uuid[] not null default '{}',
  intensity text not null default 'medium' check (intensity in ('low','medium','high')),
  focus text not null default 'attack' check (focus in ('attack','defense','physical','mental','goalkeeping')),
  revised_at timestamptz not null default '-infinity',
  next_day date not null default (now() at time zone 'Europe/Istanbul')::date
);

create table public.training_sessions (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs on delete cascade,
  starts_at timestamptz not null,
  duration integer not null check (duration in (60,90,120)),
  player_ids uuid[] not null,
  intensity text not null check (intensity in ('low','medium','high')),
  focus text not null check (focus in ('attack','defense','physical','mental','goalkeeping')),
  schedule_id uuid references public.training_schedules on delete cascade,
  schedule_day date,
  cancelled boolean not null default false,
  overridden boolean not null default false,
  valid_from timestamptz not null default clock_timestamp(),
  processed_at timestamptz,
  unique (schedule_id, schedule_day)
);
create index training_session_club_time on public.training_sessions (club_id, starts_at);
create index training_session_pending on public.training_sessions (starts_at) where processed_at is null and not cancelled;

alter table public.training_schedules enable row level security;
alter table public.training_sessions enable row level security;
revoke all on public.training_schedules, public.training_sessions from public, anon, authenticated;
grant select (id, club_id, weekdays, start_minute, duration, player_ids, intensity, focus)
  on public.training_schedules to authenticated;
grant select (id, club_id, starts_at, duration, player_ids, intensity, focus, schedule_id, cancelled)
  on public.training_sessions to authenticated;
create policy training_schedule_owner on public.training_schedules for select to authenticated
  using (public.is_club_manager(club_id));
create policy training_session_owner on public.training_sessions for select to authenticated
  using (public.is_club_manager(club_id) and not cancelled);

-- Zamanlayıcı gecikse bile maçın başlama anındaki program kullanılır.
create table public.training_session_history (
  club_id uuid not null references public.clubs on delete cascade,
  starts_at timestamptz not null,
  duration integer not null,
  player_ids uuid[] not null,
  valid_during tstzrange not null
);
create index training_history_club_time on public.training_session_history (club_id, starts_at);
alter table public.training_session_history enable row level security;
revoke all on public.training_session_history from public, anon, authenticated;

create function public.record_training_session_version()
returns trigger language plpgsql set search_path = ''
as $$
declare
  changed_at timestamptz := clock_timestamp();
begin
  if not old.cancelled and exists (select 1 from public.clubs where id = old.club_id) then
    insert into public.training_session_history values
      (old.club_id, old.starts_at, old.duration, old.player_ids, tstzrange(old.valid_from, changed_at, '[)'));
  end if;
  if tg_op = 'DELETE' then return old; end if;
  new.valid_from := changed_at;
  return new;
end;
$$;
create trigger training_session_version before update of starts_at, duration, player_ids, cancelled or delete
  on public.training_sessions for each row execute function public.record_training_session_version();

insert into public.training_schedules (club_id) select id from public.clubs;

create function public.assign_club_training_schedule()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  changed_at timestamptz := clock_timestamp();
begin
  if tg_op = 'INSERT' then
    insert into public.training_schedules (club_id, revised_at) values (new.id, changed_at);
  elsif new.manager_id is null and old.manager_id is not null then
    update public.training_schedules set weekdays = array[1,2,3,4,5,6,7], start_minute = null,
      duration = 90, player_ids = '{}', intensity = 'medium', focus = 'attack', revised_at = changed_at
      where club_id = new.id;
    delete from public.training_sessions where club_id = new.id and starts_at > changed_at + interval '15 minutes';
  end if;
  return new;
end;
$$;
create trigger club_training_schedule after insert or update of manager_id on public.clubs
  for each row execute function public.assign_club_training_schedule();

-- Maç sonucu yayımlanana kadar kadro dışı kalan oyuncular gizli kalır.
create table public.fixture_training_absences (
  fixture_id uuid primary key references public.fixtures on delete cascade,
  players jsonb not null
);
alter table public.fixture_training_absences enable row level security;
revoke all on public.fixture_training_absences from public, anon, authenticated;

create function public.training_overlaps(starts timestamptz, duration integer, kickoff timestamptz)
returns boolean language sql immutable set search_path = ''
as $$
  select starts < kickoff + interval '24 minutes'
    and starts + duration * interval '1 minute' > kickoff - interval '30 minutes';
$$;

create function public.seed_training_day(target public.training_schedules, day date, earliest timestamptz)
returns void language plpgsql set search_path = ''
as $$
declare
  session_start timestamptz;
  midnight timestamptz := day::timestamp at time zone 'Europe/Istanbul';
begin
  if exists (select 1 from public.training_sessions where schedule_id = target.id and schedule_day = day) then return; end if;
  if not (extract(isodow from day)::integer = any(target.weekdays)) then return; end if;
  if target.start_minute is null then
    select candidate.slot into session_start
    from generate_series(0, 95) as step
    cross join lateral (select midnight + ((300 + step * 15) % 1440) * interval '1 minute' as slot) candidate
    where not exists (
      select 1 from public.fixtures f
      where target.club_id in (f.home_club_id, f.away_club_id)
        and f.kickoff_at between midnight - interval '24 minutes' and midnight + interval '26 hours'
        and public.training_overlaps(candidate.slot, target.duration, f.kickoff_at)
    )
    order by step limit 1;
  else
    session_start := midnight + target.start_minute * interval '1 minute';
  end if;

  if session_start is null or session_start < greatest(earliest, target.revised_at) then return; end if;
  if (select count(*) from public.training_sessions
      where club_id = target.club_id and starts_at >= midnight
        and starts_at < midnight + interval '24 hours' and not cancelled) >= 2 then
    raise exception 'Günde en fazla iki seans planlanabilir.';
  end if;
  insert into public.training_sessions
    (club_id, starts_at, duration, player_ids, intensity, focus, schedule_id, schedule_day, valid_from)
    values (target.club_id, session_start, target.duration, target.player_ids, target.intensity,
      target.focus, target.id, day, target.revised_at - interval '15 minutes')
    on conflict (schedule_id, schedule_day) do nothing;
end;
$$;

create function public.training_calendar(target_club uuid, week_start date)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  schedule public.training_schedules;
begin
  if not coalesce(public.is_club_manager(target_club), false) then raise exception 'Kulüp bulunamadı.'; end if;
  if week_start is null or not isfinite(week_start) then
    raise exception 'Takvim tarihi geçersiz.';
  end if;
  insert into public.training_schedules (club_id) values (target_club) on conflict (club_id) do nothing;
  select * into schedule from public.training_schedules where club_id = target_club for update;
  for offset_days in 0..6 loop
    if week_start + offset_days >= schedule.next_day then
      perform public.seed_training_day(schedule, week_start + offset_days, '-infinity');
    end if;
  end loop;
end;
$$;

create function public.validate_training_players(target_club uuid, selected uuid[])
returns void language plpgsql set search_path = ''
as $$
begin
  if selected is null or cardinality(selected) <>
    (select count(*) from public.players where club_id = target_club and id = any(selected)) then
    raise exception 'Seçilen oyuncular kulübe ait olmalıdır.';
  end if;
end;
$$;

create function public.save_training_session(
  target_club uuid, target_session uuid, session_start timestamptz, session_duration integer,
  selected uuid[], session_intensity text, session_focus text, delete_session boolean default false
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  schedule public.training_schedules;
  existing public.training_sessions;
  local_start timestamp;
  day date;
  locked_until timestamptz;
begin
  if not coalesce(public.is_club_manager(target_club), false) then raise exception 'Kulüp bulunamadı.'; end if;
  insert into public.training_schedules (club_id) values (target_club) on conflict (club_id) do nothing;
  select * into schedule from public.training_schedules where club_id = target_club for update;
  locked_until := clock_timestamp() + interval '15 minutes';
  if target_session is not null then
    select * into existing from public.training_sessions where id = target_session
      and club_id = target_club and not cancelled for update;
    if not found then raise exception 'Seans bulunamadı.'; end if;
    if existing.starts_at <= locked_until then raise exception 'Seans düzenlemeye kapalı.'; end if;
    if delete_session then
      update public.training_sessions set cancelled = true where id = target_session;
      return;
    end if;
  elsif delete_session then
    raise exception 'Seans bulunamadı.';
  end if;
  local_start := session_start at time zone 'Europe/Istanbul';
  day := local_start::date;
  if session_start is null or not isfinite(session_start) or session_start <= clock_timestamp()
    or (target_session is not null and session_start <= locked_until)
    or date_trunc('minute', local_start) <> local_start or extract(minute from local_start)::integer % 15 <> 0 then
    raise exception 'Gelecekte, 15 dakikalık adımlara uygun bir saat seçin.';
  end if;
  perform public.validate_training_players(target_club, selected);
  perform public.seed_training_day(schedule, day, '-infinity');
  if (select count(*) from public.training_sessions s where s.club_id = target_club and not s.cancelled
    and s.id is distinct from target_session and (s.starts_at at time zone 'Europe/Istanbul')::date = day) >= 2 then
    raise exception 'Günde en fazla iki seans planlanabilir.';
  end if;
  if target_session is null then
    insert into public.training_sessions (club_id, starts_at, duration, player_ids, intensity, focus)
      values (target_club, session_start, session_duration, selected, session_intensity, session_focus);
  else
    update public.training_sessions set starts_at = session_start, duration = session_duration, player_ids = selected,
      intensity = session_intensity, focus = session_focus, overridden = true where id = target_session;
  end if;
end;
$$;

create function public.save_training_schedule(
  target_club uuid, selected_days integer[], start_minute integer, session_duration integer,
  selected uuid[], session_intensity text, session_focus text
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  schedule public.training_schedules;
  day date;
  locked_until timestamptz;
begin
  if not coalesce(public.is_club_manager(target_club), false) then raise exception 'Kulüp bulunamadı.'; end if;
  if selected_days is null or exists (select 1 from unnest(selected_days) as d where d is null or d not between 1 and 7)
    then raise exception 'Haftanın günleri geçersiz.'; end if;
  if start_minute is null then raise exception 'Başlangıç saati gerekli.'; end if;
  insert into public.training_schedules (club_id) values (target_club) on conflict (club_id) do nothing;
  select * into schedule from public.training_schedules where club_id = target_club for update;
  locked_until := clock_timestamp() + interval '15 minutes';
  perform public.validate_training_players(target_club, selected);
  -- Bugünün kilitli seansı, henüz takvim açılmamış olsa da korunur.
  day := schedule.next_day;
  while day <= (locked_until at time zone 'Europe/Istanbul')::date loop
    perform public.seed_training_day(schedule, day, '-infinity');
    day := day + 1;
  end loop;
  delete from public.training_sessions s where s.schedule_id = schedule.id and s.starts_at > locked_until
    and not s.cancelled and not s.overridden;
  update public.training_schedules set weekdays = selected_days, start_minute = save_training_schedule.start_minute,
    duration = session_duration, player_ids = selected, intensity = session_intensity, focus = session_focus,
    revised_at = locked_until
    where id = schedule.id returning * into schedule;
  for day in
    select (locked_until at time zone 'Europe/Istanbul')::date + offset_days from generate_series(0, 7) as offset_days
    union
    select (s.starts_at at time zone 'Europe/Istanbul')::date from public.training_sessions s
      where s.club_id = target_club and s.starts_at > locked_until and not s.cancelled
  loop
    perform public.seed_training_day(schedule, day, locked_until);
  end loop;
end;
$$;

create function public.materialize_due_training(cutoff timestamptz)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  schedule public.training_schedules;
  day date;
  through_day date := (least(cutoff, now()) at time zone 'Europe/Istanbul')::date;
begin
  insert into public.training_schedules (club_id) select id from public.clubs
    on conflict (club_id) do nothing;
  for schedule in select * from public.training_schedules where next_day <= through_day order by club_id for update loop
    day := schedule.next_day;
    while day <= through_day loop
      perform public.seed_training_day(schedule, day, '-infinity');
      day := day + 1;
    end loop;
    update public.training_schedules set next_day = day where id = schedule.id;
  end loop;
end;
$$;

create function public.next_completed_training(cutoff timestamptz)
returns table (id uuid, club_id uuid, duration integer, player_ids uuid[], intensity text, focus text, second boolean)
language sql security definer set search_path = ''
as $$
  select s.id, s.club_id, s.duration, s.player_ids, s.intensity, s.focus, exists (
    select 1 from public.training_sessions earlier where earlier.club_id = s.club_id and not earlier.cancelled
      and (earlier.starts_at at time zone 'Europe/Istanbul')::date = (s.starts_at at time zone 'Europe/Istanbul')::date
      and (earlier.starts_at, earlier.id) < (s.starts_at, s.id)
  )
  from public.training_sessions s
  where not s.cancelled and s.processed_at is null
    and s.starts_at + s.duration * interval '1 minute' <= least(cutoff, now())
    and not exists (
      select 1 from public.fixtures f where s.club_id in (f.home_club_id, f.away_club_id) and f.result is null
        and f.kickoff_at < s.starts_at + s.duration * interval '1 minute'
        and not exists (select 1 from public.fixture_segments part where part.fixture_id = f.id and part.segment = 1)
    )
  order by s.starts_at + s.duration * interval '1 minute', s.starts_at, s.id limit 1;
$$;

create function public.apply_training_session(target_session uuid, player_updates jsonb)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  session public.training_sessions;
  updated integer;
begin
  select * into session from public.training_sessions where id = target_session;
  if not found then return false; end if;
  perform 1 from public.training_schedules where club_id = session.club_id for update;
  select * into session from public.training_sessions where id = target_session for update;
  if not found or session.cancelled or session.processed_at is not null
    or session.starts_at + session.duration * interval '1 minute' > clock_timestamp() then return false; end if;

  update public.players p set attributes = changes.attributes, condition = changes.condition,
    injury = case when changes.injured and coalesce((p.injury->>'matchesRemaining')::integer, 0) = 0
      then '{"matchesRemaining":1}'::jsonb else p.injury end
  from jsonb_to_recordset(player_updates) as changes(
    id uuid, age smallint, previous_attributes jsonb, previous_condition smallint,
    attributes jsonb, condition smallint, injured boolean
  )
  where p.id = changes.id and p.club_id = session.club_id
    and (cardinality(session.player_ids) = 0 or p.id = any(session.player_ids))
    and p.age = changes.age and p.attributes = changes.previous_attributes and p.condition = changes.previous_condition;
  get diagnostics updated = row_count;
  if updated <> jsonb_array_length(player_updates) or updated <> (
    select count(*) from public.players p where p.club_id = session.club_id
      and (cardinality(session.player_ids) = 0 or p.id = any(session.player_ids))
  ) then raise exception 'Antrenman sırasında kadro değişti. İşlem yeniden denenmeli.'; end if;
  update public.training_sessions set processed_at = clock_timestamp() where id = target_session;
  return true;
end;
$$;

create function public.lock_fixture_training(target_fixture uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  fixture public.fixtures;
  absences jsonb;
  schedule public.training_schedules;
  day date;
begin
  select * into fixture from public.fixtures where id = target_fixture and kickoff_at <= now() for update;
  if not found then raise exception 'Maç henüz başlamadı.'; end if;
  select players into absences from public.fixture_training_absences where fixture_id = fixture.id;
  if found then return absences; end if;
  day := (fixture.kickoff_at at time zone 'Europe/Istanbul')::date;
  for schedule in select * from public.training_schedules where club_id in (fixture.home_club_id, fixture.away_club_id)
    order by club_id for update loop
    perform public.seed_training_day(schedule, day + 1, '-infinity');
  end loop;
  select coalesce(jsonb_object_agg(p.id, p.first_name || ' ' || p.last_name), '{}'::jsonb) into absences
  from public.players p
  where p.club_id in (fixture.home_club_id, fixture.away_club_id) and exists (
    select 1 from (
      select club_id, starts_at, duration, player_ids from public.training_sessions
        where not cancelled and valid_from <= fixture.kickoff_at
      union all
      select club_id, starts_at, duration, player_ids from public.training_session_history
        where valid_during @> fixture.kickoff_at
    ) s where s.club_id = p.club_id
      and s.starts_at > fixture.kickoff_at - interval '150 minutes'
      and s.starts_at < fixture.kickoff_at + interval '24 minutes'
      and public.training_overlaps(s.starts_at, s.duration, fixture.kickoff_at)
      and (cardinality(s.player_ids) = 0 or p.id = any(s.player_ids))
  );
  insert into public.fixture_training_absences (fixture_id, players) values (fixture.id, absences);
  return absences;
end;
$$;

-- Maç sırasında işlenen seansın kondisyon ve sakatlık etkisi korunur.
create or replace function public.finish_segmented_matchday(
  target_fixture uuid, match_result jsonb, player_states jsonb
)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  fixture public.fixtures;
  final_segment public.fixture_segments;
  updated integer;
begin
  select * into fixture from public.fixtures where id = target_fixture and result is null for update;
  if not found then return false; end if;
  select * into final_segment from public.fixture_segments
    where fixture_id = target_fixture and segment = 6
      and published_at + interval '4 minutes' <= statement_timestamp();
  if not found then return false; end if;

  perform 1 from public.training_schedules where club_id in (fixture.home_club_id, fixture.away_club_id)
    order by club_id for update;
  update public.players p
  set condition = case when s.condition_change is null then s.condition
      else greatest(0, least(100, p.condition + s.condition_change)) end,
    injury = case when coalesce((s.injury->>'matchesRemaining')::integer, 0) >=
        coalesce((p.injury->>'matchesRemaining')::integer, 0) then nullif(s.injury, 'null'::jsonb)
      when coalesce(p.injury, 'null'::jsonb) is distinct from coalesce(roster->'injury', 'null'::jsonb)
        then p.injury
      else nullif(s.injury, 'null'::jsonb)
    end,
    suspension_matches = s.suspension_matches, yellow_cards = s.yellow_cards
  from jsonb_to_recordset(player_states) as s(
    id uuid, condition smallint, condition_change smallint, injury jsonb, suspension_matches smallint, yellow_cards smallint
  ), jsonb_array_elements((final_segment.state #> '{home,players}') || (final_segment.state #> '{away,players}')) as roster
  where p.id = s.id and roster->>'id' = p.id::text;
  get diagnostics updated = row_count;
  if updated <> jsonb_array_length(player_states) then
    raise exception 'Maçın oyuncu durumları kaydedilemedi.';
  end if;
  update public.fixtures set result = match_result where id = target_fixture;
  return true;
end;
$$;

-- Kullanıcı yalnızca kendi takvimini okuyabilir veya doğrulanan RPC'lerle değiştirebilir.
revoke execute on function public.record_training_session_version(), public.assign_club_training_schedule(),
  public.training_overlaps(timestamptz, integer, timestamptz),
  public.seed_training_day(public.training_schedules, date, timestamptz),
  public.validate_training_players(uuid, uuid[]),
  public.training_calendar(uuid, date),
  public.save_training_session(uuid, uuid, timestamptz, integer, uuid[], text, text, boolean),
  public.save_training_schedule(uuid, integer[], integer, integer, uuid[], text, text),
  public.materialize_due_training(timestamptz), public.next_completed_training(timestamptz),
  public.apply_training_session(uuid, jsonb), public.lock_fixture_training(uuid)
  from public, anon, authenticated;
grant execute on function public.training_calendar(uuid, date),
  public.save_training_session(uuid, uuid, timestamptz, integer, uuid[], text, text, boolean),
  public.save_training_schedule(uuid, integer[], integer, integer, uuid[], text, text) to authenticated;
grant execute on function public.materialize_due_training(timestamptz), public.next_completed_training(timestamptz),
  public.apply_training_session(uuid, jsonb), public.lock_fixture_training(uuid) to service_role;
revoke execute on function public.apply_matchday_training(uuid, uuid, jsonb) from service_role;

commit;
