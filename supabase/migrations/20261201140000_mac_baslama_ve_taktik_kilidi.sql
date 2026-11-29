begin;

alter table public.fixtures add column played_at timestamptz;

create function public.record_fixture_played_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.played_at := clock_timestamp();
  return new;
end;
$$;

create trigger record_fixture_played_at
before update of result on public.fixtures
for each row when (old.result is null and new.result is not null)
execute function public.record_fixture_played_at();

create function public.lock_tactic_at_kickoff()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.club_id is distinct from new.club_id then
    raise exception 'Taktiğin kulübü değiştirilemez.' using errcode = '23514';
  end if;
  perform 1 from public.clubs where id = new.club_id for no key update;

  if exists (
    select 1 from public.fixtures f
    where f.result is null and f.kickoff_at <= clock_timestamp()
      and new.club_id in (f.home_club_id, f.away_club_id)
  ) then
    raise exception 'Maçın başlama saati geldi. Kadro ve taktik maç oynanana kadar kilitli.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger lock_tactic_at_kickoff
before insert or update on public.tactics
for each row execute function public.lock_tactic_at_kickoff();

create or replace function public.next_due_matchday_fixture(cutoff timestamptz)
returns setof public.fixtures
language plpgsql
set search_path = ''
as $$
declare
  fixture public.fixtures%rowtype;
begin
  select f.* into fixture
    from public.fixtures f
    where f.result is null
      and f.kickoff_at <= cutoff
      and f.kickoff_at <= statement_timestamp()
    order by f.kickoff_at, f.id
    limit 1
    for update;

  if not found then
    return;
  end if;

  -- Başlama saatinden önce yapılmış taktik kayıtlarının tamamlanmasını bekle.
  perform 1 from public.clubs
    where id in (fixture.home_club_id, fixture.away_club_id)
    order by id for no key update;

  if fixture.seed is null then
    update public.fixtures
      set seed = ('x' || left(gen_random_uuid()::text, 8))::bit(32)::bigint
      where id = fixture.id
      returning * into fixture;
  end if;

  return next fixture;
end;
$$;

commit;
