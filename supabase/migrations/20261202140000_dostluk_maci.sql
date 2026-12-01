-- #474 Dostluk maçı (sahibin kuralları, 2026-12-01).
-- - Aynı dünyadaki iki gerçek menajer arasında; teklif eden gün/saat ve ev sahibini seçer.
-- - İki kulüpten birinin o saatte maçı (lig veya kabul edilmiş dostluk, ±90 dk) varsa teklif ve kabul reddedilir.
-- - Teklif alıcının bildirim panelinde görünür; kabul / ret / geri çekme.
-- - Maç lig maçıyla aynı akışta (segmentler, devre arası, canlı izleme) oynanır; puan durumuna girmez.
-- - Yalnızca bilet geliri: ev sahibinin stadyumu × ev sahibinin lig doluluk oranı × 12 AS, %50 / %50.
-- Adil oyun: bağlantılı (fairplay_linked) kulüpler arasında yok; kulüp başına günde (Europe/Istanbul)
-- en çok 1 dostluk maçı ve en çok 3 bekleyen teklif.

-- ---------------------------------------------------------------------------
-- Fikstürde maç türü
-- ---------------------------------------------------------------------------
alter table public.fixtures add column kind text not null default 'league'
  check (kind in ('league', 'friendly'));
alter table public.fixtures drop constraint fixtures_round_check;
alter table public.fixtures add constraint fixtures_round_check check (
  (kind = 'league' and round between 1 and 30) or (kind = 'friendly' and round = 0)
);
create index fixtures_friendly_clubs_idx on public.fixtures (kickoff_at) where kind = 'friendly';

-- Üyelerin fikstür görünümü maç türünü de gösterir (yeni sütun sonda).
create or replace view public.member_fixtures with (security_barrier = true) as
select f.id, f.league_id, f.season, f.round, f.kickoff_at, f.home_club_id, f.away_club_id,
  case when statement_timestamp() >= f.kickoff_at + interval '90 minutes'
    or exists (select 1 from public.fixture_segments s where s.fixture_id = f.id and s.segment = 2
      and s.published_at + s.duration_ms * interval '1 millisecond' <= statement_timestamp())
    then f.result end as result,
  f.kind
from public.fixtures f join public.leagues l on l.id = f.league_id
where public.is_approved() and public.is_world_member(l.world_id);

-- Sezonun ilk lig maçı (bekleme listesi) dostluk maçlarını saymaz.
create or replace function public.world_first_kickoff(p_world_id uuid, p_season integer)
returns timestamptz language sql stable set search_path = ''
as $$
  select min(f.kickoff_at) from public.fixtures f
    join public.leagues l on l.id = f.league_id
    where l.world_id = p_world_id and f.season = p_season and f.kind = 'league';
$$;

-- ---------------------------------------------------------------------------
-- Kulüp defteri (gelir +, gider -). #472 maç günü ekonomisi aynı tabloyu kullanır.
-- ---------------------------------------------------------------------------
create table public.club_ledger (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  world_id uuid not null references public.worlds (id) on delete cascade,
  fixture_id uuid references public.fixtures (id) on delete set null,
  season integer not null,
  kind text not null check (kind in (
    'ticket', 'tv', 'shop', 'wages', 'maintenance', 'season_prize', 'friendly_ticket'
  )),
  amount bigint not null,
  created_at timestamptz not null default now()
);
create unique index club_ledger_fixture_idx on public.club_ledger (club_id, fixture_id, kind) where fixture_id is not null;
create unique index club_ledger_season_prize_idx on public.club_ledger (club_id, season, kind) where kind = 'season_prize';
create index club_ledger_club_idx on public.club_ledger (club_id, created_at desc);

alter table public.club_ledger enable row level security;
revoke all on public.club_ledger from public, anon, authenticated, service_role;
grant select on public.club_ledger to authenticated, service_role;
create policy "club_ledger: menajer kendi kulübünü okur" on public.club_ledger
  for select to authenticated using (
    exists (select 1 from public.clubs c where c.id = club_id and c.manager_id = (select auth.uid()))
  );

-- ---------------------------------------------------------------------------
-- Oyun içi bildirimler (genel; şimdilik dostluk teklifleri)
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notifications_profile_idx on public.notifications (profile_id, created_at desc);

alter table public.notifications enable row level security;
revoke all on public.notifications from public, anon, authenticated, service_role;
grant select on public.notifications to authenticated;
create policy "notifications: sahibi okur" on public.notifications
  for select to authenticated using (profile_id = (select auth.uid()));

create function public.mark_notifications_read()
returns void language sql security definer set search_path = ''
as $$
  update public.notifications set read_at = now()
    where profile_id = (select auth.uid()) and read_at is null;
$$;

-- ---------------------------------------------------------------------------
-- Dostluk teklifleri
-- ---------------------------------------------------------------------------
create table public.friendly_offers (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references public.worlds (id) on delete cascade,
  from_club uuid not null references public.clubs (id) on delete cascade,
  to_club uuid not null references public.clubs (id) on delete cascade,
  home_club uuid not null references public.clubs (id) on delete cascade,
  kickoff_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'withdrawn')),
  fixture_id uuid references public.fixtures (id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  check (from_club <> to_club),
  check (home_club in (from_club, to_club))
);
create index friendly_offers_from_idx on public.friendly_offers (from_club, status);
create index friendly_offers_to_idx on public.friendly_offers (to_club, status);

alter table public.friendly_offers enable row level security;
revoke all on public.friendly_offers from public, anon, authenticated, service_role;
grant select on public.friendly_offers to authenticated;
create policy "friendly_offers: taraflar okur" on public.friendly_offers
  for select to authenticated using (
    exists (select 1 from public.clubs c where c.id in (from_club, to_club) and c.manager_id = (select auth.uid()))
  );

-- Çakışma: iki kulüpten birinin ±90 dk içinde maçı veya aynı gün dostluk maçı. Boşsa null.
create function public.friendly_slot_problem(p_club_a uuid, p_club_b uuid, p_kickoff timestamptz)
returns text language sql stable set search_path = ''
as $$
  select coalesce(
    (select format('Bu saatte %s kulübünün %s maçı var.', c.name,
        case when f.kind = 'league' then 'lig' else 'dostluk' end)
      from public.fixtures f join public.clubs c on c.id in (f.home_club_id, f.away_club_id)
      where c.id in (p_club_a, p_club_b)
        and f.kickoff_at > p_kickoff - interval '90 minutes' and f.kickoff_at < p_kickoff + interval '90 minutes'
      order by f.kind, f.kickoff_at limit 1),
    (select format('%s bu gün zaten bir dostluk maçı oynuyor.', c.name)
      from public.fixtures f join public.clubs c on c.id in (f.home_club_id, f.away_club_id)
      where c.id in (p_club_a, p_club_b) and f.kind = 'friendly'
        and (f.kickoff_at at time zone 'Europe/Istanbul')::date = (p_kickoff at time zone 'Europe/Istanbul')::date
      limit 1)
  );
$$;

-- Teklif edenin, rakibin dünyasındaki kulübü (yoksa null).
create function public.my_club_in_world_of(p_other uuid)
returns uuid language sql stable security definer set search_path = ''
as $$
  select mine.id from public.clubs other
    join public.clubs mine on mine.world_id = other.world_id and mine.manager_id = (select auth.uid())
    where other.id = p_other
    order by mine.created_at, mine.id limit 1;
$$;

create function public.friendly_offer_problem(p_from uuid, p_to uuid, p_kickoff timestamptz)
returns text language plpgsql stable security definer set search_path = ''
as $$
declare
  v_from public.clubs%rowtype;
  v_to public.clubs%rowtype;
begin
  select * into v_from from public.clubs where id = p_from;
  select * into v_to from public.clubs where id = p_to;
  if v_from.id is null or v_to.id is null or v_from.world_id <> v_to.world_id or v_from.id = v_to.id then
    return 'Rakip kulüp geçersiz.';
  end if;
  if v_to.manager_id is null then
    return 'Dostluk maçı yalnızca gerçek menajerlerle yapılır.';
  end if;
  if v_to.manager_id = v_from.manager_id then
    return 'Kendi kulübünle dostluk maçı yapamazsın.';
  end if;
  if public.fairplay_linked(p_from, p_to) then
    return 'Bu kulüple dostluk maçı yapılamaz (ortak cihaz veya ağ).';
  end if;
  if p_kickoff is null or p_kickoff < clock_timestamp() + interval '30 minutes' then
    return 'Maç saati en erken 30 dakika sonrası olabilir.';
  end if;
  if p_kickoff > clock_timestamp() + interval '14 days' then
    return 'Maç saati en geç 14 gün sonrası olabilir.';
  end if;
  return public.friendly_slot_problem(p_from, p_to, p_kickoff);
end;
$$;

-- Ekranın gönderimden önce sorması için (aynı kurallar).
create function public.check_friendly_slot(p_to_club uuid, p_kickoff timestamptz)
returns text language plpgsql stable security definer set search_path = ''
as $$
declare
  v_from uuid := public.my_club_in_world_of(p_to_club);
begin
  if not public.is_approved() or v_from is null then
    return 'Bu kulübe teklif yapamazsın.';
  end if;
  return public.friendly_offer_problem(v_from, p_to_club, p_kickoff);
end;
$$;

create function public.propose_friendly(p_to_club uuid, p_kickoff timestamptz, p_home_is_me boolean)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_from uuid;
  v_to public.clubs%rowtype;
  v_problem text;
  v_offer uuid;
begin
  if not public.is_approved() then
    raise exception 'Üyelik onayı gerekli.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(141, 0);
  v_from := public.my_club_in_world_of(p_to_club);
  if v_from is null then
    raise exception 'Bu kulübe teklif yapamazsın.' using errcode = '42501';
  end if;
  v_problem := public.friendly_offer_problem(v_from, p_to_club, date_trunc('minute', p_kickoff));
  if v_problem is not null then raise exception '%', v_problem; end if;
  if (select count(*) from public.friendly_offers
      where from_club = v_from and status = 'pending' and kickoff_at > clock_timestamp()) >= 3 then
    raise exception 'En çok 3 bekleyen teklifin olabilir.';
  end if;
  if exists (select 1 from public.friendly_offers where status = 'pending' and kickoff_at > clock_timestamp()
      and ((from_club = v_from and to_club = p_to_club) or (from_club = p_to_club and to_club = v_from))) then
    raise exception 'Bu kulüple bekleyen bir teklif zaten var.';
  end if;

  select * into v_to from public.clubs where id = p_to_club;
  insert into public.friendly_offers (world_id, from_club, to_club, home_club, kickoff_at)
    values (v_to.world_id, v_from, p_to_club, case when p_home_is_me then v_from else p_to_club end,
      date_trunc('minute', p_kickoff))
    returning id into v_offer;
  insert into public.notifications (profile_id, kind, payload)
    values (v_to.manager_id, 'friendly_offer', jsonb_build_object('offer_id', v_offer));
  return v_offer;
end;
$$;

create function public.respond_friendly(p_offer uuid, p_accept boolean)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_offer public.friendly_offers%rowtype;
  v_home public.clubs%rowtype;
  v_away uuid;
  v_season integer;
  v_problem text;
  v_fixture uuid;
  v_from_manager uuid;
begin
  if not public.is_approved() then
    raise exception 'Üyelik onayı gerekli.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(141, 0);
  select o.* into v_offer from public.friendly_offers o join public.clubs c on c.id = o.to_club
    where o.id = p_offer and c.manager_id = (select auth.uid()) for update of o;
  if not found then
    raise exception 'Teklif bulunamadı.' using errcode = '42501';
  end if;
  if v_offer.status <> 'pending' then
    raise exception 'Bu teklif artık geçerli değil.';
  end if;
  if v_offer.kickoff_at <= clock_timestamp() + interval '5 minutes' then
    raise exception 'Teklifin süresi doldu.';
  end if;
  select manager_id into v_from_manager from public.clubs where id = v_offer.from_club;

  if not p_accept then
    update public.friendly_offers set status = 'declined', decided_at = clock_timestamp() where id = p_offer;
    insert into public.notifications (profile_id, kind, payload)
      values (v_from_manager, 'friendly_declined', jsonb_build_object('offer_id', p_offer));
    return null;
  end if;

  perform 1 from public.clubs where id in (v_offer.from_club, v_offer.to_club) order by id for update;
  if public.fairplay_linked(v_offer.from_club, v_offer.to_club) then
    raise exception 'Bu kulüple dostluk maçı yapılamaz (ortak cihaz veya ağ).';
  end if;
  v_problem := public.friendly_slot_problem(v_offer.from_club, v_offer.to_club, v_offer.kickoff_at);
  if v_problem is not null then raise exception '%', v_problem; end if;

  select * into v_home from public.clubs where id = v_offer.home_club;
  v_away := case when v_offer.home_club = v_offer.from_club then v_offer.to_club else v_offer.from_club end;
  select season_number into v_season from public.worlds where id = v_home.world_id;
  insert into public.fixtures (league_id, season, round, kickoff_at, home_club_id, away_club_id, kind)
    values (v_home.league_id, v_season, 0, v_offer.kickoff_at, v_home.id, v_away, 'friendly')
    returning id into v_fixture;

  update public.friendly_offers set status = 'accepted', decided_at = clock_timestamp(), fixture_id = v_fixture
    where id = p_offer;
  insert into public.notifications (profile_id, kind, payload)
    values (v_from_manager, 'friendly_accepted', jsonb_build_object('offer_id', p_offer, 'fixture_id', v_fixture));
  return v_fixture;
end;
$$;

create function public.withdraw_friendly(p_offer uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(141, 0);
  update public.friendly_offers o set status = 'withdrawn', decided_at = clock_timestamp()
    from public.clubs c
    where o.id = p_offer and c.id = o.from_club and c.manager_id = (select auth.uid()) and o.status = 'pending';
  if not found then
    raise exception 'Bu teklif geri çekilemez.';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Dostluk maçı bilet geliri: sonuç yazıldığında bir kez, %50 / %50.
-- ---------------------------------------------------------------------------
create function public.friendly_ticket_income(p_home uuid)
returns bigint language sql stable set search_path = ''
as $$
  select (floor(
      (5000 + (coalesce((public.finish_due_facilities(c.facilities, statement_timestamp()) -> 'stadium' ->> 'level')::integer, 1) - 1) * 1000)
      * case l.tier when 1 then 80 when 2 then 70 else 60 end / 100.0
    ) * 12)::bigint
  from public.clubs c join public.leagues l on l.id = c.league_id
  where c.id = p_home;
$$;

create function public.apply_friendly_ticket()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_total bigint;
  v_away_share bigint;
  v_world uuid;
begin
  if new.kind <> 'friendly' or old.result is not null or new.result is null then return new; end if;
  v_total := coalesce(public.friendly_ticket_income(new.home_club_id), 0);
  v_away_share := v_total / 2;
  select world_id into v_world from public.leagues where id = new.league_id;

  with rows as (
    insert into public.club_ledger (club_id, world_id, fixture_id, season, kind, amount)
      values (new.home_club_id, v_world, new.id, new.season, 'friendly_ticket', v_total - v_away_share),
             (new.away_club_id, v_world, new.id, new.season, 'friendly_ticket', v_away_share)
      on conflict do nothing
      returning club_id, amount
  )
  update public.clubs c set budget = c.budget + rows.amount from rows where c.id = rows.club_id;
  return new;
end;
$$;

create trigger apply_friendly_ticket after update of result on public.fixtures
  for each row execute function public.apply_friendly_ticket();

-- ---------------------------------------------------------------------------
-- Yetkiler
-- ---------------------------------------------------------------------------
revoke execute on function public.friendly_slot_problem(uuid, uuid, timestamptz),
  public.my_club_in_world_of(uuid), public.friendly_offer_problem(uuid, uuid, timestamptz),
  public.friendly_ticket_income(uuid), public.apply_friendly_ticket(),
  public.check_friendly_slot(uuid, timestamptz), public.propose_friendly(uuid, timestamptz, boolean),
  public.respond_friendly(uuid, boolean), public.withdraw_friendly(uuid), public.mark_notifications_read()
  from public, anon, authenticated, service_role;
grant execute on function public.check_friendly_slot(uuid, timestamptz), public.propose_friendly(uuid, timestamptz, boolean),
  public.respond_friendly(uuid, boolean), public.withdraw_friendly(uuid), public.mark_notifications_read()
  to authenticated;
