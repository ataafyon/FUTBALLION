-- Kondisyon double precision; PostgREST okurken 15 basamağa yuvarladığı için (73.7142857142857)
-- birebir karşılaştırma bazı oyuncularda hiç tutmuyor ve antrenman + maç günü kilitleniyor.
-- Yalnızca kondisyon karşılaştırması 1e-6 toleransla yapılır; fonksiyonun geri kalanı 20261201230000_enerji.sql ile aynı.
create or replace function public.apply_training_session(target_session uuid, player_updates jsonb)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  session public.training_sessions;
  updated integer;
begin
  select * into session from public.training_sessions where id = target_session;
  if not found then return false; end if;
  perform 1 from public.training_schedules where club_id = session.club_id for update;
  select * into session from public.training_sessions where id = target_session for update;
  if not found or session.cancelled or session.processed_at is not null
    or session.starts_at + session.duration * interval '1 minute' > clock_timestamp() then return false; end if;

  if exists (
    select 1 from public.fixtures f where session.club_id in (f.home_club_id, f.away_club_id)
      and f.result is null and f.kickoff_at < session.starts_at + session.duration * interval '1 minute'
  ) then return false; end if;

  update public.players p set attributes = changes.attributes, condition = changes.condition,
    condition_updated_at = greatest(p.condition_updated_at, session.starts_at + session.duration * interval '1 minute'),
    injury = case when changes.injured and coalesce((p.injury->>'matchesRemaining')::integer, 0) = 0
      then '{"matchesRemaining":1}'::jsonb else p.injury end
  from jsonb_to_recordset(player_updates) as changes(
    id uuid, age smallint, previous_attributes jsonb, previous_condition double precision, previous_condition_updated_at timestamptz,
    attributes jsonb, condition double precision, injured boolean
  )
  where p.id = changes.id and p.club_id = session.club_id
    and (cardinality(session.player_ids) = 0 or p.id = any(session.player_ids))
    and p.age = changes.age and p.attributes = changes.previous_attributes and abs(p.condition - changes.previous_condition) < 1e-6
    and (changes.previous_condition_updated_at is null
      or p.condition_updated_at = changes.previous_condition_updated_at);
  get diagnostics updated = row_count;
  if updated <> jsonb_array_length(player_updates) or updated <> (
    select count(*) from public.players p where p.club_id = session.club_id
      and (cardinality(session.player_ids) = 0 or p.id = any(session.player_ids))
  ) then raise exception 'Antrenman sırasında kadro değişti. İşlem yeniden denenmeli.'; end if;
  update public.training_sessions set processed_at = clock_timestamp() where id = target_session;
  return true;
end;
$$;
