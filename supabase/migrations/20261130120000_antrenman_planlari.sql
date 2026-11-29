create table public.training_plans (
  club_id uuid primary key references public.clubs (id) on delete cascade,
  plan jsonb not null constraint training_plan_selections check (
    case when jsonb_typeof(plan) = 'object' then (
      plan - 'focus' - 'intensity' = '{}'::jsonb
      and plan->>'focus' in ('attack', 'defense', 'physical', 'mental', 'goalkeeping')
      and plan->>'intensity' in ('low', 'medium', 'high')
    ) is true else false end
  ),
  updated_at timestamptz not null default now()
);

create function public.touch_training_plan()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger training_plan_updated
  before update on public.training_plans
  for each row execute function public.touch_training_plan();

alter table public.training_plans enable row level security;
revoke all on public.training_plans from public, anon, authenticated;
grant select, insert (club_id, plan), update (plan) on public.training_plans to authenticated;
grant select on public.training_plans to service_role;

create policy training_plan_read on public.training_plans
  for select to authenticated using (public.is_club_manager(club_id));
create policy training_plan_insert on public.training_plans
  for insert to authenticated with check (public.is_club_manager(club_id));
create policy training_plan_update on public.training_plans
  for update to authenticated using (public.is_club_manager(club_id))
  with check (public.is_club_manager(club_id));

create table public.training_progress (
  club_id uuid primary key references public.clubs (id) on delete cascade,
  last_applied_on date not null
);

alter table public.training_progress enable row level security;
revoke all on public.training_progress from public, anon, authenticated;

create function public.apply_matchday_training(
  target_fixture_id uuid,
  target_club_id uuid,
  player_updates jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  match_day date;
  updated_count integer;
begin
  -- Maç kaydıyla aynı fikstür satırını kilitle.
  select (f.kickoff_at at time zone 'Europe/Istanbul')::date into match_day
    from public.fixtures f
    where f.id = target_fixture_id and f.kickoff_at <= now() and f.result is null
      and target_club_id in (f.home_club_id, f.away_club_id)
    for update;

  if not found then
    return false;
  end if;

  -- Tarih ilerlemeden özellikler yazılmaz. Hata olursa ikisi birlikte geri alınır.
  insert into public.training_progress as progress (club_id, last_applied_on)
    values (target_club_id, match_day)
    on conflict (club_id) do update set last_applied_on = excluded.last_applied_on
      where progress.last_applied_on < excluded.last_applied_on;

  if not found then
    return false;
  end if;

  if jsonb_typeof(player_updates) is distinct from 'array' then
    raise exception 'Oyuncu gelişimi verisi geçersiz.';
  end if;

  update public.players as player
    set attributes = changes.attributes
    from jsonb_to_recordset(player_updates) as changes(
      id uuid, age smallint, previous_attributes jsonb, attributes jsonb
    )
    where player.id = changes.id and player.club_id = target_club_id
      and player.age = changes.age and player.attributes = changes.previous_attributes;

  get diagnostics updated_count = row_count;
  if updated_count = 0 or updated_count <> jsonb_array_length(player_updates)
    or updated_count <> (select count(*) from public.players where club_id = target_club_id) then
    raise exception 'Antrenman sırasında kadro değişti. İşlem yeniden denenmeli.';
  end if;

  return true;
end;
$$;

revoke execute on function public.apply_matchday_training(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.apply_matchday_training(uuid, uuid, jsonb) to service_role;
