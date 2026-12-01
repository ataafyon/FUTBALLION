-- GEL-15 eski profillere display_name'den kullanıcı adı verdi; bu adlar e-postayla eşleşmez.
-- Kayıt formu yeni kullanıcı adının boş olup olmadığını önceden sorar; böylece benzersiz dizin
-- hatası anlamsız "Database error saving new user" yerine "Bu kullanıcı adı kullanılıyor." olur.
-- Yalnızca true/false döner; profil bilgisi açılmaz.
begin;

create function public.username_available(p_username text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select not exists (
    select 1 from public.profiles
    where lower(username collate "C") = lower(btrim(p_username) collate "C")
  );
$$;

revoke execute on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

commit;
