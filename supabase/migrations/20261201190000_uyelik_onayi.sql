begin;

alter table public.profiles
  add column username text,
  add column approval_status text not null default 'pending'
    check (approval_status in ('pending', 'approved', 'rejected')),
  add column reviewed_by uuid references public.profiles(id) on delete set null,
  add column reviewed_at timestamptz,
  add column is_admin boolean not null default false;

create function public.valid_member_username(value text)
returns boolean language sql immutable strict set search_path = ''
as $$
  select value collate "C" ~ '^[a-z0-9_.]{3,20}$'
    and value not in ('admin', 'administrator', 'yonetici', 'futballion', 'destek', 'support', 'moderator', 'mod');
$$;

create unique index profiles_username_lower_key on public.profiles (lower(username collate "C"));

-- En eski profil temel adı alır. Çakışmada sayısal ek 20 karaktere sığdırılır.
do $$
declare
  member record;
  base text;
  candidate text;
  suffix integer;
begin
  for member in select id, display_name from public.profiles order by created_at, id loop
    base := rpad(regexp_replace(lower(member.display_name collate "C"), '[^a-z0-9_.]', '_', 'g'),
      greatest(3, char_length(member.display_name)), '_');
    candidate := base;
    suffix := 0;
    while not public.valid_member_username(candidate)
      or exists (select 1 from public.profiles where lower(username collate "C") = candidate)
    loop
      suffix := suffix + 1;
      candidate := left(base, 20 - length(suffix::text)) || suffix::text;
    end loop;
    update public.profiles set username = candidate, approval_status = 'approved' where id = member.id;
  end loop;
end;
$$;

alter table public.profiles alter column username set not null,
  add constraint profiles_username_valid check (public.valid_member_username(username));
create index profiles_approval_status_created_idx on public.profiles (approval_status, created_at, id);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  member_name text := lower(btrim(new.raw_user_meta_data ->> 'username') collate "C");
begin
  if public.valid_member_username(member_name) is not true
    or new.email is distinct from member_name || '@uye.futballion.invalid' then
    raise exception 'Geçersiz kullanıcı adı.' using errcode = '22023';
  end if;

  insert into public.profiles (id, username, display_name, approval_status)
  values (new.id, member_name, member_name, 'pending');
  return new;
end;
$$;

create function public.is_approved()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and approval_status = 'approved'
  );
$$;

create function public.is_membership_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and approval_status = 'approved' and is_admin
  );
$$;

create function public.review_member(target uuid, decision text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_membership_admin() then
    raise exception 'Bu işlem için yönetici olmalısın.' using errcode = '42501';
  end if;
  if decision is null or decision not in ('approved', 'rejected') then
    raise exception 'Geçersiz üyelik kararı.' using errcode = '22023';
  end if;

  update public.profiles
  set approval_status = decision, reviewed_by = auth.uid(), reviewed_at = now()
  where id = target and (approval_status = 'pending'
    or (approval_status = 'rejected' and decision = 'approved'));
end;
$$;

revoke execute on function public.is_approved(), public.is_membership_admin(),
  public.review_member(uuid, text) from public, anon, authenticated;
grant execute on function public.is_approved(), public.is_membership_admin(),
  public.review_member(uuid, text) to authenticated;

revoke insert, update, delete on public.profiles from public, anon, authenticated;
revoke update (username, approval_status, reviewed_by, reviewed_at, is_admin)
  on public.profiles from public, anon, authenticated;
grant update (display_name, last_active_at) on public.profiles to authenticated;

drop policy "profiles: giriş yapan okur" on public.profiles;
create policy profiles_member_or_admin_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_membership_admin()));
alter policy "profiles: kendi profilini günceller" on public.profiles
  using (id = (select auth.uid()) and (select public.is_approved()))
  with check (id = (select auth.uid()) and (select public.is_approved()));

alter policy "tactics: menajer ekler" on public.tactics
  with check ((select public.is_approved()) and public.is_club_manager(club_id));
alter policy "tactics: menajer günceller" on public.tactics
  using ((select public.is_approved()) and public.is_club_manager(club_id))
  with check ((select public.is_approved()) and public.is_club_manager(club_id));
alter policy "world_waitlist: menajer siler" on public.world_waitlist
  using ((select public.is_approved()) and manager_id = (select auth.uid()));
alter policy training_plan_insert on public.training_plans
  with check ((select public.is_approved()) and public.is_club_manager(club_id));
alter policy training_plan_update on public.training_plans
  using ((select public.is_approved()) and public.is_club_manager(club_id))
  with check ((select public.is_approved()) and public.is_club_manager(club_id));
-- Kulüp ve oyuncu yazma izinleri 20261201170000 ile kaldırıldı; transferde doğrudan yazma izni yok.

-- Güncel RPC gövdelerine giriş denetimi eklenir. İmzalar, sahiplik ve izinler korunur.
do $$
declare
  rpc regprocedure;
  definition text;
  guarded text;
  approval_guard text;
begin
  foreach rpc in array array[
    'public.create_world(text)'::regprocedure,
    'public.join_world(text,jsonb,jsonb)'::regprocedure,
    'public.assign_world_club(uuid,uuid,uuid,jsonb,boolean)'::regprocedure,
    'public.place_bid(uuid,bigint)'::regprocedure,
    'public.start_facility_upgrade(uuid,text)'::regprocedure,
    'public.submit_fixture_intervention(uuid,uuid,uuid,jsonb)'::regprocedure,
    'public.training_calendar(uuid,date)'::regprocedure,
    'public.save_training_session(uuid,uuid,timestamptz,integer,uuid[],text,text,boolean)'::regprocedure,
    'public.save_training_schedule(uuid,integer[],integer,integer,uuid[],text,text)'::regprocedure
  ] loop
    definition := pg_get_functiondef(rpc);
    approval_guard := case when rpc = 'public.assign_world_club(uuid,uuid,uuid,jsonb,boolean)'::regprocedure then
      '(auth.uid() is not null and not public.is_approved()) or not exists (select 1 from public.profiles where id = p_manager and approval_status = ''approved'')'
    else 'not public.is_approved()' end;

    guarded := regexp_replace(definition, E'\\r?\\nbegin\\r?\\n', format(E'\nbegin\n  if %s then\n    raise exception ''Üyelik onayı gerekli.'' using errcode = ''42501'';\n  end if;\n', approval_guard), 'i');
    if guarded = definition then
      raise exception 'Üyelik denetimi eklenemedi: %', rpc;
    end if;
    execute guarded;
  end loop;
end;
$$;

commit;
