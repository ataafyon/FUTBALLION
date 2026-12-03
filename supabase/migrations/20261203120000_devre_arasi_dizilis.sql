begin;

-- Doğrulama kuralını taktik tablosunun mevcut diziliş kısıtından al.
do $$
declare
  rule text;
begin
  select pg_get_expr(conbin, conrelid) into strict rule
    from pg_constraint
    where conrelid = 'public.tactics'::regclass and conname = 'tactics_formation_check';
  execute format(
    'create function public.valid_halftime_formation(formation text) returns boolean
     language sql immutable strict set search_path = '''' as %L',
    'select ' || rule
  );
end;
$$;
revoke execute on function public.valid_halftime_formation(text) from public, anon, authenticated;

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
  formation jsonb := intervention->'formation';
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
    or (formation is not null and (
      jsonb_typeof(formation) <> 'string'
      or not public.valid_halftime_formation(intervention->>'formation')
    ))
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
      jsonb_strip_nulls(jsonb_build_object('formation', formation, 'instructions', tactics, 'substitutions', swaps)));
  return target;
end;
$$;

commit;
