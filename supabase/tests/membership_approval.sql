-- Migration uygulanmış yerel Supabase üzerinde psql ile çalıştırılır.
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('33700000-0000-4000-8000-000000000001', 'test337aday@uye.futballion.invalid', '{"username":"test337aday"}'),
  ('33700000-0000-4000-8000-000000000002', 'test337rakip@uye.futballion.invalid', '{"username":"test337rakip"}'),
  ('33700000-0000-4000-8000-000000000003', 'test337ekip@uye.futballion.invalid', '{"username":"test337ekip"}');

do $$
begin
  if not exists (
    select from public.profiles where id = '33700000-0000-4000-8000-000000000001'
      and approval_status = 'pending' and username = 'test337aday' and display_name = username
  ) then raise exception 'Yeni üyelik beklemede başlamalı'; end if;
end;
$$;

update public.profiles set approval_status = 'approved'
where id in ('33700000-0000-4000-8000-000000000002', '33700000-0000-4000-8000-000000000003');
update public.profiles set is_admin = true where id = '33700000-0000-4000-8000-000000000003';

insert into public.worlds (id, name, invite_code)
values ('33700000-0000-4000-8000-000000000010', 'Deneme Dünyası', 'TST337');
insert into public.leagues (id, world_id, tier, name)
values ('33700000-0000-4000-8000-000000000011', '33700000-0000-4000-8000-000000000010', 3, 'Deneme Ligi');
insert into public.clubs (id, manager_id, world_id, league_id, name, short_name, crest, kits, facilities)
values ('33700000-0000-4000-8000-000000000012', '33700000-0000-4000-8000-000000000001',
  '33700000-0000-4000-8000-000000000010', '33700000-0000-4000-8000-000000000011',
  'Deneme Kulübü', 'DNK', '{}', '{}', '{}');

with lineup as (
  insert into public.players (club_id, first_name, last_name, position, age, shirt_number, appearance, attributes)
  select '33700000-0000-4000-8000-000000000012', 'Deneme', 'Oyuncu', case when n = 1 then 'GK' else 'DF' end,
    25, n, '{}', '{}' from generate_series(1, 11) as squad(n)
  returning id, shirt_number
)
insert into public.tactics (club_id, starting_eleven)
select '33700000-0000-4000-8000-000000000012', array_agg(id order by shirt_number) from lineup;

set local role authenticated;
select set_config('request.jwt.claim.sub', '33700000-0000-4000-8000-000000000001', true);
do $$
begin
  begin
    perform public.assign_world_club(null, null, auth.uid(), '{}', false);
    raise exception 'Bekleyen üye kulüp atayabildi';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.join_world('TST337', '{}', '[]');
    raise exception 'Bekleyen üye dünyaya katılabildi';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set approval_status = 'approved' where id = auth.uid();
    raise exception 'Üye kendi onay sütununa yazabildi';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.review_member(auth.uid(), 'approved');
    raise exception 'Yönetici olmayan üye karar verdi';
  exception when insufficient_privilege then null;
  end;
  update public.tactics set formation = formation where club_id = '33700000-0000-4000-8000-000000000012';
  if found then raise exception 'Bekleyen üye taktik yazabildi'; end if;
end;
$$;

select set_config('request.jwt.claim.sub', '33700000-0000-4000-8000-000000000002', true);
do $$
begin
  update public.tactics set formation = formation where club_id = '33700000-0000-4000-8000-000000000012';
  if found then raise exception 'Üye başka kulübün taktiğini yazabildi'; end if;
end;
$$;

select set_config('request.jwt.claim.sub', '33700000-0000-4000-8000-000000000003', true);
select public.review_member('33700000-0000-4000-8000-000000000001', 'rejected');
select public.review_member('33700000-0000-4000-8000-000000000001', 'approved');

select set_config('request.jwt.claim.sub', '33700000-0000-4000-8000-000000000001', true);
do $$
begin
  if not public.is_approved() or not exists (
    select from public.profiles where id = auth.uid() and reviewed_at is not null
      and reviewed_by = '33700000-0000-4000-8000-000000000003'
  ) then raise exception 'Yönetici kararı kaydedilmedi'; end if;

  update public.tactics set formation = formation where club_id = '33700000-0000-4000-8000-000000000012';
  if not found then raise exception 'Onaylı üye kendi taktiğini kaydedemedi'; end if;
end;
$$;

rollback;
