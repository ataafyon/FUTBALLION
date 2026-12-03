-- Migration'lar uygulandıktan sonra test veritabanında çalıştır.
begin;
do $$
declare
  seller uuid := gen_random_uuid();
  buyer uuid := gen_random_uuid();
  world uuid;
  league uuid;
  seller_club uuid;
  buyer_club uuid;
  bot_club uuid;
  seller_players uuid[];
  bot_players uuid[];
  other_player uuid;
  auction uuid;
  today date := (clock_timestamp() at time zone 'Europe/Istanbul')::date;
begin
  if has_function_privilege('anon', 'public.list_player_for_sale(uuid,bigint)', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.list_player_for_sale(uuid,bigint)', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.cancel_listing(uuid)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.create_transfer_listing(uuid,uuid,bigint)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.publish_bot_listings(uuid,date,jsonb)', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.publish_bot_listings(uuid,date,jsonb)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.settle_auctions()', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.settle_auctions()', 'EXECUTE') then
    raise exception 'Transfer RPC izinleri hatalı.';
  end if;

  insert into auth.users(id, email, raw_user_meta_data, raw_app_meta_data) values
    (seller, 'transfer_seller@uye.futballion.invalid', '{"username":"transfer_seller"}', '{}'),
    (buyer, 'transfer_buyer@uye.futballion.invalid', '{"username":"transfer_buyer"}', '{}');
  update public.profiles set approval_status = 'approved' where id in (seller, buyer);
  insert into public.worlds(name, invite_code) values ('Transfer test', 'TESTTR') returning id into world;
  insert into public.leagues(world_id, tier, name) values (world, 3, 'Test Ligi') returning id into league;
  insert into public.clubs(world_id, league_id, name, short_name, crest, kits, facilities, manager_id, budget)
    values (world, league, 'Kuzey Yeli', 'KZY', '{}', '{}', '{}', seller, 500000) returning id into seller_club;
  insert into public.clubs(world_id, league_id, name, short_name, crest, kits, facilities, manager_id, budget)
    values (world, league, 'Güney Yeli', 'GNY', '{}', '{}', '{}', buyer, 500000) returning id into buyer_club;
  insert into public.clubs(world_id, league_id, name, short_name, crest, kits, facilities)
    values (world, league, 'Doğu Yeli', 'DGY', '{}', '{}', '{}') returning id into bot_club;

  insert into public.players(club_id, first_name, last_name, role, position, age, shirt_number, appearance, attributes)
    select c.id, 'Ayın', 'Yelova', 'CM', 'MF', 24, n, '{}',
      '{"passing":50,"decisions":50,"dribbling":50,"stamina":50,"positioning":50,"tackling":50}'
    from (values (seller_club, 19), (buyer_club, 1), (bot_club, 19)) c(id, size)
    cross join lateral generate_series(1, c.size) n;
  select array_agg(id order by shirt_number) into seller_players from public.players where club_id = seller_club;
  select array_agg(id order by shirt_number) into bot_players from public.players where club_id = bot_club;
  select id into other_player from public.players where club_id = buyer_club;
  perform set_config('request.jwt.claim.sub', seller::text, true);

  begin
    perform public.list_player_for_sale(other_player, 80000);
    raise exception 'Başkasının oyuncusu ilana çıktı.';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.list_player_for_sale(seller_players[1], 9007199254740992);
    raise exception 'Fiyat sınırı uygulanmadı.';
  exception when sqlstate 'P2001' then
    if sqlerrm <> 'Başlangıç fiyatı geçersiz.' then raise; end if;
  end;
  update public.clubs set budget = -1 where id = seller_club;
  auction := public.list_player_for_sale(seller_players[1], 80000);
  update public.clubs set budget = 500000 where id = seller_club;
  begin
    perform public.list_player_for_sale(seller_players[1], 80000);
    raise exception 'Çift ilana izin verildi.';
  exception when sqlstate 'P2001' then
    if sqlerrm <> 'Bu oyuncunun açık ilanı var.' then raise; end if;
  end;
  begin
    perform public.list_player_for_sale(seller_players[2], 80000);
    raise exception 'Menajer kadro sınırı korunmadı.';
  exception when sqlstate 'P2001' then
    if sqlerrm <> 'Kadroda en az 18 oyuncu kalmalıdır.' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', buyer::text, true);
  begin
    perform public.cancel_listing(auction);
    raise exception 'Başkasının ilanı iptal edildi.';
  exception when sqlstate 'P2001' then null;
  end;
  perform set_config('request.jwt.claim.sub', seller::text, true);
  perform public.cancel_listing(auction);
  if (select status from public.auctions where id = auction) <> 'unsold' then
    raise exception 'Teklifsiz ilan kapatılmadı.';
  end if;

  auction := public.list_player_for_sale(seller_players[2], 80000);
  perform set_config('request.jwt.claim.sub', buyer::text, true);
  perform public.place_bid(auction, 80000);
  perform set_config('request.jwt.claim.sub', seller::text, true);
  begin
    perform public.cancel_listing(auction);
    raise exception 'Teklifli ilan iptal edildi.';
  exception when sqlstate 'P2001' then null;
  end;

  perform public.publish_bot_listings(world, today, jsonb_build_array(
    jsonb_build_object('player_id', bot_players[1], 'start_price', 80000),
    jsonb_build_object('player_id', bot_players[2], 'start_price', 80000)
  ));
  if (select count(*) from public.auctions where seller_club_id = bot_club and status = 'open') <> 1 then
    raise exception 'Botun kadro sınırı korunmadı.';
  end if;
  update public.auctions set ends_at = now() - interval '1 minute' where seller_club_id = bot_club or id = auction;
  perform public.settle_auctions();
  perform public.settle_auctions();
  perform public.publish_bot_listings(world, today,
    jsonb_build_array(jsonb_build_object('player_id', bot_players[3], 'start_price', 80000)));
  if exists (select 1 from public.auctions where seller_club_id = bot_club and status = 'open')
    or (select club_id from public.players where id = seller_players[2]) <> buyer_club
    or (select budget from public.clubs where id = buyer_club) <> 420000 then
    raise exception 'Sonuçlandırma veya günlük bot turu tekrarı hatalı.';
  end if;
end;
$$;
rollback;
