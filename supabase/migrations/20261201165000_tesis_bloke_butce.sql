-- Adil oyun (GAME_DESIGN §0, docs/SUPABASE.md): her harcama, kulübün önde olduğu açık
-- artırmalardaki bloke parayı düşmelidir. start_facility_upgrade sadece bütçeye bakıyordu:
-- bir kulüp en yüksek teklifi verip aynı parayla inşaat başlatabiliyor, artırma bitince
-- settle_auctions oyuncuyu "satılmadı" yapıyordu (rakibin satışını bedavaya engelleme).
-- Bu dosya yalnızca bütçe kontrolünü değiştirir; fonksiyonun geri kalanı
-- 20261129190000_tesis_gelistirme.sql ile aynıdır.

-- Kulübün, sonuçlanmamış açık artırmalarda en yüksek teklifi olan toplam tutar.
-- place_bid'deki hesapla aynıdır (orada teklif verilen artırma ayrıca hariç tutulur).
create function public.blocked_bid_amount(p_club uuid)
returns bigint
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(top_bid.amount), 0)::bigint
    from public.auctions a
    cross join lateral (
      select b.club_id, b.amount from public.bids b
        where b.auction_id = a.id order by b.amount desc limit 1
    ) top_bid
    where a.status = 'open' and top_bid.club_id = p_club;
$$;

revoke execute on function public.blocked_bid_amount(uuid)
  from public, anon, authenticated, service_role;

create or replace function public.start_facility_upgrade(p_club uuid, p_type text)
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
  -- Önde olunan açık artırmalardaki bloke para harcanamaz (kulüp satırı kilitli; place_bid de aynı satırı kilitler).
  if v_budget - public.blocked_bid_amount(p_club) < v_cost then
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
