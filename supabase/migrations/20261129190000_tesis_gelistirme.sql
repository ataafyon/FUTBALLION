-- Süresi dolan tesisleri verilen zamana göre tamamlayan ortak hesap.
create function public.finish_due_facilities(p_facilities jsonb, p_now timestamptz)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(f.key, case
    when (f.value ->> 'upgradeCompletesAt')::timestamptz <= p_now then
      jsonb_build_object(
        'level', least((f.value ->> 'level')::integer + 1, 10),
        'upgradeCompletesAt', null
      )
    else f.value
  end), '{}'::jsonb)
  from jsonb_each(p_facilities) as f;
$$;

revoke execute on function public.finish_due_facilities(jsonb, timestamptz)
  from public, anon, authenticated, service_role;

create function public.start_facility_upgrade(p_club uuid, p_type text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_manager uuid := auth.uid();
  v_budget bigint;
  v_facilities jsonb;
  v_now timestamptz;
  v_level integer;
  v_base integer;
  v_cost bigint;
  v_deadline timestamptz;
begin
  -- packages/facilities/src/balance.ts: seviye 2 için inşaat bedelleri (AS).
  v_base := case p_type
    when 'stadium' then 120000
    when 'trainingGround' then 80000
    when 'physioClinic' then 65000
    when 'fitnessCenter' then 55000
    when 'fanShop' then 45000
    when 'youthAcademy' then 50000
  end;

  if v_base is null then
    raise exception 'Geçersiz tesis türü.' using errcode = '22023';
  end if;

  select c.budget, c.facilities
    into v_budget, v_facilities
    from public.clubs as c
    where c.id = p_club and c.manager_id = v_manager
    for update;

  if not found then
    raise exception 'Bu kulübü yönetme yetkiniz yok.' using errcode = '42501';
  end if;

  -- Kilitten sonra süreyi ölç ve cron beklemeden bitmiş inşaatları hesaba kat.
  v_now := clock_timestamp();
  v_facilities := public.finish_due_facilities(v_facilities, v_now);
  v_level := (v_facilities -> p_type ->> 'level')::integer;

  if v_level is null or v_level < 1 then
    raise exception 'Tesis seviyesi geçersiz.';
  end if;

  if v_level >= 10 then
    raise exception 'Bu tesis zaten en yüksek seviyede (10).';
  end if;

  if exists (
    select 1 from jsonb_each(v_facilities) as f
      where f.value ->> 'upgradeCompletesAt' is not null
  ) then
    raise exception 'Devam eden bir inşaat var.';
  end if;

  -- Adım = hedef seviye - 1 = mevcut seviye. Bedel = upgradeBase × adım².
  v_cost := v_base::bigint * v_level * v_level;
  if v_budget < v_cost then
    raise exception 'Bütçe yetersiz.';
  end if;

  -- Bir adım tam 24 saattir (86.400.000 ms), takvim gününden bağımsızdır.
  v_deadline := v_now + interval '24 hours' * v_level;
  v_facilities := jsonb_set(
    v_facilities,
    array[p_type],
    jsonb_build_object(
      'level', v_level,
      'upgradeCompletesAt', to_char(
        v_deadline at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
      )
    )
  );

  update public.clubs
    set budget = v_budget - v_cost, facilities = v_facilities
    where id = p_club;

  return v_facilities;
end;
$$;

revoke execute on function public.start_facility_upgrade(uuid, text)
  from public, anon, service_role;
grant execute on function public.start_facility_upgrade(uuid, text) to authenticated;

create function public.complete_facility_upgrades()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now constant timestamptz := statement_timestamp();
  v_updated_clubs integer;
begin
  update public.clubs as c
    set facilities = public.finish_due_facilities(c.facilities, v_now)
    where exists (
      select 1 from jsonb_each(c.facilities) as f
        where (f.value ->> 'upgradeCompletesAt')::timestamptz <= v_now
    );

  get diagnostics v_updated_clubs = row_count;
  return v_updated_clubs;
end;
$$;

revoke execute on function public.complete_facility_upgrades()
  from public, anon, authenticated;
grant execute on function public.complete_facility_upgrades() to service_role;
