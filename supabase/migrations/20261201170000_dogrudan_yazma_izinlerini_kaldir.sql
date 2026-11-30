-- Güvenlik ve adil oyun (GAME_DESIGN §0, §1, §2):
-- 20261128120000_ilk_tablolar.sql menajere kulübün arma/forma alanlarını ve oyuncuların
-- ad/numara/görünüm alanlarını tarayıcıdan DOĞRUDAN yazma izni veriyordu. Bu, join_world'deki
-- doğrulamayı atlıyordu: dışarıdan resim linki (görenlerin IP'si sızar), çok büyük veya resim
-- olmayan veri, gerçek futbolcu adları, tekrar eden forma numaraları yazılabiliyordu.
-- Uygulamada bu alanları doğrudan yazan kod yok; sadece join_world (SECURITY DEFINER) yazıyor.
-- İleride bir düzenleme ekranı eklenirse, doğrulayan bir sunucu fonksiyonu üzerinden yapılmalı.

drop policy if exists "clubs: menajer kendi kulübünü günceller" on public.clubs;
drop policy if exists "players: menajer kendi oyuncusunu günceller" on public.players;

revoke update (crest, kits) on public.clubs from authenticated;
revoke update (first_name, last_name, shirt_number, appearance) on public.players from authenticated;
