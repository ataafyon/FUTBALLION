-- Migration uygulanmış yerel Supabase veritabanında psql ile çalıştırılır.
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('46000000-0000-4000-8000-000000000001', 'test460oyuncu@uye.futballion.invalid', '{"username":"test460oyuncu"}'),
  ('46000000-0000-4000-8000-000000000002', 'test460yonetici@uye.futballion.invalid', '{"username":"test460yonetici"}');

update public.profiles set approval_status = 'approved'
where id in ('46000000-0000-4000-8000-000000000001', '46000000-0000-4000-8000-000000000002');
update public.profiles set is_admin = true where id = '46000000-0000-4000-8000-000000000002';

set local role authenticated;
select set_config('request.jwt.claim.sub', '46000000-0000-4000-8000-000000000001', true);
do $$
begin
  perform public.create_world('Deneme Dünyası');
  raise exception 'Onaylı oyuncu dünya kurabildi.';
exception when insufficient_privilege then
  if sqlerrm <> 'Dünya kurma yalnızca yöneticilere açık.' then raise; end if;
end;
$$;

select set_config('request.jwt.claim.sub', '46000000-0000-4000-8000-000000000002', true);
select public.create_world('Deneme Dünyası');
reset role;

do $$
begin
  if not exists (
    select from public.worlds where created_by = auth.uid() and name = 'Deneme Dünyası'
  ) then raise exception 'Yönetici dünyayı kuramadı.'; end if;
end;
$$;

update public.profiles set approval_status = 'pending' where id = '46000000-0000-4000-8000-000000000002';
set local role authenticated;
do $$
begin
  perform public.create_world('Deneme Dünyası');
  raise exception 'Onay bekleyen yönetici dünya kurabildi.';
exception when insufficient_privilege then
  if sqlerrm <> 'Üyelik onayı gerekli.' then raise; end if;
end;
$$;

rollback;
