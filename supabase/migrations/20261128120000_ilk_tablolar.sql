-- FUTBALLION — ilk veritabanı şeması (#3, K2)
-- Tipler: packages/shared/src · Kurallar: docs/GAME_DESIGN.md
--
-- Güvenlik ilkesi (AGENTS.md): önemli kararlar sunucuda verilir.
--  * Herkes sadece üyesi olduğu dünyanın verisini OKUYABİLİR.
--  * Tarayıcıdan sadece şunlar DEĞİŞTİRİLEBİLİR: kendi profili, kendi kulübünün logosu/formaları,
--    kendi oyuncularının adı/forma no/görünümü ve kendi taktiği.
--  * Kulüp kurma, dünyaya katılma, maç sonucu, para, özellikler, transfer… sadece sunucu
--    fonksiyonlarıyla (security definer / service role) yazılır. Bunlar sonraki kartlarda eklenecek.
--
-- Bu dosya yüklendikten sonra DEĞİŞTİRİLMEZ; değişiklik için yeni migration eklenir.

-- ---------------------------------------------------------------------------
-- Menajer profilleri (auth.users ile birebir)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 3 and 20),
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Kayıt olunca profil otomatik açılır. Menajer adı, kayıt sırasında
-- options.data.display_name ile gönderilir.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'Menajer')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Dünya → 3 lig → 16'şar kulüp
-- ---------------------------------------------------------------------------
create table public.worlds (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 40),
  invite_code text not null unique check (invite_code ~ '^[A-Z0-9]{6}$'),
  season_number integer not null default 1 check (season_number >= 1),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.leagues (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references public.worlds (id) on delete cascade,
  tier smallint not null check (tier between 1 and 3),
  name text not null,
  unique (world_id, tier)
);

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references public.worlds (id) on delete cascade,
  league_id uuid not null references public.leagues (id) on delete restrict,
  name text not null check (char_length(name) between 3 and 24),
  short_name text not null check (short_name ~ '^[A-ZÇĞİÖŞÜ]{3}$'),
  crest jsonb not null,
  kits jsonb not null,
  -- null = kulübü bot yönetiyor
  manager_id uuid references public.profiles (id) on delete set null,
  budget bigint not null default 0,
  facilities jsonb not null,
  created_at timestamptz not null default now()
);

create index clubs_world_idx on public.clubs (world_id);
create index clubs_league_idx on public.clubs (league_id);
-- Bir kişi her dünyada tek kulüp yönetir (GAME_DESIGN §1).
create unique index clubs_one_per_manager on public.clubs (world_id, manager_id) where manager_id is not null;
-- Aynı dünyada iki kulüp aynı adı taşıyamaz.
create unique index clubs_unique_name on public.clubs (world_id, lower(name));

-- ---------------------------------------------------------------------------
-- Oyuncular
-- ---------------------------------------------------------------------------
create table public.players (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  first_name text not null check (char_length(first_name) between 2 and 20),
  last_name text not null check (char_length(last_name) between 2 and 20),
  position text not null check (position in ('GK', 'DF', 'MF', 'FW')),
  -- Kuruluşta 17–34; yaşlandıkça artar (emeklilik kuralı sonra).
  age smallint not null check (age between 17 and 45),
  shirt_number smallint not null check (shirt_number between 1 and 99),
  appearance jsonb not null,
  attributes jsonb not null,
  condition smallint not null default 100 check (condition between 0 and 100),
  morale smallint not null default 70 check (morale between 0 and 100),
  injury jsonb,
  suspension_matches smallint not null default 0 check (suspension_matches >= 0),
  yellow_cards smallint not null default 0 check (yellow_cards >= 0),
  salary bigint not null default 0 check (salary >= 0),
  contract_years smallint not null default 3 check (contract_years >= 0),
  created_at timestamptz not null default now(),
  unique (club_id, shirt_number) deferrable initially immediate
);

create index players_club_idx on public.players (club_id);

-- ---------------------------------------------------------------------------
-- Fikstür (packages/league üretir, sunucu yazar)
-- ---------------------------------------------------------------------------
create table public.fixtures (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues (id) on delete cascade,
  season integer not null,
  round smallint not null check (round between 1 and 30),
  kickoff_at timestamptz not null,
  home_club_id uuid not null references public.clubs (id) on delete cascade,
  away_club_id uuid not null references public.clubs (id) on delete cascade,
  seed bigint not null,
  -- Oynanmadıysa null (MatchResult)
  result jsonb,
  check (home_club_id <> away_club_id)
);

create index fixtures_league_season_idx on public.fixtures (league_id, season, round);
create index fixtures_kickoff_idx on public.fixtures (kickoff_at) where result is null;

-- ---------------------------------------------------------------------------
-- Taktik (kulüp başına bir tane)
-- ---------------------------------------------------------------------------
create table public.tactics (
  club_id uuid primary key references public.clubs (id) on delete cascade,
  formation text not null default '4-4-2'
    check (formation in ('4-4-2', '4-3-3', '4-2-3-1', '3-5-2', '5-3-2', '4-5-1', '3-4-3')),
  starting_eleven uuid[] not null default '{}',
  substitutes uuid[] not null default '{}',
  instructions jsonb not null default
    '{"style":"balanced","pressing":"medium","tempo":"medium","defensiveLine":"medium","passing":"mixed"}',
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Yardımcı fonksiyonlar (RLS içinde kullanılır)
-- ---------------------------------------------------------------------------

-- Giriş yapan kişi bu dünyada bir kulüp yönetiyor mu veya dünyayı o mu kurdu?
create function public.is_world_member(target_world uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.clubs c
    where c.world_id = target_world and c.manager_id = (select auth.uid())
  ) or exists (
    select 1 from public.worlds w
    where w.id = target_world and w.created_by = (select auth.uid())
  );
$$;

-- Giriş yapan kişi bu kulübün menajeri mi?
create function public.is_club_manager(target_club uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.clubs c
    where c.id = target_club and c.manager_id = (select auth.uid())
  );
$$;

-- ---------------------------------------------------------------------------
-- Satır düzeyi güvenlik (RLS)
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.worlds   enable row level security;
alter table public.leagues  enable row level security;
alter table public.clubs    enable row level security;
alter table public.players  enable row level security;
alter table public.fixtures enable row level security;
alter table public.tactics  enable row level security;

-- Giriş yapmamış ziyaretçi hiçbir oyun verisine erişemez.
revoke all on public.profiles, public.worlds, public.leagues, public.clubs,
  public.players, public.fixtures, public.tactics from anon;

-- Giriş yapmış kişiler için önce tüm yazma yetkisini kapat, sonra sadece izin verilenleri aç.
revoke insert, update, delete on public.profiles, public.worlds, public.leagues, public.clubs,
  public.players, public.fixtures, public.tactics from authenticated;

-- Profiller: herkes menajer adlarını görebilir (lig tablosu vb.), sadece kendi adını değiştirir.
create policy "profiles: giriş yapan okur" on public.profiles
  for select to authenticated using (true);
grant update (display_name, last_active_at) on public.profiles to authenticated;
create policy "profiles: kendi profilini günceller" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Dünya/lig/kulüp/oyuncu/fikstür: sadece üyesi olunan dünya okunur.
create policy "worlds: üye okur" on public.worlds
  for select to authenticated using (public.is_world_member(id));

create policy "leagues: üye okur" on public.leagues
  for select to authenticated using (public.is_world_member(world_id));

create policy "clubs: üye okur" on public.clubs
  for select to authenticated using (public.is_world_member(world_id));

create policy "players: üye okur" on public.players
  for select to authenticated using (
    exists (select 1 from public.clubs c where c.id = club_id and public.is_world_member(c.world_id))
  );

create policy "fixtures: üye okur" on public.fixtures
  for select to authenticated using (
    exists (select 1 from public.leagues l where l.id = league_id and public.is_world_member(l.world_id))
  );

-- Kulüp: menajer sadece logo ve forma renklerini değiştirebilir (ad, bütçe, lig… sunucuda).
grant update (crest, kits) on public.clubs to authenticated;
create policy "clubs: menajer kendi kulübünü günceller" on public.clubs
  for update to authenticated
  using (manager_id = (select auth.uid()))
  with check (manager_id = (select auth.uid()));

-- Oyuncu: kuruluştan sonra sadece isim, forma no ve görünüm değişebilir (GAME_DESIGN §2).
grant update (first_name, last_name, shirt_number, appearance) on public.players to authenticated;
create policy "players: menajer kendi oyuncusunu günceller" on public.players
  for update to authenticated
  using (public.is_club_manager(club_id))
  with check (public.is_club_manager(club_id));

-- Taktik: menajer kendi taktiğini okur ve yazar. (Rakibin taktiği gizli.)
grant insert, update on public.tactics to authenticated;
create policy "tactics: menajer okur" on public.tactics
  for select to authenticated using (public.is_club_manager(club_id));
create policy "tactics: menajer ekler" on public.tactics
  for insert to authenticated with check (public.is_club_manager(club_id));
create policy "tactics: menajer günceller" on public.tactics
  for update to authenticated
  using (public.is_club_manager(club_id))
  with check (public.is_club_manager(club_id));
