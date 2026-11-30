-- Yerel test Supabase veritabanında migration'lar uygulandıktan sonra çalıştır.
begin;
do $$
declare
  seller uuid := gen_random_uuid();
  buyer uuid := gen_random_uuid();
  duplicate_device uuid := gen_random_uuid();
  administrator uuid := gen_random_uuid();
  world uuid;
  league uuid;
  first_club uuid;
  second_club uuid;
  player uuid;
  auction uuid;
  flag text;
begin
  if has_function_privilege('authenticated', 'public.join_world(text,jsonb,jsonb)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.join_world_fairplay(text,jsonb,jsonb,uuid,text)', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.join_world_fairplay(text,jsonb,jsonb,uuid,text)', 'EXECUTE') then
    raise exception 'Dünyaya katılım RPC izinleri hatalı.';
  end if;

  insert into auth.users(id, email, raw_user_meta_data, raw_app_meta_data) values
    (seller, 'fairplay_seller@uye.futballion.invalid', '{"username":"fairplay_seller"}', '{}'),
    (buyer, 'fairplay_buyer@uye.futballion.invalid', '{"username":"fairplay_buyer"}', '{}'),
    (duplicate_device, 'fairplay_duplicate@uye.futballion.invalid', '{"username":"fairplay_duplicate"}', '{}'),
    (administrator, 'fairplay_admin@uye.futballion.invalid', '{"username":"fairplay_admin"}', '{"role":"admin"}');
  if to_regprocedure('public.is_approved()') is not null then
    update public.profiles set approval_status = 'approved'
      where id in (seller, buyer, duplicate_device, administrator);
  end if;
  perform public.record_fairplay_session(seller, repeat('a',64), repeat('b',64));
  perform public.record_fairplay_session(buyer, repeat('c',64), repeat('b',64));
  perform public.record_fairplay_session(duplicate_device, repeat('a',64), null);

  insert into public.worlds(name, invite_code) values ('Fairplay test', 'TESTFP') returning id into world;
  insert into public.leagues(world_id, tier, name) values (world, 3, 'Test Ligi') returning id into league;
  insert into public.clubs(world_id, league_id, name, short_name, crest, kits, facilities, manager_id)
    values (world, league, 'Kuzey Yeli', 'KZY', '{}', '{}', '{}', seller) returning id into first_club;
  insert into public.clubs(world_id, league_id, name, short_name, crest, kits, facilities, manager_id, budget)
    values (world, league, 'Güney Yeli', 'GNY', '{}', '{}', '{}', buyer, 100000) returning id into second_club;

  begin
    perform public.join_world_fairplay('TESTFP', '{}', '[]', duplicate_device, repeat('a',64));
    raise exception 'Aynı cihazla ikinci kulüp engellenmedi.';
  exception when sqlstate 'P2001' then
    if sqlerrm <> 'Bu cihazdan bu dünyada zaten bir kulüp kurulmuş.' then raise; end if;
  end;

  insert into public.players(club_id, first_name, last_name, role, position, age, shirt_number, appearance, attributes)
    values (first_club, 'Ayın', 'Yelova', 'CM', 'MF', 24, 1, '{}',
      '{"passing":50,"decisions":50,"dribbling":50,"stamina":50,"positioning":50,"tackling":50}')
    returning id into player;
  insert into public.auctions(world_id, player_id, seller_club_id, start_price)
    values (world, player, first_club, 20000) returning id into auction;
  perform set_config('request.jwt.claim.sub', buyer::text, true);

  begin
    perform public.place_bid(auction, 29000);
    raise exception 'Bağlantılı kulüpler arasındaki teklif engellenmedi.';
  exception when sqlstate 'P2001' then
    if sqlerrm <> 'Bağlantılı bir kulübün oyuncusuna teklif veremezsin.' then raise; end if;
  end;
  begin
    perform public.list_fairplay_flags();
    raise exception 'Normal hesap inceleme listesine erişti.';
  exception when insufficient_privilege then null;
  end;

  update public.fairplay_sessions set seen_at = now() - interval '91 days' where manager_id = buyer;
  perform public.purge_fairplay_sessions();
  if exists (select 1 from public.fairplay_sessions where manager_id = buyer) then
    raise exception 'Süresi dolmuş özet silinmedi.';
  end if;
  perform public.place_bid(auction, 29000);
  update public.auctions set ends_at = now() - interval '1 minute' where id = auction;
  perform public.settle_auctions();
  perform set_config('request.jwt.claim.sub', administrator::text, true);
  select id into strict flag from public.list_fairplay_flags()
    where id = auction::text || ':underpriced-sale' and approved is null and market_value = 100000;
  if (select club_id from public.players where id = player) <> first_club then
    raise exception 'İnceleme öncesi oyuncu el değiştirdi.';
  end if;
  perform public.review_fairplay_flag(flag, true);
  perform public.settle_auctions();
  if (select club_id from public.players where id = player) <> second_club then
    raise exception 'Onaydan sonra satış tamamlanmadı.';
  end if;
end;
$$;
rollback;
