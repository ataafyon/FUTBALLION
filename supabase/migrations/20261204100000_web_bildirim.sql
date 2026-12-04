-- GEL-06 (#309): tarayıcı bildirimleri (web push).
-- push_subscriptions: cihaz abonelikleri; kullanıcı yalnızca KENDİ aboneliğini görür/ekler/siler.
-- notification_settings: tür bazında aç/kapa ve gece sessizliği; kullanıcı yalnızca kendininkini yönetir.
-- notification_outbox: gönderilecek bildirimler; istemci hiç erişemez, yalnızca sunucu (service_role) yazar.

create table public.push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) between 1 and 200),
  auth text not null check (length(auth) between 1 and 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from public, anon, authenticated;
grant select, insert, delete on public.push_subscriptions to authenticated;
grant select, delete on public.push_subscriptions to service_role;

create policy own_push_subscriptions_select on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());
create policy own_push_subscriptions_insert on public.push_subscriptions
  for insert to authenticated with check (user_id = auth.uid());
create policy own_push_subscriptions_delete on public.push_subscriptions
  for delete to authenticated using (user_id = auth.uid());

create table public.notification_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  disabled_types text[] not null default '{}' check (cardinality(disabled_types) <= 20),
  quiet_start smallint not null default 23 check (quiet_start between 0 and 23),
  quiet_end smallint not null default 8 check (quiet_end between 0 and 23),
  -- Saatlik sınır sayacı: yalnızca sunucu yazar (istemciye sütun yetkisi yok).
  window_start timestamptz,
  window_sent smallint not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.notification_settings enable row level security;
revoke all on public.notification_settings from public, anon, authenticated;
grant select (user_id, disabled_types, quiet_start, quiet_end) on public.notification_settings to authenticated;
grant insert (user_id, disabled_types, quiet_start, quiet_end) on public.notification_settings to authenticated;
grant update (disabled_types, quiet_start, quiet_end, updated_at) on public.notification_settings to authenticated;
grant select, insert, update on public.notification_settings to service_role;

create policy own_notification_settings_select on public.notification_settings
  for select to authenticated using (user_id = auth.uid());
create policy own_notification_settings_insert on public.notification_settings
  for insert to authenticated with check (user_id = auth.uid());
create policy own_notification_settings_update on public.notification_settings
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.notification_outbox (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (length(type) <= 40),
  -- Aynı olay iki kez kuyruğa girmez (cron iki kez çalışsa da).
  dedupe_key text not null unique check (length(dedupe_key) <= 200),
  title text not null check (length(title) <= 120),
  body text not null check (length(body) <= 600),
  link text not null check (link ~ '^/' and length(link) <= 200),
  priority text not null check (priority in ('low', 'high')),
  -- Bu andan önce gönderilmez (ör. maç sonucu: yayının bittiği an).
  not_before timestamptz not null,
  expires_at timestamptz not null,
  claimed_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index notification_outbox_pending_idx on public.notification_outbox (not_before) where sent_at is null;

alter table public.notification_outbox enable row level security;
revoke all on public.notification_outbox from public, anon, authenticated;
grant select, insert, update, delete on public.notification_outbox to service_role;

-- Bekleyen bildirimleri sahiplenir. İki cron aynı anda çalışırsa aynı satırı ikisi birden alamaz
-- (skip locked); takılan bir sahiplenme 10 dk sonra yeniden alınabilir.
create function public.claim_notification_outbox(cutoff timestamptz, max_rows integer default 500)
returns setof public.notification_outbox
language sql
security definer
set search_path = ''
as $$
  update public.notification_outbox o
     set claimed_at = cutoff
   where o.id in (
     select id from public.notification_outbox
      where sent_at is null
        and not_before <= cutoff
        and (claimed_at is null or claimed_at < cutoff - interval '10 minutes')
      order by not_before, id
      limit least(greatest(max_rows, 1), 1000)
      for update skip locked
   )
  returning o.*;
$$;

revoke all on function public.claim_notification_outbox(timestamptz, integer) from public, anon, authenticated;
grant execute on function public.claim_notification_outbox(timestamptz, integer) to service_role;
