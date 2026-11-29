-- #243 ile gelen 4 yeni diziliş (4-1-4-1, 4-1-2-1-2, 5-4-1, 3-4-2-1) taktik tablosunda da kaydedilebilsin.
alter table public.tactics drop constraint if exists tactics_formation_check;
alter table public.tactics add constraint tactics_formation_check check (formation in (
  '4-4-2', '4-3-3', '4-2-3-1', '3-5-2', '5-3-2', '4-5-1', '3-4-3',
  '4-1-4-1', '4-1-2-1-2', '5-4-1', '3-4-2-1'
));
