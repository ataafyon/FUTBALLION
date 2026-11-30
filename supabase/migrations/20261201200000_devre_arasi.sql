begin;

alter table public.fixture_segments rename to legacy_fixture_segments;
alter table public.fixture_interventions rename to legacy_fixture_interventions;
revoke all on public.legacy_fixture_segments, public.legacy_fixture_interventions from public, anon, authenticated;
revoke select (fixture_id, segment, events, published_at) on public.legacy_fixture_segments from public, anon, authenticated;
drop policy published_segments_for_members on public.legacy_fixture_segments;

create table public.fixture_segments (
  fixture_id uuid not null references public.fixtures(id) on delete cascade,
  segment smallint not null check (segment between 1 and 2),
  state jsonb not null,
  broadcast jsonb not null,
  published_at timestamptz not null,
  duration_ms integer not null check (duration_ms > 0),
  halftime_starts_at timestamptz,
  constraint fixture_halves_pk primary key (fixture_id, segment)
);
create table public.fixture_interventions (
  id bigint generated always as identity (sequence name public.halftime_intervention_id_seq),
  fixture_id uuid not null references public.fixtures(id) on delete cascade,
  club_id uuid not null references public.clubs(id) on delete cascade,
  request_id uuid not null,
  segment smallint not null check (segment = 2),
  intervention jsonb not null,
  constraint halftime_request_unique unique (fixture_id, club_id, request_id),
  constraint halftime_intervention_pk primary key (id)
);

alter table public.fixture_segments enable row level security;
alter table public.fixture_interventions enable row level security;
revoke all on public.fixture_segments, public.fixture_interventions from public, anon, authenticated;
grant select on public.fixture_segments to service_role;

create function public.half_time_break() returns interval language sql immutable
set search_path = '' as $$ select interval '3 minutes' $$;
revoke execute on function public.half_time_break() from public, anon, authenticated;

create or replace function public.submit_fixture_intervention(
  target_fixture uuid, target_club uuid, request_token uuid, intervention jsonb
)
returns smallint language plpgsql security definer set search_path = ''
as $$
declare
  fixture public.fixtures%rowtype;
  latest public.fixture_segments%rowtype;
  squad jsonb;
  now_at timestamptz;
  tactics jsonb := intervention->'instructions';
  swaps jsonb := coalesce(intervention->'substitutions', '[]'::jsonb);
  target smallint;
begin
  select * into fixture from public.fixtures where id = target_fixture for update;
  if not found or not public.is_approved() or target_club is null or target_club not in (fixture.home_club_id, fixture.away_club_id)
    or not exists (select 1 from public.clubs where id = target_club and manager_id = (select auth.uid())) then
    raise exception 'Bu takım için müdahale yetkiniz yok.' using errcode = '42501';
  end if;

  now_at := clock_timestamp();
  select * into latest from public.fixture_segments s where s.fixture_id = target_fixture and s.segment = 1;
  if latest.halftime_starts_at is null or now_at < latest.halftime_starts_at
    or now_at >= latest.halftime_starts_at + public.half_time_break()
    or fixture.result is not null then
    raise exception 'Devre arası müdahale süresi kapalı.';
  end if;

  select i.segment into target from public.fixture_interventions i
    where i.fixture_id = target_fixture and i.club_id = target_club and i.request_id = request_token;
  if found then return target; end if;

  if request_token is null or jsonb_typeof(intervention) is distinct from 'object'
    or pg_column_size(intervention) > 4096
    or jsonb_typeof(swaps) <> 'array' then
    raise exception 'Müdahale bilgileri geçersiz.';
  end if;
  if (tactics is not null and not coalesce(
      jsonb_typeof(tactics) = 'object'
      and tactics->>'style' in ('attacking', 'balanced', 'defensive')
      and tactics->>'pressing' in ('low', 'medium', 'high')
      and tactics->>'tempo' in ('low', 'medium', 'high')
      and tactics->>'defensiveLine' in ('low', 'medium', 'high')
      and tactics->>'passing' in ('short', 'mixed', 'long'), false))
    or jsonb_array_length(swaps) > 5
    or exists (select 1 from jsonb_array_elements(swaps) s
      where jsonb_typeof(s->'outgoingId') is distinct from 'string'
         or jsonb_typeof(s->'incomingId') is distinct from 'string') then
    raise exception 'Taktik veya oyuncu değişikliği geçersiz.';
  end if;

  target := 2;
  squad := latest.state->'state'->(case when target_club = fixture.home_club_id then 'homeState' else 'awayState' end);
  if jsonb_array_length(swaps) > 5 - (squad->>'changes')::integer
    or (select count(distinct s->>'outgoingId') <> count(*) or count(distinct s->>'incomingId') <> count(*)
        from jsonb_array_elements(swaps) s)
    or exists (
      select 1 from jsonb_array_elements(swaps) s
      where not exists (
        select 1 from jsonb_array_elements(squad->'lineup') outgoing,
          jsonb_array_elements(squad->'bench') incoming
        where outgoing->>'id' = s->>'outgoingId' and incoming->>'id' = s->>'incomingId'
          and ((outgoing->>'slotRole' = 'GK') = (incoming->>'position' = 'GK'))
      )
    ) then
    raise exception 'Oyuncu değişikliği kadroya veya kalan haklara uygun değil.';
  end if;

  insert into public.fixture_interventions (fixture_id, club_id, request_id, segment, intervention)
    values (target_fixture, target_club, request_token, target,
      jsonb_strip_nulls(jsonb_build_object('instructions', tactics, 'substitutions', swaps)));
  return target;
end;
$$;

drop function public.next_due_matchday_segment(timestamptz);
create function public.next_due_matchday_segment(cutoff timestamptz, target_fixture uuid default null)
returns table (
  id uuid, league_id uuid, season integer, round integer, kickoff_at timestamptz,
  home_club_id uuid, away_club_id uuid, seed bigint, result jsonb, previous jsonb,
  home_change jsonb, away_change jsonb, two_halves boolean
)
language plpgsql security definer set search_path = ''
as $$
declare
  fixture public.fixtures%rowtype;
  last_part record;
  due_by timestamptz := case when target_fixture is null then least(cutoff, statement_timestamp())
    else statement_timestamp() end;
begin
  select f.* into fixture from public.fixtures f
    left join lateral (
      select s.segment, false as legacy, case when s.segment = 1
        then s.halftime_starts_at + public.half_time_break()
        else s.published_at + s.duration_ms * interval '1 millisecond' end as due
      from public.fixture_segments s where s.fixture_id = f.id
      union all
      select s.segment, true, s.published_at + interval '4 minutes'
      from public.legacy_fixture_segments s where s.fixture_id = f.id
      order by segment desc limit 1
    ) last_segment on true
    where f.result is null and coalesce(last_segment.due, f.kickoff_at) <= due_by
      and (target_fixture is null or (f.id = target_fixture and not last_segment.legacy))
      and not exists (
        select 1 from public.fixtures earlier
        where earlier.result is null and (earlier.kickoff_at, earlier.id) < (f.kickoff_at, f.id)
          and (earlier.home_club_id in (f.home_club_id, f.away_club_id)
            or earlier.away_club_id in (f.home_club_id, f.away_club_id))
      )
    order by f.kickoff_at, f.id limit 1 for update of f skip locked;
  if not found then return; end if;

  select s.segment, s.state, false as legacy, case when s.segment = 1
      then s.halftime_starts_at + public.half_time_break()
      else s.published_at + s.duration_ms * interval '1 millisecond' end as due
    into last_part from public.fixture_segments s where s.fixture_id = fixture.id
    union all
    select s.segment, s.state, true, s.published_at + interval '4 minutes'
      from public.legacy_fixture_segments s where s.fixture_id = fixture.id
    order by segment desc limit 1;
  if coalesce(last_part.due, fixture.kickoff_at) > due_by then return; end if;

  if fixture.seed is null then
    perform 1 from public.clubs c where c.id in (fixture.home_club_id, fixture.away_club_id)
      order by c.id for no key update;
    update public.fixtures f set seed = ('x' || left(gen_random_uuid()::text, 8))::bit(32)::bigint
      where f.id = fixture.id returning f.* into fixture;
  end if;

  return query select fixture.id, fixture.league_id, fixture.season::integer, fixture.round::integer,
    fixture.kickoff_at, fixture.home_club_id, fixture.away_club_id, fixture.seed, fixture.result, last_part.state,
    (select i.intervention from (
        select t.id, t.club_id, t.segment, t.intervention from public.fixture_interventions t where t.fixture_id = fixture.id and not last_part.legacy
        union all
        select t.id, t.club_id, t.segment, t.intervention from public.legacy_fixture_interventions t where t.fixture_id = fixture.id and last_part.legacy
      ) i where i.club_id = fixture.home_club_id and i.segment = last_part.segment + 1 order by i.id desc limit 1),
    (select i.intervention from (
        select t.id, t.club_id, t.segment, t.intervention from public.fixture_interventions t where t.fixture_id = fixture.id and not last_part.legacy
        union all
        select t.id, t.club_id, t.segment, t.intervention from public.legacy_fixture_interventions t where t.fixture_id = fixture.id and last_part.legacy
      ) i where i.club_id = fixture.away_club_id and i.segment = last_part.segment + 1 order by i.id desc limit 1),
    not coalesce(last_part.legacy, false);
end;
$$;

create or replace function public.save_matchday_segment(
  target_fixture uuid, target_segment smallint, segment_state jsonb, segment_events jsonb
)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  kickoff timestamptz;
  latest public.legacy_fixture_segments%rowtype;
begin
  select kickoff_at into kickoff from public.fixtures
    where id = target_fixture and result is null for update;
  if not found or exists (select 1 from public.fixture_segments where fixture_id = target_fixture)
    or not exists (select 1 from public.legacy_fixture_segments where fixture_id = target_fixture)
    then return false; end if;

  select * into latest from public.legacy_fixture_segments s where s.fixture_id = target_fixture
    order by s.segment desc limit 1;
  if target_segment <> coalesce(latest.segment, 0) + 1
    or coalesce(latest.published_at + interval '4 minutes', kickoff) > clock_timestamp() then
    return false;
  end if;

  insert into public.legacy_fixture_segments (fixture_id, segment, state, events)
    values (target_fixture, target_segment, segment_state, segment_events);
  return true;
end;
$$;

create function public.save_matchday_segment(
  target_fixture uuid, target_segment smallint, segment_state jsonb, segment_events jsonb, broadcast jsonb
)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  kickoff timestamptz;
  latest public.fixture_segments%rowtype;
  starts timestamptz;
  duration integer := (broadcast->>'duration')::integer;
begin
  select kickoff_at into kickoff from public.fixtures
    where id = target_fixture and result is null for update;
  if not found or exists (select 1 from public.legacy_fixture_segments where fixture_id = target_fixture) then
    return false;
  end if;
  select * into latest from public.fixture_segments s where s.fixture_id = target_fixture
    order by s.segment desc limit 1;
  starts := clock_timestamp();
  if target_segment not between 1 and 2 or target_segment <> coalesce(latest.segment, 0) + 1
    or coalesce(latest.halftime_starts_at + public.half_time_break(), kickoff) > starts then
    return false;
  end if;

  -- Her olayın ve görsel eylemin erişim anı yayın saatinden hesaplanır.
  broadcast := broadcast || jsonb_build_object(
    'events', (select coalesce(jsonb_agg(item || jsonb_build_object('reveal_at',
      starts + (item->>'offset')::double precision * interval '1 millisecond') order by ordering), '[]'::jsonb)
      from jsonb_array_elements(broadcast->'events') with ordinality as e(item, ordering)),
    'substitutes', (select coalesce(jsonb_agg(item || jsonb_build_object('reveal_at',
      starts + (item->>'offset')::double precision * interval '1 millisecond') order by ordering), '[]'::jsonb)
      from jsonb_array_elements(broadcast->'substitutes') with ordinality as p(item, ordering)),
    'actions', (select coalesce(jsonb_agg(item || jsonb_build_object('reveal_at',
      starts + (item->>'t')::double precision * interval '1 millisecond') order by ordering), '[]'::jsonb)
      from jsonb_array_elements(broadcast->'actions') with ordinality as a(item, ordering))
  );

  insert into public.fixture_segments (fixture_id, segment, state, broadcast, published_at, duration_ms, halftime_starts_at)
    values (target_fixture, target_segment, segment_state, broadcast, starts, duration,
      case when target_segment = 1 then starts + duration * interval '1 millisecond' end);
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

  -- Maç sırasında işlenen antrenman seansının kondisyon ve sakatlık etkisi korunur
  -- (20261201180000_saatli_antrenman). Maç başladıktan sonra transfer olan oyuncunun
  -- maç etkileri de kendi kaydına işlenir.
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

create function public.live_fixture_broadcast(target_fixture uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  fixture public.fixtures%rowtype;
  first_half public.fixture_segments%rowtype;
  own_club uuid;
  own_side text;
  own_state jsonb;
  own_panel jsonb;
  at_time timestamptz := statement_timestamp();
begin
  select f.* into fixture from public.fixtures f join public.leagues l on f.league_id = l.id
    where f.id = target_fixture and public.is_approved() and public.is_world_member(l.world_id);
  if not found then return null; end if;

  select * into first_half from public.fixture_segments
    where fixture_id = target_fixture and segment = 1 and published_at <= at_time;
  if not found then return null; end if;
  if at_time >= first_half.halftime_starts_at and at_time < first_half.halftime_starts_at + public.half_time_break() then
    select c.id into own_club from public.clubs c where c.manager_id = (select auth.uid())
      and c.id in (fixture.home_club_id, fixture.away_club_id) limit 1;
    if found then
      own_side := case when own_club = fixture.home_club_id then 'home' else 'away' end;
      own_state := first_half.state->'state'->(own_side || 'State');
      own_panel := jsonb_build_object(
        'clubId', own_club,
        'instructions', first_half.state->'state'->own_side->'instructions',
        'remainingChanges', 5 - (own_state->>'changes')::integer,
        'remainingWindows', 3 - jsonb_array_length(own_state->'windows'),
        'lineup', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', p->>'id', 'name', p->>'name', 'keeper', p->>'slotRole' = 'GK')), '[]'::jsonb)
          from jsonb_array_elements(own_state->'lineup') p),
        'bench', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', p->>'id', 'name', p->>'name', 'keeper', p->>'position' = 'GK')), '[]'::jsonb)
          from jsonb_array_elements(own_state->'bench') p),
        'saved', (select i.intervention from public.fixture_interventions i
          where i.fixture_id = target_fixture and i.club_id = own_club order by i.id desc limit 1)
      );
    end if;
  end if;

  return jsonb_build_object(
    'now', at_time,
    'homeId', fixture.home_club_id,
    'halftimeStarts', first_half.halftime_starts_at,
    'halftimeEnds', first_half.halftime_starts_at + public.half_time_break(),
    'players', first_half.broadcast->'players',
    'lineups', first_half.broadcast->'lineups',
    'manager', own_panel,
    'finished', fixture.result is not null,
    'halves', (select jsonb_agg(jsonb_build_object(
      'start', s.published_at, 'duration', s.duration_ms,
      'events', (select coalesce(jsonb_agg(e->'event' order by n), '[]'::jsonb)
        from jsonb_array_elements(s.broadcast->'events') with ordinality as x(e, n)
        where (e->>'reveal_at')::timestamptz <= at_time),
      'substitutes', (select coalesce(jsonb_agg(p->'player' order by n), '[]'::jsonb)
        from jsonb_array_elements(s.broadcast->'substitutes') with ordinality as x(p, n)
        where (p->>'reveal_at')::timestamptz <= at_time),
      -- Şut yolu ve kaleci hedefi, şut tamamlanana kadar sonucu ele verir.
      'actions', (select coalesce(jsonb_agg(
        case when a#>'{ball,shot}' is not null
          and (a->>'reveal_at')::timestamptz + (a->>'duration')::double precision * interval '1 millisecond' > at_time
          then a - 'reveal_at' - 'target' - 'ball'
          else a - 'reveal_at' end order by n), '[]'::jsonb)
        from jsonb_array_elements(s.broadcast->'actions') with ordinality as x(a, n)
        where (a->>'reveal_at')::timestamptz <= at_time)
    ) order by s.segment) from public.fixture_segments s
    where s.fixture_id = target_fixture and s.published_at <= at_time)
  );
end;
$$;

revoke execute on function public.live_fixture_broadcast(uuid) from public, anon, authenticated;
grant execute on function public.live_fixture_broadcast(uuid) to authenticated;
revoke execute on function public.next_due_matchday_segment(timestamptz, uuid),
  public.save_matchday_segment(uuid, smallint, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.next_due_matchday_segment(timestamptz, uuid),
  public.save_matchday_segment(uuid, smallint, jsonb, jsonb, jsonb) to service_role;

-- İki yarılı maçlarda sonuç zaten son yayın eyleminden sonra yazılır.
create or replace view public.member_fixtures with (security_barrier = true) as
select f.id, f.league_id, f.season, f.round, f.kickoff_at, f.home_club_id, f.away_club_id,
  case when statement_timestamp() >= f.kickoff_at + interval '90 minutes'
    or exists (select 1 from public.fixture_segments s where s.fixture_id = f.id and s.segment = 2
      and s.published_at + s.duration_ms * interval '1 millisecond' <= statement_timestamp())
    then f.result end as result
from public.fixtures f join public.leagues l on l.id = f.league_id
where public.is_approved() and public.is_world_member(l.world_id);

commit;
