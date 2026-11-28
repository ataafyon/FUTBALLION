-- Sunucuda kullanımdan önce ayrı bir Supabase migration ile uygulanır.
create function public.save_matchday_result(fixture_id uuid, match_result jsonb, player_states jsonb)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  fixture public.fixtures%rowtype;
  updated_count integer;
begin
  update public.fixtures
    set result = match_result
    where id = fixture_id and result is null
    returning * into fixture;

  if not found then
    return false;
  end if;

  update public.players as player
    set condition = state.condition,
        injury = state.injury,
        suspension_matches = state.suspension_matches,
        yellow_cards = state.yellow_cards
    from jsonb_to_recordset(player_states) as state(
      id uuid, condition smallint, injury jsonb, suspension_matches smallint, yellow_cards smallint
    )
    where player.id = state.id
      and player.club_id in (fixture.home_club_id, fixture.away_club_id);

  get diagnostics updated_count = row_count;
  if updated_count <> jsonb_array_length(player_states) then
    raise exception 'Maçın oyuncu durumları kaydedilemedi.';
  end if;

  return true;
end;
$$;

revoke execute on function public.save_matchday_result(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_matchday_result(uuid, jsonb, jsonb) to service_role;
