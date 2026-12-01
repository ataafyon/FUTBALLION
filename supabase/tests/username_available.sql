-- Migration uygulanmış yerel Supabase üzerinde psql ile çalıştırılır.
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('40000000-0000-4000-8000-000000000001', 'test400@uye.futballion.invalid', '{"username":"test400"}');

set local role anon;
do $$
begin
  if public.username_available('test400') then raise exception 'Alınmış ad boş görünmemeli'; end if;
  if public.username_available(' TEST400 ') then raise exception 'Büyük harf ve boşluk aynı ad sayılmalı'; end if;
  if not public.username_available('test400bos') then raise exception 'Boş ad kullanılabilir görünmeli'; end if;
end;
$$;

rollback;
