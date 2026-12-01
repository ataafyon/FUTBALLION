-- GEL-06 (#309) 2. parça: transfer, inşaat, sakatlık ve ceza bildirimleri.
-- Olaylar veritabanında olduğu yerde (tetikleyiciyle) kuyruğa girer; hangi yoldan gelirse gelsin kaçmaz.
-- Bildirim eklenemese bile asıl işlem (teklif, maç sonu, tesis) bozulmaz: tetikleyiciler hatayı yutar.
-- Kuyruk satırı yalnızca olayı (event jsonb) taşır; metni sunucu `@futballion/notify` şablonuyla üretir
-- (tek metin kaynağı). İstemci kuyruğa hiç erişemez; tetikleyiciler security definer.

alter table public.notification_outbox
  add column event jsonb check (event is null or (jsonb_typeof(event) = 'object' and length(event::text) <= 1000)),
  alter column title drop not null,
  alter column body drop not null,
  alter column link drop not null,
  alter column priority drop not null,
  add constraint notification_outbox_content check (
    event is not null or (title is not null and body is not null and link is not null and priority is not null)
  );

-- Kulübün menajerine (bot değilse) bir olay bildirimi ekler. Aynı anahtar ikinci kez eklenmez.
create function public.enqueue_club_notification(
  p_club uuid, p_dedupe text, p_event jsonb, p_not_before timestamptz default null
) returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notification_outbox (user_id, type, dedupe_key, event, not_before, expires_at)
  select c.manager_id, p_event ->> 'type', p_dedupe || ':' || c.manager_id, p_event,
         coalesce(p_not_before, now()), coalesce(p_not_before, now()) + interval '2 days'
    from public.clubs c
   where c.id = p_club and c.manager_id is not null
  on conflict (dedupe_key) do nothing;
$$;

revoke all on function public.enqueue_club_notification(uuid, text, jsonb, timestamptz) from public, anon, authenticated;

-- Spoiler yok: maçta olan sakatlık/kırmızı kart, kulübün süren maç yayını bitmeden bildirilmez.
create function public.club_broadcast_ends_at(p_club uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select max(s.published_at + make_interval(secs => s.duration_ms / 1000.0))
    from public.fixtures f
    join public.fixture_segments s on s.fixture_id = f.id
   where (f.home_club_id = p_club or f.away_club_id = p_club)
     and f.kickoff_at > now() - interval '6 hours';
$$;

revoke all on function public.club_broadcast_ends_at(uuid) from public, anon, authenticated;

-- Teklif geçildi: yeni teklif, önceki en yüksek teklifi veren BAŞKA kulübe bildirilir (hemen).
create function public.notify_outbid() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_previous uuid;
  v_name text;
begin
  select b.club_id into v_previous from public.bids b
   where b.auction_id = new.auction_id and b.id <> new.id and b.amount < new.amount
   order by b.amount desc limit 1;
  if v_previous is null or v_previous = new.club_id then return new; end if;
  select p.first_name || ' ' || p.last_name into v_name
    from public.auctions a join public.players p on p.id = a.player_id where a.id = new.auction_id;
  perform public.enqueue_club_notification(v_previous, 'outbid:' || new.id,
    jsonb_build_object('type', 'outbid', 'playerName', coalesce(v_name, 'Oyuncu')));
  return new;
exception when others then
  return new;
end;
$;

create trigger bids_notify_outbid after insert on public.bids
  for each row execute function public.notify_outbid();

-- Açık artırma sonucu: kazanan kulübe "kazandın", diğer teklif verenlere "kaybettin".
create function public.notify_auction_result() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_winner uuid;
  v_club uuid;
begin
  if old.status <> 'open' or new.status = 'open' then return new; end if;
  select p.first_name || ' ' || p.last_name into v_name from public.players p where p.id = new.player_id;
  if new.status = 'sold' then
    select b.club_id into v_winner from public.bids b where b.auction_id = new.id order by b.amount desc limit 1;
  end if;
  for v_club in select distinct b.club_id from public.bids b where b.auction_id = new.id loop
    perform public.enqueue_club_notification(v_club, 'auction:' || new.id,
      jsonb_build_object('type', case when v_club = v_winner then 'auction-won' else 'auction-lost' end,
        'playerName', coalesce(v_name, 'Oyuncu')));
  end loop;
  return new;
exception when others then
  return new;
end;
$;

create trigger auctions_notify_result after update of status on public.auctions
  for each row execute function public.notify_auction_result();

-- İnşaat bitti: tesis seviyesi arttığında (tamamlanma zamanı geldi).
create function public.notify_facility_complete() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type text;
  v_level integer;
begin
  for v_type, v_level in
    select f.key, (f.value ->> 'level')::integer from jsonb_each(new.facilities) f
     where (f.value ->> 'level')::integer > coalesce((old.facilities -> f.key ->> 'level')::integer, 0)
  loop
    perform public.enqueue_club_notification(new.id, 'construction:' || new.id || ':' || v_type || ':' || v_level,
      jsonb_build_object('type', 'construction-complete', 'facilityType', v_type, 'level', v_level));
  end loop;
  return new;
exception when others then
  return new;
end;
$;

create trigger clubs_notify_facility after update of facilities on public.clubs
  for each row when (old.facilities is distinct from new.facilities)
  execute function public.notify_facility_complete();

-- Sakatlık / ceza: yeni veya uzayan sakatlık, artan ceza. Maç yayını bitince gönderilir.
create function public.notify_player_unavailable() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := new.first_name || ' ' || new.last_name;
  v_injury integer := coalesce((new.injury ->> 'matchesRemaining')::integer, 0);
  v_old_injury integer := coalesce((old.injury ->> 'matchesRemaining')::integer, 0);
  v_after timestamptz;
begin
  if new.club_id is distinct from old.club_id then return new; end if;
  if v_injury > v_old_injury or new.suspension_matches > old.suspension_matches then
    v_after := greatest(now(), coalesce(public.club_broadcast_ends_at(new.club_id), now()));
  end if;
  if v_injury > v_old_injury then
    perform public.enqueue_club_notification(new.club_id, 'injury:' || new.id || ':' || to_char(now(), 'YYYYMMDDHH24MISS'),
      jsonb_build_object('type', 'injury', 'playerName', v_name, 'matches', v_injury), v_after);
  end if;
  if new.suspension_matches > old.suspension_matches then
    perform public.enqueue_club_notification(new.club_id, 'suspension:' || new.id || ':' || to_char(now(), 'YYYYMMDDHH24MISS'),
      jsonb_build_object('type', 'suspension', 'playerName', v_name, 'matches', new.suspension_matches), v_after);
  end if;
  return new;
exception when others then
  return new;
end;
$;

create trigger players_notify_unavailable after update of injury, suspension_matches on public.players
  for each row execute function public.notify_player_unavailable();

revoke all on function public.notify_outbid(), public.notify_auction_result(),
  public.notify_facility_complete(), public.notify_player_unavailable() from public, anon, authenticated;
