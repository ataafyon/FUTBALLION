-- GEL-13 (#316): cihaz hata takibi. Kişisel veri yok: kullanıcı kimliği, e-posta, IP, tam URL saklanmaz.
-- Üyeler tabloyu okuyamaz ve doğrudan yazamaz; yalnızca report_client_error() ile, sunucudaki hız
-- sınırına tabi olarak ekler. Kayıtlar 30 gün sonra silinir. Özeti yalnızca yönetici görür.
begin;

create table public.client_errors (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('error', 'unhandledrejection', 'react', 'webglcontextlost', 'performance')),
  message text not null default '' check (char_length(message) <= 300),
  stack text not null default '' check (char_length(stack) <= 2000),
  path text not null default '' check (char_length(path) <= 200),
  browser text not null default '' check (char_length(browser) <= 40),
  os text not null default '' check (char_length(os) <= 40),
  renderer text not null default '' check (char_length(renderer) <= 120),
  quality text not null default '' check (char_length(quality) <= 16),
  fps real check (fps is null or (fps >= 0 and fps <= 1000)),
  quality_drops smallint check (quality_drops is null or (quality_drops >= 0 and quality_drops <= 10))
);
create index client_errors_created_idx on public.client_errors (created_at);

alter table public.client_errors enable row level security;
-- Politika yok: üyeler okuyamaz ve doğrudan ekleyemez. Ekleme yalnızca aşağıdaki fonksiyonla.
revoke all on public.client_errors from public, anon, authenticated;

-- Hız sınırı sayacı: kişi başına dakikalık pencere. Raporla ilişkilendirilmez (raporda kullanıcı kimliği yok).
create table public.client_error_quota (
  user_id uuid primary key references auth.users (id) on delete cascade,
  window_start timestamptz not null,
  sent smallint not null default 0
);
alter table public.client_error_quota enable row level security;
revoke all on public.client_error_quota from public, anon, authenticated;

create function public.report_client_error(report jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  allowed boolean;
begin
  if caller is null or jsonb_typeof(report) is distinct from 'object' then
    return false;
  end if;

  -- Kişi başına dakikada en çok 5 rapor (sunucuda; istemciye güvenilmez).
  insert into public.client_error_quota as q (user_id, window_start, sent)
    values (caller, now(), 1)
    on conflict (user_id) do update set
      window_start = case when q.window_start < now() - interval '1 minute' then now() else q.window_start end,
      sent = case when q.window_start < now() - interval '1 minute' then 1 else q.sent + 1 end
    returning sent <= 5 into allowed;
  if not allowed then
    return false;
  end if;

  insert into public.client_errors (kind, message, stack, path, browser, os, renderer, quality, fps, quality_drops)
  values (
    case when report->>'kind' in ('error', 'unhandledrejection', 'react', 'webglcontextlost', 'performance')
      then report->>'kind' else 'error' end,
    left(coalesce(report->>'message', ''), 300),
    left(coalesce(report->>'stack', ''), 2000),
    -- Sorgu dizesi ve parça asla saklanmaz.
    left(split_part(split_part(coalesce(report->>'path', ''), '?', 1), '#', 1), 200),
    left(coalesce(report->>'browser', ''), 40),
    left(coalesce(report->>'os', ''), 40),
    left(coalesce(report->>'renderer', ''), 120),
    left(coalesce(report->>'quality', ''), 16),
    case when jsonb_typeof(report->'fps') = 'number' then least(greatest((report->>'fps')::real, 0), 1000) end,
    case when jsonb_typeof(report->'qualityDrops') = 'number'
      then least(greatest((report->>'qualityDrops')::numeric, 0), 10)::smallint end
  );

  -- Saklama süresi: 30 gün.
  delete from public.client_errors where created_at < now() - interval '30 days';
  return true;
end;
$$;

-- Yönetici özeti: son 7 günün en sık 20 hatası, tarayıcı ve işletim sistemi kırılımıyla.
create function public.client_error_summary()
returns table (kind text, message text, browser text, os text, renderer text, occurrences bigint, last_seen timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_membership_admin() then
    raise exception 'Bu işlem için yönetici olmalısın.' using errcode = '42501';
  end if;
  return query
    select e.kind, e.message, e.browser, e.os, e.renderer, count(*) as occurrences, max(e.created_at) as last_seen
    from public.client_errors e
    where e.created_at >= now() - interval '7 days'
    group by e.kind, e.message, e.browser, e.os, e.renderer
    order by occurrences desc, last_seen desc
    limit 20;
end;
$$;

revoke execute on function public.report_client_error(jsonb), public.client_error_summary() from public, anon, authenticated;
grant execute on function public.report_client_error(jsonb), public.client_error_summary() to authenticated;

commit;
