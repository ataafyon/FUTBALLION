create or replace function public.create_world(p_name text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_manager uuid := auth.uid();
  v_world uuid;
  v_code text;
  v_bytes bytea;
  v_alphabet constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
begin
  if not public.is_approved() then
    raise exception 'Üyelik onayı gerekli.' using errcode = '42501';
  end if;
  if not public.is_membership_admin() then
    raise exception 'Dünya kurma yalnızca yöneticilere açık.' using errcode = '42501';
  end if;
  if (char_length(btrim(p_name)) between 3 and 40) is not true then
    raise exception 'Dünya adı 3–40 karakter olmalı.' using errcode = 'P2001';
  end if;

  loop
    v_bytes := uuid_send(gen_random_uuid());
    select string_agg(substr(v_alphabet, 1 + get_byte(v_bytes, i) % 36, 1), '' order by i)
      into v_code from generate_series(0, 5) as bytes(i);
    insert into public.worlds (name, invite_code, created_by)
      values (btrim(p_name), v_code, v_manager)
      on conflict (invite_code) do nothing returning id into v_world;
    exit when found;
  end loop;

  insert into public.leagues (world_id, tier, name)
    select v_world, tier, tier || '. Lig' from generate_series(1, 3) as tiers(tier);
  return v_world;
end;
$$;
