begin;

create table public.fixture_segments (
  fixture_id uuid not null references public.fixtures(id) on delete cascade,
  segment smallint not null check (segment between 1 and 6),
  state jsonb not null,
  events jsonb not null check (jsonb_typeof(events) = 'array'),
  published_at timestamptz not null default clock_timestamp(),
  primary key (fixture_id, segment)
);

alter table public.fixture_segments enable row level security;
revoke all on public.fixture_segments from public, anon, authenticated;
grant select (fixture_id, segment, events, published_at) on public.fixture_segments to authenticated;
grant select, insert on public.fixture_segments to service_role;

create policy published_segments_for_members on public.fixture_segments
  for select to authenticated using (
    published_at <= statement_timestamp()
    and exists (select 1 from public.fixtures f join public.leagues l on l.id = f.league_id
      where f.id = fixture_id and public.is_world_member(l.world_id))
  );

create table public.fixture_interventions (
  id bigint generated always as identity primary key,
  fixture_id uuid not null references public.fixtures(id) on delete cascade,
  club_id uuid not null references public.clubs(id) on delete cascade,
  request_id uuid not null,
  segment smallint not null check (segment between 2 and 6),
  intervention jsonb not null,
  unique (fixture_id, club_id, request_id)
);

alter table public.fixture_interventions enable row level security;
revoke all on public.fixture_interventions from public, anon, authenticated;

create function public.submit_fixture_intervention(
  target_fixture uuid, target_club uuid, request_token uuid, intervention jsonb
)
returns smallint language plpgsql security definer set search_path = ''
as $$
declare
  fixture public.fixtures%rowtype;
  latest public.fixture_segments%rowtype;
  tactics jsonb := intervention->'instructions';
  swaps jsonb := coalesce(intervention->'substitutions', '[]'::jsonb);
  target smallint;
begin
  select * into fixture from public.fixtures where id = target_fixture for update;
  if not found or target_club is null or target_club not in (fixture.home_club_id, fixture.away_club_id)
    or not exists (select 1 from public.clubs where id = target_club and manager_id = (select auth.uid())) then
    raise exception 'Bu takım için müdahale yetkiniz yok.' using errcode = '42501';
  end if;

  select i.segment into target from public.fixture_interventions i
    where i.fixture_id = target_fixture and i.club_id = target_club and i.request_id = request_token;
  if found then return target; end if;

  if fixture.result is not null or fixture.kickoff_at > clock_timestamp() then
    raise exception 'Maç içi müdahale şu anda kapalı.';
  end if;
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

  select * into latest from public.fixture_segments s where s.fixture_id = target_fixture
    order by s.segment desc limit 1;
  target := coalesce(latest.segment, 1) + 1;
  if latest.published_at + interval '4 minutes' <= clock_timestamp() then
    target := target + 1;
  end if;
  if target > 6 then raise exception 'Son müdahale süresi doldu.'; end if;

  insert into public.fixture_interventions (fixture_id, club_id, request_id, segment, intervention)
    values (target_fixture, target_club, request_token, target,
      jsonb_strip_nulls(jsonb_build_object('instructions', tactics, 'substitutions', swaps)));
  return target;
end;
$$;

create function public.next_due_matchday_segment(cutoff timestamptz)
returns table (
  id uuid, league_id uuid, season integer, round integer, kickoff_at timestamptz,
  home_club_id uuid, away_club_id uuid, seed bigint, result jsonb,
  previous jsonb, home_change jsonb, away_change jsonb
)
language plpgsql security definer set search_path = ''
as $$
declare
  fixture public.fixtures%rowtype;
  latest public.fixture_segments%rowtype;
  due_by timestamptz := least(cutoff, statement_timestamp());
begin
  select f.* into fixture from public.fixtures f
    left join lateral (
      select s.published_at from public.fixture_segments s where s.fixture_id = f.id
        order by s.segment desc limit 1
    ) last_segment on true
    where f.result is null and
      coalesce(last_segment.published_at + interval '4 minutes', f.kickoff_at) <= due_by
      and not exists (
        select 1 from public.fixtures earlier
        where earlier.result is null and (earlier.kickoff_at, earlier.id) < (f.kickoff_at, f.id)
          and (earlier.home_club_id in (f.home_club_id, f.away_club_id)
            or earlier.away_club_id in (f.home_club_id, f.away_club_id))
      )
    order by f.kickoff_at, f.id limit 1 for update of f skip locked;
  if not found then return; end if;

  select * into latest from public.fixture_segments s where s.fixture_id = fixture.id
    order by s.segment desc limit 1;
  if coalesce(latest.published_at + interval '4 minutes', fixture.kickoff_at) > due_by then return; end if;

  if fixture.seed is null then
    -- Başlama saatinden önce kayda giren taktiklerin tamamlanmasını bekle.
    perform 1 from public.clubs c where c.id in (fixture.home_club_id, fixture.away_club_id)
      order by c.id for no key update;
    update public.fixtures f
      set seed = ('x' || left(gen_random_uuid()::text, 8))::bit(32)::bigint
      where f.id = fixture.id returning f.* into fixture;
  end if;

  return query select fixture.id, fixture.league_id, fixture.season::integer, fixture.round::integer,
    fixture.kickoff_at, fixture.home_club_id, fixture.away_club_id, fixture.seed, fixture.result, latest.state,
    (select i.intervention from public.fixture_interventions i where i.fixture_id = fixture.id
      and i.club_id = fixture.home_club_id and i.segment = latest.segment + 1 order by i.id desc limit 1),
    (select i.intervention from public.fixture_interventions i where i.fixture_id = fixture.id
      and i.club_id = fixture.away_club_id and i.segment = latest.segment + 1 order by i.id desc limit 1);
end;
$$;

create function public.save_matchday_segment(
  target_fixture uuid, target_segment smallint, segment_state jsonb, segment_events jsonb
)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  kickoff timestamptz;
  latest public.fixture_segments%rowtype;
begin
  select kickoff_at into kickoff from public.fixtures
    where id = target_fixture and result is null for update;
  if not found then return false; end if;

  select * into latest from public.fixture_segments s where s.fixture_id = target_fixture
    order by s.segment desc limit 1;
  if target_segment <> coalesce(latest.segment, 0) + 1
    or coalesce(latest.published_at + interval '4 minutes', kickoff) > clock_timestamp() then
    return false;
  end if;

  insert into public.fixture_segments (fixture_id, segment, state, events)
    values (target_fixture, target_segment, segment_state, segment_events);
  return true;
end;
$$;

create function public.finish_segmented_matchday(
  target_fixture uuid, match_result jsonb, player_states jsonb
)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  final_segment public.fixture_segments%rowtype;
  updated integer;
begin
  perform 1 from public.fixtures where id = target_fixture and result is null for update;
  if not found then return false; end if;

  select * into final_segment from public.fixture_segments
    where fixture_id = target_fixture and segment = 6
      and published_at + interval '4 minutes' <= statement_timestamp();
  if not found then return false; end if;

  -- Maç başladıktan sonra transfer olan oyuncunun maç etkileri kendi kaydına işlenir.
  update public.players p set condition = s.condition, injury = s.injury,
      suspension_matches = s.suspension_matches, yellow_cards = s.yellow_cards
    from jsonb_to_recordset(player_states) as s(
      id uuid, condition smallint, injury jsonb, suspension_matches smallint, yellow_cards smallint
    )
    where p.id = s.id and exists (
      select 1 from jsonb_array_elements(
        (final_segment.state #> '{home,players}') || (final_segment.state #> '{away,players}')
      ) as roster where roster->>'id' = p.id::text
    );
  get diagnostics updated = row_count;
  if updated <> jsonb_array_length(player_states) then
    raise exception 'Maçın oyuncu durumları kaydedilemedi.';
  end if;

  update public.fixtures set result = match_result where id = target_fixture;
  return true;
end;
$$;

revoke execute on function public.submit_fixture_intervention(uuid, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.submit_fixture_intervention(uuid, uuid, uuid, jsonb) to authenticated;
revoke execute on function public.next_due_matchday_segment(timestamptz) from public, anon, authenticated;
grant execute on function public.next_due_matchday_segment(timestamptz) to service_role;
revoke execute on function public.save_matchday_segment(uuid, smallint, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_matchday_segment(uuid, smallint, jsonb, jsonb) to service_role;
revoke execute on function public.finish_segmented_matchday(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.finish_segmented_matchday(uuid, jsonb, jsonb) to service_role;

commit;
