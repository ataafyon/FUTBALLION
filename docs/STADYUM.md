# FUTBALLION 3D saha ve stadyum ortamı — tasarım kılavuzu

**Durum:** Kabul edildi (ekip kararı, 2026-11-30). Karakter tasarımı için bkz. `docs/KARAKTER.md`.

**Görsel referans:** "3D Futbol Sahası Tasarımı — Oyun İçi Canlı Maç Sahası Konsepti". Kullanıcı sohbette paylaştı; görsel dosyası depoda yok. Görseldeki öğeler aşağıda tarif edildi:

- **Atmosfer:** Gece maçı. Tavanda sıra sıra projektör ışıkları var. Çatının altındaki tribünler dolu.
- **Panolar:** Tribün önünde iki kat LED reklam panosu var. Koyu zemin üzerinde beyaz FUTBALLION yazısı ve neon yeşil "///" vurgusu var.
- **Skor tabelası:** Tribünün üstünde asılı. Koyu zemin, iki takım arması, büyük skor "1 – 0" ve saat "27:46" var.
- **Tünel:** Neon yeşil ışıklı, kemerli bir oyuncu tüneli var. Tünel tribüne gömülü ve orta çizgiye yakın.
- **Yedek kulübesi:** Şeffaf kavisli çatısı var. Koltuklar neon yeşil vurgulu, kulübenin üstünde arma var.
- **Saha:** Boyuna açık ve koyu yeşil biçme şeritleri var. Çizgiler beyaz ve keskin.
- **Kaleler ve bayraklar:** Kaleler beyaz, fileleri ince örgülü. Köşe bayrakları arma baskılı.
- **Oyuncular:** Yüzsüz, beyaz kafalı figürler (bkz. karakter belgesi).
- **Saha çevresi:** Kenarda yayın kamerası ve görevliler var.
- **Kuş bakışı plan:** 105 × 68 m saha, çevresinde dört tribün, kenarda kulübeler ve tünel.
- **Varyasyonlar:**
  - Standart Lig: dengeli, genel kullanım.
  - Premium Arena: yüksek detay, yayın kalitesi.
  - Antrenman Sahası: sade.
  - Kupa Finali: orta dairede özel çim deseni ve etkinlik teması.

## 1. Amaç

- Canlı maç izleme için gerçek, etkileşimli bir 3D saha ve stadyum yapılır.
- Yalnızca maç kameralarından görünen öğeler modellenir. Soyunma odası, yeraltı ve stadyum dış cephesi yapılmaz.

## 2. Görsel kimlik

- **Renkler:**
  - Mimaride koyu lacivert ve kömür.
  - Vurgularda neon yeşil.
  - Yapısal detaylarda beyaz ve açık gri.
  - Doğal yeşil saha.
- **Panolar:** Modern LED reklam panoları. Her yerde FUTBALLION markası.
- **Stil:**
  - Yarı gerçekçi ve stilize: aşırı çizgi film değil, fotogerçekçi de değil.
  - Oyun sırasında okunaklılık önceliklidir.
  - Yüzsüz karakterlerle uyumludur.

## 3. Saha ölçüleri (metre)

| Ölçü | Değer |
|---|---:|
| Uzunluk × genişlik | 105 × 68 |
| Orta yuvarlak yarıçapı | 9.15 |
| Ceza sahası | 16.50 × 40.32 |
| Kale alanı | 5.50 × 18.32 |
| Penaltı noktası | 11.00 |
| Penaltı yayı yarıçapı | 9.15 |
| Korner yayı yarıçapı | 1.00 |
| Kale iç ölçüsü | 7.32 × 2.44 |
| Çizgi genişliği | 0.12 |

**Koordinatlar:**

- Bugünkü sahne saha köşesini başlangıç noktası alır: x 0–105, z 0–68.
- Sahne grubu `(-52.5, 0, -34)` kaydırılarak merkez dünya orijinine getirilir.
- Simülasyon (`match-motion`) koordinatları değişmez. Dönüşüm `geometry.ts` içinde tek yerde yapılır.
- Saha zemini y = 0.

## 4. Bileşenler

- **Saha ve kaleler:**
  - FootballPitch
  - GrassMaterial
  - PitchMarkings
  - Goal
  - GoalNet
  - CornerFlag
- **Saha çevresi:**
  - AdvertisingBoard
  - TeamBench
  - TechnicalArea
  - PlayerTunnel
- **Tribün ve ışık:**
  - StadiumStand
  - StadiumRoof
  - StadiumCrowd
  - StadiumLighting
  - StadiumScoreboard
- **Kamera:**
  - MatchCameraSystem

Hepsi tek bir yapılandırma nesnesiyle (`StadiumConfig`) yönetilir. Her biri ayrı ayrı yapılandırılabilir ve yeniden kullanılabilir.

## 5. Varyasyonlar

Varyasyonlar aynı modüllerle, yalnızca yapılandırma değiştirilerek elde edilir:

- **Standart Lig (varsayılan, ilk yapılacak):** dengeli kalite, orta büyüklükte tribünler.
- **Premium Arena:** daha büyük tribünler ve çatı, daha zengin ışık, daha yüksek seyirci yoğunluğu.
- **Antrenman Sahası:** aynı saha, az tribün, sade çevre, düşük çizim maliyeti.
- **Kupa Finali:** turnuva markası, özel ışık, tam dolu tribünler, dekoratif çim deseni.

## 6. Işık

- **Ayarlar:** Gündüz, akşam ve gece. Başlangıç referansı gece maçıdır.
- **Görünürlük:** Oyuncular, top, çizgiler ve kaleler her ışıkta net görünür.
- **Kaçınılacaklar:**
  - aşırı parlama (bloom);
  - aşırı parlak çim;
  - karanlık köşeler;
  - gereksiz gölge düşüren ışıklar.
- **Statik nesneler:** Pişirilmiş (baked) veya basitleştirilmiş ışık kullanılır.

## 7. Kameralar

- **Yayın:** Orta çizgiye yakın, yüksekten ve eğik açıyla. Topu yumuşak takip eder.
- **Taktik:** Yüksek açıyla geniş görünüm.
- **Kuş bakışı:** Tam saha, ortografik veya ortografiğe yakın.
- **Kale arkası.**
- **Sinematik:** Alçak açı ve yakın plan; sevinç, tünelden çıkış ve tekrar sahneleri.
- **Görüş engeli:** Çatı, pano ve seyirci oyunu kapatmaz. Gerekirse engelleyen geometri otomatik gizlenir.

## 8. Performans ve kalite

- **Kalite seviyeleri:** Düşük, Orta, Yüksek ve Ultra.
- **Kare hızı hedefi:** Güçlü masaüstünde 60 FPS, zayıf cihazlarda kullanılabilir 30 FPS. Bunlar ölçülecek hedeflerdir, garanti değildir.
- **Teknikler:**
  - paylaşılan geometri ve malzeme;
  - doku atlası;
  - GPU instancing;
  - görüş alanı dışını çizmeme (frustum culling);
  - LOD 0/1/2;
  - statik birleştirme;
  - verimli gölge.
- **Okunaklılık:** Kalite düştüğünde sahanın okunaklılığı ve maç doğruluğu bozulmaz.

## 9. Maçla bağlantı ve kurallar

- **Tek doğruluk kaynağı:** Bütün oyun bilgisi mevcut maç durumundan gelir (`match-script`, `match-motion`, `matchFrame`). Skor tabelası ile arayüz her zaman aynı bilgiyi gösterir.
- **Sonuca etkisi yok:** Stadyum, çim ve ışık maç sonucunu, oyuncu özelliklerini ve dengeyi etkilemez.
- **Fizik:** Dekor nesnelerinde fizik yoktur. Çizilen kale ve saha sınırları simülasyonun sınırlarıyla birebir aynıdır.
- **Varlıklar:** Telifli stadyum modeli, gerçek kulüp logosu ve ticari varlık kullanılmaz. Her şey özgündür ve kodla üretilir. Codex'in ağ erişimi yoktur.
- **Dürüstlük:** Uygulanmayan bir şey "tamamlandı" diye yazılmaz. Her kart, PR'da ölçüm ve ekran görüntüleriyle kısa bir uygulama raporu verir.

## Uygulama kartları

- **S-1:** zemin ve çizgiler.
- **S-2:** kaleler, file ve bayraklar.
- **S-3:** saha çevresi (panolar, kulübeler, tünel).
- **S-4:** tribünler, çatı ve seyirci.
- **S-5:** ışık ve skor tabelası.
- **S-6:** kamera sistemi.
- **S-7:** yapılandırma, varyasyonlar, kalite seviyeleri ve performans raporu.
