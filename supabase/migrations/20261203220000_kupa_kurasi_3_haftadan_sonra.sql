-- Kupa kurası ligin 3. haftası oynandıktan sonra çekilir (son 16 yine 4. haftanın ertesi günü).
-- İlk tur saati geçmişse (sezon ortasında) o sezon kupa yapılmaz.
create or replace function public.ensure_season_cups(p_world uuid)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_season integer;
  v_league uuid;
  v_kickoff timestamptz;
  v_ids uuid[];
  v_created integer := 0;
  i integer;
begin
  select season_number into v_season from public.worlds where id = p_world for no key update;
  if not found then return 0; end if;
  for v_league in
    select l.id from public.leagues l where l.world_id = p_world and l.active
      and (select count(*) from public.clubs c where c.league_id = l.id) = 16
      and not exists (select 1 from public.fixtures f
        where f.league_id = l.id and f.season = v_season and f.kind = 'cup')
    order by l.tier
  loop
    -- Kura ligin 3. haftası tamamen oynandıktan sonra çekilir.
    continue when (select count(*) from public.fixtures f
      where f.league_id = v_league and f.season = v_season and f.kind = 'league' and f.round = 3
        and f.result is not null) <> 8;
    v_kickoff := public.cup_kickoff(v_league, v_season, 1);
    continue when v_kickoff is null or v_kickoff <= statement_timestamp() + interval '1 hour';
    v_ids := array(select c.id from public.clubs c where c.league_id = v_league order by gen_random_uuid());
    for i in 0..7 loop
      insert into public.fixtures (league_id, season, round, kickoff_at, home_club_id, away_club_id, kind, cup_slot)
        values (v_league, v_season, 1, v_kickoff, v_ids[2 * i + 1], v_ids[2 * i + 2], 'cup', i);
    end loop;
    v_created := v_created + 1;
  end loop;
  return v_created;
end;
$$;
