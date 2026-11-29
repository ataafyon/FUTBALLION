begin;

alter table public.fixtures alter column seed drop not null;

-- Daha önce takvimle birlikte üretilmiş seed'ler kullanılmış olabilir.
-- Oynanmış maçların tekrar hesaplanabilmesi için sadece bekleyenleri temizle.
update public.fixtures set seed = null where result is null;

create function public.clear_scheduled_fixture_seed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Mevcut fikstür yazıcısı seed gönderse bile planlanan maçta saklanmaz.
  if new.result is null then
    new.seed := null;
  end if;
  return new;
end;
$$;

create trigger clear_scheduled_fixture_seed
before insert on public.fixtures
for each row execute function public.clear_scheduled_fixture_seed();

-- İlk cron çalıştırmasında, başlama saati geldiyse kriptografik bir seed üret.
-- Satır kilidi sayesinde eşzamanlı cron'lar ve tekrar denemeler aynı seed'i alır.
create function public.next_due_matchday_fixture(cutoff timestamptz)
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

  if fixture.seed is null then
    update public.fixtures
      set seed = ('x' || left(gen_random_uuid()::text, 8))::bit(32)::bigint
      where id = fixture.id
      returning * into fixture;
  end if;

  return next fixture;
end;
$$;

revoke execute on function public.next_due_matchday_fixture(timestamptz)
  from public, anon, authenticated;
grant execute on function public.next_due_matchday_fixture(timestamptz)
  to service_role;

-- Tablo düzeyindeki SELECT, sütun kısıtlarını geçersiz kılar.
revoke select on public.fixtures from public, anon, authenticated;
revoke select (seed, result) on public.fixtures from public, anon, authenticated;
grant select (id, league_id, season, round, kickoff_at, home_club_id, away_club_id)
  on public.fixtures to authenticated;

-- Görünüm sahibi ham sonucu okuyabilir. Üyelik denetimi görünümün içinde
-- yapılır. Yayın penceresi maç senaryosunun normal hızdaki 90 dakikasıdır.
create view public.member_fixtures
with (security_barrier = true)
as
select f.id, f.league_id, f.season, f.round, f.kickoff_at,
       f.home_club_id, f.away_club_id,
       case when statement_timestamp() >= f.kickoff_at + interval '90 minutes'
            then f.result end as result
from public.fixtures f
join public.leagues l on l.id = f.league_id
where public.is_world_member(l.world_id);

revoke all on public.member_fixtures from public, anon, authenticated;
grant select on public.member_fixtures to authenticated;

commit;
