# FUTBALLION mimari haritası

Bu harita, depodaki `origin/main` görüntüsünü (`22ae12f`) temel alır. [Oyun tasarımı](GAME_DESIGN.md) ve [Supabase kurulumu](SUPABASE.md) ayrı belgelerde yer alır.

## Paketler

Paket adları `@futballion/` ile başlar. Web uygulaması `apps/web` altında, diğer paketler `packages/<paket>/src/index.ts` üzerinden erişilebilir.

| Paket | Görevi | Başlıca girişler |
|---|---|---|
| `web` | Next.js ekranlarını, tarayıcıdaki demoyu ve Supabase bağlantısını bir araya getirir. | `src/app`, `useSeason`, `createWorld`, `joinWorld` |
| `shared` | Oyuncu, kulüp, dünya, tesis, taktik ve maç için ortak tipleri ve sabitleri tanımlar. | `Player`, `Club`, `Fixture`, `Tactic`, `MatchResult`, `STARTING_ATTRIBUTES` |
| `engine` | Tohumlu maç simülasyonu yapar ve oyuncu gücünü hesaplar. | `simulateMatch`, `simulateMatchWithTactics`, `teamStrength`, `createRng`, `ratingFromAttributes` |
| `league` | Fikstür, puan durumu ve sezon sonu lig işlemlerini hesaplar. | `generateFixtures`, `calculateStandings`, `promotionRelegation`, `ageSquad`, `startNewSeason` |
| `worldgen` | Kurgusal bot kulüpler ve kadrolar üretir. | `generateBotClub`, `generateWorldBots` |
| `matchday` | Yerel ligi kurar, haftayı oynatır ve bir sonraki yerel sezonu açar. | `createLocalSeason`, `buildMatchTeam`, `playRound`, `applyWeeklyCycle`, `startNextLocalSeason` |
| `schedule` | Maç saatini, geri sayımı ve kadro kilit zamanını hesaplar. | `nextKickoff`, `isLineupLocked`, `formatKickoffTr`, `formatCountdown` |
| `training` | Antrenmanın oyuncu özelliklerine, kondisyona ve sakatlık riskine etkisini hesaplar. | `applyTraining` |
| `morale` | Maç sonrası morali ve moralin oyuncu puanına etkisini hesaplar. | `updateMoraleAfterMatch`, `moraleRatingModifier` |
| `facilities` | Tesis maliyetlerini, inşaat sürecini ve seviye etkilerini hesaplar. | `upgradeCost`, `upgradeDurationDays`, `maintenanceCost`, `canStartUpgrade`, `startUpgrade`, `completeUpgrades`, `facilityEffect` |
| `economy` | Maç günü gelirini, maaşları, sezon ödülünü ve maç günü bütçe değişimini hesaplar. | `matchdayIncome`, `weeklyWages`, `seasonEndPrize`, `applyMatchday` |
| `transfer` | Açık artırma tekliflerini, bloke tutarlarını ve ihale sonucunu hesaplar. | `placeBid`, `minimumNextBid`, `timeLeftMs`, `blockedAmount`, `resolveAuction` |
| `valuation` | Oyuncu ve kadro değerini, ayrıca açık artırma için başlangıç fiyatını hesaplar. | `marketValue`, `squadValue`, `suggestedStartPrice` |
| `bot-manager` | Bot menajerler için kadro, taktik ve transfer kararları üretir. | `chooseLineup`, `chooseTactic`, `botBids`, `botListings` |
| `stats` | Fikstür sonuçlarından golcü, kart ve takım istatistikleri çıkarır. | `topScorers`, `cardTable`, `teamStats` |
| `news` | Maç sonucundan Türkçe başlık ve özet üretir. | `matchHeadline`, `matchSummary`, `buildNewsContext`, `withSuffix` |
| `commentary` | Maç olaylarından anlatım satırları üretir. | `commentate` |
| `achievements` | Rozet tanımlarını sunar ve kazanılan rozetleri hesaplar. | `ACHIEVEMENTS`, `evaluateAchievements` |
| `format` | Sayı, para, yüzde ve göreli zaman için gösterim metni üretir. | `formatNumber`, `formatShortNumber`, `formatMoney`, `formatPercent`, `formatRelativeTime` |
| `balance-lab` | Simülasyonlarla oyun dengesi raporu üretir. | `runBalanceReport`, `formatReport` |

## Paket bağımlılıkları

Oklar `package.json` dosyalarındaki doğrudan çalışma alanı bağımlılıklarını gösterir.

```mermaid
flowchart LR
    web --> achievements & engine & facilities & league & matchday & news & schedule & shared & stats & training & transfer & worldgen
    matchday --> engine & facilities & league & morale & shared & training & worldgen
    balanceLab["balance-lab"] --> botManager["bot-manager"] & engine & league & matchday & shared & training & worldgen
    botManager --> engine & shared & transfer & valuation
    economy --> facilities & shared
    valuation --> engine & shared
    achievements & commentary & engine & facilities & league & morale & news & schedule & stats & training & transfer & worldgen --> shared
    format
```

## Ekranlar

Yollar `apps/web/src/app` altındaki sayfalara karşılık gelir. Tablo ekranın kendi özelliğinde kullandığı paketleri ve yerel sezona erişimdeki `matchday` paketini gösterir. Ortak bileşenlerin ve paketlerin dolaylı bağımlılıkları yukarıdaki şemada yer alır.

| Ekran | Kullandığı paketler ve veri kaynağı |
|---|---|
| `/`, `/giris`, `/kayit` | Karşılama ve Supabase Auth formları |
| `/dunya` | Supabase Auth, `worlds`, dünya oluşturma ve katılma çağrıları, yerel kulüp |
| `/kulup-kur` | `shared`, `engine` |
| `/vitrin` | `shared` |
| `/nasil-oynanir` | `schedule`, `shared` |
| `/profil` | Tarayıcı deposu |
| `/kadro`, `/taktik` | `shared`, yerel kulüp |
| `/kulup` | `shared`, `matchday`, yerel kulüp |
| `/oyuncu/[id]` | `engine`, `shared`, yerel kulüp |
| `/karsilastir` | `engine`, `shared`, `matchday` |
| `/fikstur` | `matchday`, `shared` |
| `/puan-durumu`, `/sezon-sonu` | `league`, `matchday`, `shared` |
| `/mac` | `engine`, `worldgen`, `shared`, yerel kulüple oynanan bağımsız demo maçı |
| `/istatistik` | `stats`, `matchday` |
| `/haberler` | `news`, `shared`, `matchday` |
| `/rozetler` | `achievements`, `league`, `shared`, `matchday` |
| `/antrenman` | `training`, `shared`, yerel antrenman ayarları ve önizleme |
| `/tesisler` | `facilities`, `shared`, yerel tesis kaydı |
| `/transfer` | `transfer`, `worldgen`, `engine`, `shared`, yerel açık artırmalar |

## Veri akışı

1. **Kulüp kurma.** `/kulup-kur` kulüp ve 25 oyuncudan oluşan kadroyu doğrular. `saveClubFromDraft` başlangıç özellikleri 50 olan kadroyu kulüple birlikte tarayıcının `localStorage` alanına kaydeder.
2. **Yerel sezon.** `useSeason` kayıtlı sezonu yükler. İlk açılışta `createLocalSeason`, yerel kulübe 15 bot ekler ve `league` paketinin `generateFixtures` fonksiyonuyla 30 haftalık fikstürü üretir.
3. **Maç günü.** `/fikstur` üzerinden sıradaki hafta elle oynatılır. `applyWeeklyCycle` güncel demo tesis seviyelerini alır, `playRound` ile her maçı kendi tohumu üzerinden simüle eder, ardından oyuncuların antrenman, moral, kondisyon ve sakatlık durumlarını günceller. `useSeason` sonuçları ve kadroları tarayıcıya kaydeder.
4. **Ekranlar.** Fikstür, puan durumu, istatistik, haber ve rozetler kayıtlı sezonu okur. `/sezon-sonu`, tüm maçlar bitince kadroları yaşlandırıp aynı kulüplerle yeni yerel fikstür açabilir. `/mac` kendi demo maçını üretir. Kadro ve oyuncu ayrıntısı ilk kulüp kaydındaki oyuncuları okur.
5. **Çevrimiçi üyelik.** `/dunya`, yerel kulübü ve davet kodunu Next.js sunucu işlemi üzerinden `join_world` fonksiyonuna gönderir. PostgreSQL kulübü ve oyuncuları kaydeder. Yerel maç döngüsü tarayıcı deposunda çalışır.

## Supabase

| Tablo | Saklanan veri |
|---|---|
| `profiles` | Kullanıcıya bağlı menajer profili |
| `worlds`, `leagues` | Dünya, davet kodu, sezon ve üç lig kademesi |
| `clubs`, `players` | Kulüp, menajer, bütçe, tesisler ve oyuncu kadrosu |
| `fixtures` | Fikstür ve maç sonuçları için kayıtlar |
| `tactics` | Kulübün taktik kaydı |

| Fonksiyon | Görevi |
|---|---|
| `handle_new_user()` | Auth kullanıcı kaydının ardından tetikleyiciyle menajer profili oluşturur. |
| `is_world_member(uuid)` | Dünya okuma kuralları için kullanıcının üyeliğini kontrol eder. |
| `is_club_manager(uuid)` | Kulüp ve taktik izinleri için kullanıcının menajer olup olmadığını kontrol eder. |
| `create_world(text)` | Oturum açan kullanıcı için davet kodlu dünya ve üç lig oluşturur. |
| `join_world(text, jsonb, jsonb)` | Davet kodunu ve kadroyu doğrular, 3. Lig'de bir botun yerini kullanır veya boş kontenjana kulüp ekler, ardından 25 oyuncuyu kaydeder. |

Satır düzeyi erişim kuralları (RLS), dünya verilerini üyelerle ve taktikleri kulüp menajeriyle sınırlar. Dünya tablosunu dünyayı oluşturan kullanıcı da okuyabilir. Şema ve fonksiyonlar [migration dosyalarında](../supabase/migrations) tanımlıdır.
