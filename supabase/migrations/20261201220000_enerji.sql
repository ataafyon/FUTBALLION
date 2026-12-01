-- #371: Kesirli enerji ve son hesaplama anı.
alter table public.players
  alter column condition type double precision,
  add column condition_updated_at timestamptz not null default statement_timestamp();

revoke insert (condition_updated_at), update (condition_updated_at)
  on public.players from public, anon, authenticated;
grant select (condition_updated_at) on public.players to authenticated;
grant select (condition_updated_at), update (condition_updated_at) on public.players to service_role;
-- Mevcut oyuncu erişim politikaları enerji zamanına da uygulanır.
alter table public.players enable row level security;

create or replace function public.next_completed_training(cutoff timestamptz)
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
    )
  order by s.starts_at + s.duration * interval '1 minute', s.starts_at, s.id limit 1;
$$;

create or replace function public.apply_training_session(target_session uuid, player_updates jsonb)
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

  if exists (
    select 1 from public.fixtures f where session.club_id in (f.home_club_id, f.away_club_id)
      and f.result is null and f.kickoff_at < session.starts_at + session.duration * interval '1 minute'
  ) then return false; end if;

  update public.players p set attributes = changes.attributes, condition = changes.condition,
    condition_updated_at = greatest(p.condition_updated_at, session.starts_at + session.duration * interval '1 minute'),
    injury = case when changes.injured and coalesce((p.injury->>'matchesRemaining')::integer, 0) = 0
      then '{"matchesRemaining":1}'::jsonb else p.injury end
  from jsonb_to_recordset(player_updates) as changes(
    id uuid, age smallint, previous_attributes jsonb, previous_condition double precision, previous_condition_updated_at timestamptz,
    attributes jsonb, condition double precision, injured boolean
  )
  where p.id = changes.id and p.club_id = session.club_id
    and (cardinality(session.player_ids) = 0 or p.id = any(session.player_ids))
    and p.age = changes.age and p.attributes = changes.previous_attributes and p.condition = changes.previous_condition
    and (changes.previous_condition_updated_at is null
      or p.condition_updated_at = changes.previous_condition_updated_at);
  get diagnostics updated = row_count;
  if updated <> jsonb_array_length(player_updates) or updated <> (
    select count(*) from public.players p where p.club_id = session.club_id
      and (cardinality(session.player_ids) = 0 or p.id = any(session.player_ids))
  ) then raise exception 'Antrenman sırasında kadro değişti. İşlem yeniden denenmeli.'; end if;
  update public.training_sessions set processed_at = clock_timestamp() where id = target_session;
  return true;
end;
$$;

create or replace function public.finish_segmented_matchday(
  target_fixture uuid, match_result jsonb, player_states jsonb
)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  fixture public.fixtures;
  checkpoint jsonb;
  updated integer;
begin
  select * into fixture from public.fixtures where id = target_fixture and result is null for update;
  if not found then return false; end if;

  select s.state into checkpoint from public.fixture_segments s
    where s.fixture_id = target_fixture and s.segment = 2
      and s.published_at + s.duration_ms * interval '1 millisecond' <= statement_timestamp()
  union all
  select s.state from public.legacy_fixture_segments s
    where s.fixture_id = target_fixture and s.segment = 6
      and s.published_at + interval '4 minutes' <= statement_timestamp();
  if not found then return false; end if;

  perform 1 from public.training_schedules where club_id in (fixture.home_club_id, fixture.away_club_id)
    order by club_id for update;
  update public.players p
  set condition = case when p.condition_updated_at = s.previous_condition_updated_at then s.condition
      when s.condition_change is null then s.condition
      else greatest(0, least(100, p.condition + s.condition_change)) end,
    condition_updated_at = greatest(p.condition_updated_at, fixture.kickoff_at),
    injury = case when coalesce((s.injury->>'matchesRemaining')::integer, 0) >=
        coalesce((p.injury->>'matchesRemaining')::integer, 0) then nullif(s.injury, 'null'::jsonb)
      when coalesce(p.injury, 'null'::jsonb) is distinct from coalesce(roster->'injury', 'null'::jsonb)
        then p.injury
      else nullif(s.injury, 'null'::jsonb)
    end,
    suspension_matches = s.suspension_matches, yellow_cards = s.yellow_cards
  from jsonb_to_recordset(player_states) as s(
    id uuid, condition double precision, condition_change double precision, previous_condition_updated_at timestamptz, injury jsonb, suspension_matches smallint, yellow_cards smallint
  ), jsonb_array_elements((checkpoint #> '{home,players}') || (checkpoint #> '{away,players}')) as roster
  where p.id = s.id and roster->>'id' = p.id::text;
  get diagnostics updated = row_count;
  if updated <> jsonb_array_length(player_states) then
    raise exception 'Maçın oyuncu durumları kaydedilemedi.';
  end if;

  update public.fixtures set result = match_result where id = target_fixture;
  return true;
end;
$$;

revoke execute on function public.next_completed_training(timestamptz),
  public.apply_training_session(uuid, jsonb), public.finish_segmented_matchday(uuid, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.next_completed_training(timestamptz),
  public.apply_training_session(uuid, jsonb), public.finish_segmented_matchday(uuid, jsonb, jsonb) to service_role;
