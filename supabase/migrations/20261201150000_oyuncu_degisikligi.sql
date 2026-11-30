begin;

alter table public.tactics
  add column substitution_plan jsonb not null default '[]'::jsonb;

-- Mevcut sahiplik RLS kuralları bu sütun için de geçerlidir.
grant select (substitution_plan), insert (substitution_plan), update (substitution_plan)
  on public.tactics to authenticated;
revoke select (substitution_plan), insert (substitution_plan), update (substitution_plan)
  on public.tactics from anon;

create function public.validate_tactic_substitution_plan()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  rule jsonb;
  outgoing uuid;
  incoming uuid;
  outgoing_position text;
  incoming_position text;
begin
  if jsonb_typeof(new.substitution_plan) is distinct from 'array' then
    raise exception 'Değişiklik planı bir liste olmalıdır.' using errcode = '23514';
  end if;

  if jsonb_array_length(new.substitution_plan) > 5 then
    raise exception 'En fazla beş değişiklik kuralı eklenebilir.' using errcode = '23514';
  end if;

  for rule in select value from jsonb_array_elements(new.substitution_plan)
  loop
    if jsonb_typeof(rule) is distinct from 'object'
      or jsonb_typeof(rule->'outgoingId') is distinct from 'string'
      or jsonb_typeof(rule->'incomingId') is distinct from 'string'
      or jsonb_typeof(rule->'minute') is distinct from 'number'
      or coalesce(rule->>'condition', '') not in ('minute', 'leading', 'fitness')
      or rule - array['outgoingId', 'incomingId', 'minute', 'condition', 'threshold'] <> '{}'::jsonb then
      raise exception 'Değişiklik kuralı geçersiz.' using errcode = '23514';
    end if;

    if (rule->>'minute')::numeric not between 1 and 90
      or mod((rule->>'minute')::numeric, 1) <> 0 then
      raise exception 'Değişiklik dakikası 1 ile 90 arasında olmalıdır.' using errcode = '23514';
    end if;

    if rule->>'condition' = 'fitness' then
      if jsonb_typeof(rule->'threshold') is distinct from 'number' then
        raise exception 'Kondisyon eşiği zorunludur.' using errcode = '23514';
      end if;
      if (rule->>'threshold')::numeric not between 1 and 100
        or mod((rule->>'threshold')::numeric, 1) <> 0 then
        raise exception 'Kondisyon eşiği 1 ile 100 arasında olmalıdır.' using errcode = '23514';
      end if;
    elsif rule ? 'threshold' then
      raise exception 'Kondisyon eşiği yalnızca kondisyon kuralında kullanılabilir.' using errcode = '23514';
    end if;

    outgoing := (rule->>'outgoingId')::uuid;
    incoming := (rule->>'incomingId')::uuid;
    if (outgoing = any(new.starting_eleven)) is not true
      or (incoming = any(new.substitutes)) is not true then
      raise exception 'Çıkan oyuncu ilk 11, giren oyuncu kendi yedeklerin arasından seçilmelidir.'
        using errcode = '23514';
    end if;

    select position into outgoing_position from public.players where id = outgoing and club_id = new.club_id;
    select position into incoming_position from public.players where id = incoming and club_id = new.club_id;
    if outgoing_position is null or incoming_position is null
      or (outgoing_position = 'GK') <> (incoming_position = 'GK') then
      raise exception 'Oyuncu değişikliği kadro veya kaleci kuralına uymuyor.' using errcode = '23514';
    end if;
  end loop;
  return new;
end;
$$;

create trigger validate_tactic_substitution_plan
before insert or update on public.tactics
for each row execute function public.validate_tactic_substitution_plan();

-- Maç olayları ve oyuncu dakikaları mevcut sunucu RPC'si ile fixtures.result içinde saklanır.
commit;
