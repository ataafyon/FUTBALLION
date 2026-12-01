-- #473 Gençlik akademisi (sahibin kuralı, 2026-12-01).
-- Menajer bir rol seçer; akademi o roldeki 16 yaşında bir oyuncu yetiştirir.
-- Süre ve güç başlatma anındaki akademi seviyesine göre sabitlenir:
--   seviye 1 → 240 saat, tüm özellikler 40; seviye 10 → 72 saat, tüm özellikler 50 (doğrusal).
-- packages/facilities/src/index.ts youthTrainingHours / youthAttributeValue ile aynı hesap.

-- Akademi oyuncusu 16 yaşında olabilir (kuruluş kuralı 17–34 uygulama katmanında aynı kalır).
alter table public.players drop constraint players_age_check;
alter table public.players add constraint players_age_check check (age between 16 and 45);

create function public.youth_training_hours(p_level integer)
returns integer language sql immutable set search_path = ''
as $$ select round(240 - (p_level - 1) * 168 / 9.0)::integer $$;

create function public.youth_attribute_value(p_level integer)
returns integer language sql immutable set search_path = ''
as $$ select (40 + round((p_level - 1) * 10 / 9.0))::integer $$;

create table public.youth_trainings (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  role text not null check (public.player_role_line(role) is not null),
  level_at_start smallint not null check (level_at_start between 1 and 10),
  attribute_value smallint not null check (attribute_value between 40 and 50),
  starts_at timestamptz not null,
  completes_at timestamptz not null,
  status text not null default 'training' check (status in ('training', 'done')),
  player_id uuid references public.players (id) on delete set null,
  finished_at timestamptz,
  check (completes_at > starts_at)
);

create unique index youth_trainings_one_active_idx on public.youth_trainings (club_id) where status = 'training';
create index youth_trainings_due_idx on public.youth_trainings (completes_at, id) where status = 'training';
create index youth_trainings_club_idx on public.youth_trainings (club_id, starts_at desc);

alter table public.youth_trainings enable row level security;
revoke all on public.youth_trainings from public, anon, authenticated, service_role;
grant select on public.youth_trainings to authenticated, service_role;

create policy "youth_trainings: menajer kendi kulübünü okur" on public.youth_trainings
  for select to authenticated using (
    exists (select 1 from public.clubs c where c.id = club_id and c.manager_id = (select auth.uid()))
  );

create function public.start_youth_training(p_club uuid, p_role text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_club public.clubs%rowtype;
  v_now timestamptz;
  v_level integer;
  v_reserved bigint;
  v_id uuid;
begin
  if not public.is_approved() then
    raise exception 'Üyelik onayı gerekli.' using errcode = '42501';
  end if;
  if p_role is null or public.player_role_line(p_role) is null then
    raise exception 'Geçerli bir rol seçin.';
  end if;

  -- Transfer (place_bid/settle) ile aynı kilit: kadro sayısı yarışmasın.
  perform pg_advisory_xact_lock(140, 0);
  select * into v_club from public.clubs
    where id = p_club and manager_id = (select auth.uid()) for update;
  if not found then
    raise exception 'Bu kulüp için yetkiniz yok.' using errcode = '42501';
  end if;

  if exists (select 1 from public.youth_trainings where club_id = p_club and status = 'training') then
    raise exception 'Akademide zaten yetişen bir oyuncu var.';
  end if;

  -- Önde olunan açık artırmalar kadroda yer tutar (place_bid ile aynı hesap).
  select count(*) into v_reserved
    from public.auctions a
    cross join lateral (
      select b.club_id from public.bids b where b.auction_id = a.id order by b.amount desc limit 1
    ) top_bid
    where a.status = 'open' and top_bid.club_id = p_club;
  if (select count(*) from public.players where club_id = p_club) + v_reserved >= 30 then
    raise exception 'Kadro sınırı 30 oyuncudur.';
  end if;

  v_now := clock_timestamp();
  v_level := (public.finish_due_facilities(v_club.facilities, v_now) -> 'youthAcademy' ->> 'level')::integer;
  v_level := least(greatest(coalesce(v_level, 1), 1), 10);

  insert into public.youth_trainings (club_id, role, level_at_start, attribute_value, starts_at, completes_at)
    values (p_club, p_role, v_level, public.youth_attribute_value(v_level), v_now,
      v_now + make_interval(hours => public.youth_training_hours(v_level)))
    returning id into v_id;
  return v_id;
end;
$$;

-- Süresi dolan yetiştirmeyi tamamlar (zamanlayıcı, service_role).
-- İsim ve görünüm sunucudaki üreticiden gelir; yaş, rol ve özellikler yalnızca bu tablodan.
-- Kadro doluysa (30) oyuncu bekler ve null döner; sonraki çağrıda tekrar denenir.
create function public.finish_youth_training(p_training uuid, p_profile jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_training public.youth_trainings%rowtype;
  v_first text := btrim(p_profile ->> 'first_name');
  v_last text := btrim(p_profile ->> 'last_name');
  v_appearance jsonb := p_profile -> 'appearance';
  v_attributes jsonb;
  v_shirt smallint;
  v_player uuid;
begin
  perform pg_advisory_xact_lock(140, 0);
  select * into v_training from public.youth_trainings
    where id = p_training and status = 'training' and completes_at <= clock_timestamp()
    for update;
  if not found then return null; end if;

  if (char_length(v_first) between 2 and 20) is not true or (char_length(v_last) between 2 and 20) is not true
    or jsonb_typeof(v_appearance) is distinct from 'object' then
    raise exception 'Akademi oyuncusu bilgileri geçersiz.';
  end if;

  perform 1 from public.clubs where id = v_training.club_id for update;
  if (select count(*) from public.players where club_id = v_training.club_id) >= 30 then
    return null;
  end if;

  select jsonb_object_agg(key, v_training.attribute_value) into v_attributes
    from unnest(array[
      'finishing', 'shotPower', 'passing', 'dribbling', 'crossing', 'tackling', 'marking', 'heading',
      'pace', 'strength', 'stamina', 'positioning', 'decisions', 'leadership',
      'reflexes', 'handling', 'goalkeeperPositioning'
    ]) as keys(key);

  select n into v_shirt from generate_series(1, 99) as numbers(n)
    where not exists (select 1 from public.players p where p.club_id = v_training.club_id and p.shirt_number = n)
    order by n limit 1;

  insert into public.players (club_id, first_name, last_name, role, position, age, shirt_number, appearance, attributes)
    values (v_training.club_id, v_first, v_last, v_training.role, public.player_role_line(v_training.role),
      16, v_shirt, v_appearance, v_attributes)
    returning id into v_player;

  update public.youth_trainings set status = 'done', player_id = v_player, finished_at = clock_timestamp()
    where id = v_training.id;
  return v_player;
end;
$$;

revoke execute on function public.youth_training_hours(integer), public.youth_attribute_value(integer)
  from public, anon;
revoke execute on function public.start_youth_training(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.start_youth_training(uuid, text) to authenticated;
revoke execute on function public.finish_youth_training(uuid, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.finish_youth_training(uuid, jsonb) to service_role;
