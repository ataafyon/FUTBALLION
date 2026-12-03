# FUTBALLION mimari haritası

Bu harita, depodaki `origin/main` görüntüsünü (`914c454`) temel alır. [Oyun tasarımı](GAME_DESIGN.md), [Supabase kurulumu](SUPABASE.md), [maç günü zamanlayıcısı](ZAMANLAYICI.md) ve [canlı maç](CANLI_MAC.md) ayrı belgelerde yer alır.

## Paketler

Paket adları `@futballion/` ile başlar. Web uygulaması `apps/web` altındadır. Diğer paketlere `packages/<paket>/src/index.ts` üzerinden erişilir.

| Paket | Görevi | Başlıca girişler |
|---|---|---|
| `web` | Next.js ekranlarını, yerel demo sezonunu, sunucudaki maç günü akışını ve Supabase bağlantısını bir araya getirir. | `src/app`, `src/features`, `/api/cron/matchday` |
| `shared` | Oyuncu, kulüp, dünya, tesis, taktik ve maç için ortak tipleri ve sabitleri tanımlar. | `Player`, `Club`, `Fixture`, `Tactic`, `MatchResult`, `STARTING_ATTRIBUTES` |
| `engine` | Tohumlu maç simülasyonu yapar, maçı yarı ve bölüm halinde oynatır, oyuncu gücünü hesaplar. | `simulateMatch`, `simulateMatchWithTactics`, `simulateHalf`, `simulateSegment`, `teamStrength`, `createRng`, `ratingFromAttributes` |
| `match-script` | Motorun maç sonucunu zaman çizelgeli bir maç senaryosuna çevirir. | `buildScript`, `validateScript`, `actionAt`, `matchTimeAt`, `DEMO_SCRIPT` |
| `match-motion` | Maç senaryosundan oyuncu, top ve hakem konumlarını hesaplar. | `prepareMotion`, `positionsAt`, `refereeAt`, `assistantRefereesAt` |
| `commentary` | Maç olaylarından ve maç senaryosundan anlatım satırları üretir. | `commentate`, `narrateScript`, `commentaryFor` |
| `kits` | Ev sahibi ve deplasman formalarının sahada ayırt edilebilir olmasını sağlar. | `kitColors`, `colorDifference`, `numberColor` |
| `league` | Fikstür, puan durumu ve sezon sonu lig işlemlerini hesaplar. | `generateFixtures`, `calculateStandings`, `promotionRelegation`, `ageSquad`, `startNewSeason` |
| `worldgen` | Kurgusal bot kulüpler, kadrolar ve altyapı oyuncuları üretir. | `generateBotClub`, `generateWorldBots`, `generateYouthProfile` |
| `matchday` | Yerel ligi kurar, haftayı oynatır ve bir sonraki yerel sezonu açar. | `createLocalSeason`, `buildMatchTeam`, `playRound`, `applyWeeklyCycle`, `startNextLocalSeason` |
| `schedule` | Maç saatini, geri sayımı ve kadro kilit zamanını hesaplar. | `nextKickoff`, `isLineupLocked`, `formatKickoffTr`, `formatCountdown` |
| `training` | Antrenmanın oyuncu özelliklerine, enerjiye ve sakatlık riskine etkisini hesaplar. | `applyTraining`, `trainingEnergyCost` |
| `morale` | Maç sonrası morali ve moralin oyuncu puanına etkisini hesaplar. | `updateMoraleAfterMatch`, `moraleRatingModifier` |
| `facilities` | Tesis maliyetlerini, inşaat sürecini ve seviye etkilerini hesaplar. | `upgradeCost`, `upgradeDurationDays`, `maintenanceCost`, `canStartUpgrade`, `startUpgrade`, `completeUpgrades`, `facilityEffect` |
| `economy` | Maç günü gelirini, maaşları, sezon ödülünü ve maç günü bütçe değişimini hesaplar. | `matchdayIncome`, `weeklyWages`, `seasonEndPrize`, `applyMatchday` |
| `transfer` | Açık artırma tekliflerini, bloke tutarlarını ve ihale sonucunu hesaplar. | `placeBid`, `minimumNextBid`, `timeLeftMs`, `blockedAmount`, `resolveAuction` |
| `valuation` | Oyuncu ve kadro değerini, ayrıca açık artırma için başlangıç fiyatını hesaplar. | `marketValue`, `squadValue`, `suggestedStartPrice` |
| `fairplay` | Şüpheli transferleri, teklifleri ve aynı cihaz ya da IP'yi paylaşan hesapları işaretler. | `suspiciousTransfers`, `bidGuard`, `suspiciousAccounts`, `FAIRPLAY_RULES` |
| `bot-manager` | Bot menajerler için kadro, taktik ve transfer kararları üretir. | `chooseLineup`, `chooseTactic`, `botBids`, `botListings` |
| `validation` | Sunucuya gelen kulüp ve kadro verisini doğrular. | `validateClubPayload`, `validateSquadPayload` |
| `stats` | Fikstür sonuçlarından golcü, kart ve takım istatistikleri çıkarır. | `topScorers`, `cardTable`, `teamStats` |
| `news` | Maç sonucundan Türkçe başlık ve özet üretir. | `matchHeadline`, `matchSummary`, `buildNewsContext`, `withSuffix` |
| `notify` | Bildirim metinlerini, gruplamayı ve gönderim zamanını hesaplar. | `buildNotification`, `groupNotifications`, `scheduleFor` |
| `chat` | Sohbet mesajını doğrular, küfürü filtreler, mesaj sıklığını sınırlar ve bahsedilen menajerleri bulur. | `validateMessage`, `filterProfanity`, `rateLimit`, `mentions` |
| `achievements` | Rozet tanımlarını sunar ve kazanılan rozetleri hesaplar. | `ACHIEVEMENTS`, `evaluateAchievements` |
| `format` | Sayı, para, yüzde ve göreli zaman için gösterim metni üretir. | `formatNumber`, `formatShortNumber`, `formatMoney`, `formatPercent`, `formatRelativeTime` |
| `balance-lab` | Simülasyonlarla oyun dengesi raporu üretir. | `runBalanceReport`, `formatReport` |

`chat`, `fairplay`, `notify` ve `validation` paketleri şu an web uygulamasının bağımlılıkları arasında yer almaz. Bu paketler kendi testleriyle birlikte hazır bekler.

## Paket bağımlılıkları

Oklar `package.json` dosyalarındaki doğrudan çalışma alanı bağımlılıklarını gösterir.

```mermaid
flowchart LR
    botManager["bot-manager"]
    balanceLab["balance-lab"]
    matchScript["match-script"]
    matchMotion["match-motion"]
    web --> achievements & botManager & commentary & economy & engine & facilities & kits & league & matchMotion & matchScript & matchday & news & schedule & shared & stats & training & transfer & worldgen
    matchday --> engine & facilities & league & morale & shared & training & worldgen
    balanceLab --> botManager & engine & league & matchday & shared & training & worldgen
    botManager --> engine & shared & transfer & valuation
    fairplay --> shared & transfer & valuation
    economy --> facilities & shared
    valuation --> engine & shared
    matchScript --> engine & shared
    matchMotion --> matchScript
    commentary --> matchScript & shared
    achievements & engine & facilities & league & morale & news & schedule & stats & training & transfer & validation & worldgen --> shared
    chat
    format
    kits
    notify
```

## Ekranlar

Yollar `apps/web/src/app` altındaki sayfalara karşılık gelir. Oyun ekranları `(game)` grubunda, giriş ve kayıt `(auth)` grubunda durur. Tablo, sayfanın kullandığı `src/features` klasörünü ve bu klasörün doğrudan kullandığı paketleri gösterir.

| Ekran | Özellik klasörü | Kullandığı paketler ve veri kaynağı |
|---|---|---|
| `/`, `/giris`, `/kayit` | `auth` | Karşılama ekranı ve Supabase Auth formları |
| `/onay-bekleniyor` | — | Üyelik başvurusu yönetici onayını bekleyen kullanıcıya bilgi verir. |
| `/yonetim/uyeler` | `auth` | Üyelik başvurularını onaylama ekranı, Supabase |
| `/dunya` | `world` | `economy`, `league`, `worldgen`, `shared`, dünya oluşturma, katılma ve bekleme listesi çağrıları |
| `/kulup-kur` | `team-builder` | `engine`, `worldgen`, `shared` |
| `/vitrin` | `showcase` | `shared` |
| `/nasil-oynanir` | `guide` | `shared` |
| `/profil` | `profile` | Tarayıcı deposu |
| `/kulup` | `club` | `shared`, Supabase'deki kulüp kaydı ya da yerel kulüp |
| `/kadro` | `squad` | `facilities`, `shared` |
| `/taktik` | `tactics`, `scouting` | `bot-manager`, `facilities`, `shared` |
| `/oyuncu/[id]` | `player` | `engine`, `shared` |
| `/karsilastir` | `compare` | `engine`, `shared` |
| `/fikstur` | `fixtures`, `scouting` | `league`, `schedule`, `shared` |
| `/puan-durumu` | `standings` | `league`, `shared` |
| `/sezon-sonu` | `season-end` | `league`, `matchday`, `worldgen`, `shared` |
| `/mac` | `team-builder`, `match-viewer`, `match-report`, `live-match-data` | Yerel kulüple oynanan demo maç ve maç raporu |
| `/mac/[id]/canli` | `live-match`, `live-match-data`, `match-report` | `match-script`, `match-motion`, `commentary`, `kits`, `engine`, Supabase'deki fikstür |
| `/mac/canli` | `live-match` | Sıradaki maçın canlı sayfasına yönlendirir. Maç henüz açılmadıysa saatini ve bekleme mesajını gösterir. |
| `/mac/izle`, `/mac/3d-demo` | `match-viewer`, `live-match`, `match-3d` | Örnek senaryoyla 2D ve 3D maç görünümü |
| `/istatistik` | `stats-screen` | `stats` |
| `/haberler` | `news-feed` | `news`, `shared` |
| `/rozetler` | `achievements-screen` | `achievements`, `league`, `shared` |
| `/antrenman` | `training` | `training`, `shared`, saatli antrenman programı |
| `/akademi` | `youth-academy` | `facilities`, `shared`, altyapı antrenmanı |
| `/tesisler` | `facilities` | `facilities`, `shared` |
| `/transfer` | `transfers` | `transfer`, `engine`, `worldgen`, `shared`, açık artırma ve fair play inceleme çağrıları |
| `/dostluk` | `friendlies` | Dostluk maçı teklifleri ve bildirimler, Supabase |

## Veri akışı

### Yerel demo sezonu

1. **Kulüp kurma.** `/kulup-kur` kulübü ve kadroyu doğrular, tarayıcının `localStorage` alanına kaydeder.
2. **Yerel sezon.** `useSeason` kayıtlı sezonu yükler. İlk açılışta `createLocalSeason` yerel kulübe bot kulüpler ekler ve `generateFixtures` ile fikstürü üretir.
3. **Maç günü.** `applyWeeklyCycle`, `playRound` ile her maçı kendi tohumuyla simüle eder. Ardından oyuncuların antrenman, moral, enerji ve sakatlık durumlarını günceller. Sonuçlar tarayıcıya kaydedilir.
4. **Ekranlar.** Fikstür, puan durumu, istatistik, haber ve rozetler kayıtlı sezonu okur. `/sezon-sonu`, tüm maçlar bitince kadroları yaşlandırıp yeni yerel fikstür açabilir.

### Çevrimiçi dünya

1. **Üyelik.** Yeni üyelik yönetici onayından geçer. Onaylı kullanıcı `/dunya` üzerinden `create_world` ile dünya kurar ya da `join_world_fairplay` ile davet koduyla katılır. Dünyada ilk maç oynandıysa kulüp, bir sonraki sezon için bekleme listesine (`world_waitlist`) alınır.
2. **Maç günü.** GitHub Actions, `/api/cron/matchday` uç noktasını beş dakikada bir çağırır. Uç nokta, zamanı gelen maçı `next_due_matchday_segment` ile bulur. Maçı `engine` ile bölüm bölüm oynatır, `save_matchday_segment` ve `finish_segmented_matchday` ile kaydeder. Devre arası üç dakikadır. İkinci yarıyı canlı sayfa `/api/match/[id]/second-half` ile tetikler, zamanlayıcı da aynı işi yedekler. Ayrıntılar [zamanlayıcı belgesinde](ZAMANLAYICI.md) yer alır.
3. **Antrenman ve altyapı.** Sunucu, zamanı gelen antrenmanları (`apply_training_session`, `apply_matchday_training`) ve altyapı çalışmalarını (`finish_youth_training`) tamamlar.
4. **Transfer.** Zamanlayıcının her çağrısı, süresi dolan açık artırmaları `settle_auctions` ile sonuçlandırır. Türkiye saatiyle 22.00–00.00 arasında `publish_bot_listings` bot kulüpler için ilan açar.
5. **Canlı maç.** `/mac/[id]/canli`, Supabase'deki fikstür sonucunu okur. `match-script` ile senaryo kurar, `match-motion` ile konumları hesaplar, `commentary` ile anlatımı ekler. Menajerin maç içi müdahalesi `submit_fixture_intervention` ile gönderilir.

## Supabase

Şema ve fonksiyonlar [migration dosyalarında](../supabase/migrations) tanımlıdır.

| Tablo | Saklanan veri |
|---|---|
| `profiles` | Kullanıcıya bağlı menajer profili ve üyelik onay durumu |
| `worlds`, `leagues`, `world_waitlist` | Dünya, davet kodu, sezon, üç lig kademesi ve bekleme listesi |
| `clubs`, `players`, `club_ledger` | Kulüp, menajer, bütçe, tesisler, oyuncu kadrosu ve bütçe hareketleri |
| `fixtures`, `fixture_segments`, `fixture_interventions`, `fixture_training_absences` | Fikstür, bölüm bölüm maç sonucu, maç içi müdahaleler ve antrenman yüzünden eksik oyuncular |
| `tactics` | Kulübün taktik kaydı |
| `training_plans`, `training_schedules`, `training_sessions`, `training_session_history`, `training_progress` | Saatli antrenman programı, oturumlar ve gelişim kaydı |
| `youth_trainings` | Altyapı antrenmanları |
| `auctions`, `bids`, `bot_listing_runs` | Açık artırmalar, teklifler ve bot ilan turları |
| `fairplay_sessions`, `fairplay_sales`, `fairplay_transfer_flags`, `fairplay_reviews` | Fair play için oturum, satış, işaretleme ve inceleme kayıtları |
| `friendly_offers` | Dostluk maçı teklifleri |
| `notifications` | Kullanıcı bildirimleri |

| Fonksiyon grubu | Başlıca fonksiyonlar |
|---|---|
| Üyelik ve erişim | `handle_new_user`, `is_world_member`, `is_club_manager`, `is_approved`, `is_membership_admin`, `review_member`, `username_available` |
| Dünya | `create_world`, `join_world`, `join_world_fairplay`, `assign_world_club`, `my_world_waitlist`, `admit_waitlist` |
| Maç günü | `next_due_matchday_segment`, `save_matchday_segment`, `finish_segmented_matchday`, `half_time_break`, `submit_fixture_intervention`, `lock_tactic_at_kickoff` |
| Antrenman | `save_training_schedule`, `materialize_due_training`, `apply_training_session`, `apply_matchday_training`, `lock_fixture_training` |
| Tesis ve altyapı | `start_facility_upgrade`, `complete_facility_upgrades`, `start_youth_training`, `finish_youth_training` |
| Transfer | `create_transfer_listing`, `place_bid`, `cancel_listing`, `settle_auctions`, `publish_bot_listings` |
| Fair play | `record_fairplay_session`, `guard_fairplay_bid`, `list_fairplay_flags`, `review_fairplay_flag` |
| Dostluk maçı | `propose_friendly`, `respond_friendly`, `withdraw_friendly`, `check_friendly_slot`, `mark_notifications_read` |

Satır düzeyi erişim kuralları (RLS), dünya verilerini üyelerle, kulübe ait kayıtları ise kulüp menajeriyle sınırlar.
