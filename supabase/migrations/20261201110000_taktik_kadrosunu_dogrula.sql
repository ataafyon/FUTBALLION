create function public.validate_tactic_lineup()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  selected_players uuid[];
  owned_count integer;
  unavailable_count integer;
begin
  if new.starting_eleven is null
    or cardinality(new.starting_eleven) <> 11
    or array_ndims(new.starting_eleven) <> 1 then
    raise exception 'İlk 11 tam 11 oyuncu içermelidir.' using errcode = '23514';
  end if;

  if new.substitutes is null
    or cardinality(new.substitutes) > 7
    or array_ndims(new.substitutes) > 1 then
    raise exception 'En fazla 7 yedek oyuncu seçilebilir.' using errcode = '23514';
  end if;

  selected_players := new.starting_eleven || new.substitutes;
  if (select count(distinct id) from unnest(selected_players) as selected(id))
    <> cardinality(selected_players) then
    raise exception 'Oyuncu seçimleri boş olamaz ve her oyuncu yalnızca bir kez seçilebilir.'
      using errcode = '23514';
  end if;

  select count(*), count(*) filter (where injury is not null or suspension_matches > 0)
  into owned_count, unavailable_count
  from public.players
  where id = any(selected_players) and club_id = new.club_id;

  if owned_count <> cardinality(selected_players) then
    raise exception 'Taktiğe yalnızca kendi kulübünün oyuncularını ekleyebilirsin.'
      using errcode = '23514';
  end if;

  if unavailable_count > 0 then
    raise exception 'Sakat veya cezalı oyuncular taktiğe eklenemez.' using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger validate_tactic_lineup
before insert or update on public.tactics
for each row execute function public.validate_tactic_lineup();
