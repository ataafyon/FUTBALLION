# FUTBALLION 3D karakter sistemi — tasarım kılavuzu

**Durum:** Kabul edildi (ekip kararı, 2026-11-30). Bu belge karar 0004 ve `CANLI_MAC.md` ile birlikte okunur.
**Görsel referans:** [`docs/brand/karakter-tasarim-kilavuzu.webp`](brand/karakter-tasarim-kilavuzu.webp). Birincil referans budur. Bu görsel uygulamada gösterilmez; sadece model, oran ve stil kaynağıdır.

## Özet

FUTBALLION oyuncuları **yüzsüz, stilize, vinil oyuncak figür** görünümündedir. Gerçekçi insan, mekanik robot, Minecraft tarzı kutu karakter ya da çöp adam değildir. Tasarım felsefesi minimalist ve yüzsüz insansı figürlere yakındır, ama görünüm özgün FUTBALLION kimliğidir.

## 1. Geometri

- Büyük, pürüzsüz, hafif küresel bir kafa. Yüzde hiçbir detay yoktur: göz, burun, ağız, kulak ve saç yok.
- Kısa ve sade bir boyun.
- Yuvarlak omuzlar. Hafif konik, pürüzsüz bir gövde.
- Kollar ve bacaklar kapsül biçimindedir.
- Eller parmaksız ve yuvarlaktır.
- Kramponlar sade biçimlidir.
- Parçalar arası geçişler yumuşak ve organiktir. Keskin kenar, görünür mekanik eklem ve kas detayı yoktur.
- Taban gövde simetriktir. Oranlar sevimli, stilize ve hafif abartılıdır.
- Gerçek hacimli bir 3D modeldir; sprite, billboard veya düz görsel değildir.

## 2. Oranlar (H = toplam boy)

| Ölçü | Hedef |
|---|---:|
| Toplam boy | 1.00 H |
| Kafa yüksekliği | 0.28 H |
| Kafa genişliği | 0.32 H |
| Gövde bölgesi yüksekliği | 0.36 H |
| Alt gövde (bacak) bölgesi yüksekliği | 0.36 H |
| Omuz genişliği | 0.36 H |
| Kol çapı | 0.09 H |
| Bacak çapı | 0.12 H |
| El genişliği | 0.10 H |
| Ayak uzunluğu | 0.17 H |
| Ayak genişliği | 0.12 H |

- Bu değerler başlangıç hedefidir. Silueti korumak için gerekirse ayarlanır.
- Bütün açılardan aynı geometri görünür: ön, arka, sağ, sol, üst, alt, ön 3/4 ve arka 3/4.
- Yüksekten ve tepeden bakan maç kameralarında da doğru görünmelidir.
- **Sahadaki ölçek:** Oyun içinde H ≈ 1.80 m alınır. Sahadaki yerleşim, temas noktaları ve top teması bu ölçeğe göre hesaplanır.

## 3. Futbol ekipmanı

- **Parçalar:** Kısa kollu forma, şort, diz boyu çorap, sade dişli krampon.
- **Numara:** Formanın önünde ve arkasında, ayrıca şortta.
- **Arma:** Göğüste kulüp arması.
- **İsteğe bağlı:** Kaptan bandı, kaleci eldiveni.
- **Desenler:** düz, dikey çizgili, yatay çizgili, çapraz çizgili, yarım-yarım, gradyan, özel doku.
- **Varsayılan forma:** Referanstaki yeşil-siyah dikey çizgili FUTBALLION forması.
- **Hareket:** Kıyafet harekette gövdeye uyar. Gövdenin içine girmez (clipping), aşırı deforme olmaz, boşluk bırakmaz.

## 4. Malzeme ve görünüm

- **Gövde:** Varsayılan olarak mat beyaz veya kırık beyaz. "Premium stilize vinil oyuncak figür" hissi verir.
- **PBR malzeme değerleri:**
  - Metalik: 0.
  - Pürüzlülük: gövde 0.65–0.85, kumaş 0.80–0.95, krampon 0.40–0.65.
- **Işık ve gölge:** Pürüzsüz normaller, yumuşak parlamalar, hafif ortam kapatması (ambient occlusion), kontrollü gölgeler.
- **Kaçınılacaklar:** Aşırı yansıma ve fotogerçekçi ten dokusu yok.

## 5. Parametrik sistem

- **Tek ana mesh:** Her oyuncu için ayrı model yapılmaz. Tek bir ana karakter ağı (master mesh) ve parametrik özelleştirme kullanılır.
- **Gövde parametreleri:** boy, gövde genişliği, kilo görünümü, omuz genişliği, gövde boyu, kol boyu, bacak boyu, kafa boyutu, gövde rengi.
- **Forma parametreleri:** forma birinci ve ikinci rengi, desen, şort, çorap ve krampon rengi, numara, arma.
- **Durum parametreleri:** kaptan, kaleci.
- **Teknik yöntem:** Morph target, kemik ölçekleme veya eşdeğer prosedürel yöntem.
- **Belirlenimlilik:** Aynı oyuncu kimliği veya seed her zaman aynı karakteri üretir.
- **Adil oyun:** Görsel farklar oyun sonucunu hiçbir şekilde etkilemez. Maç motoru görsel modeli kullanmaz; çarpışma veya erişim mesafesi görsele bağlı değildir.

## 6. Roller

Aynı taban sistemiyle şu roller üretilir:
- saha oyuncusu;
- kaleci;
- kaptan;
- hakem;
- yan hakem;
- teknik direktör (eşofman);
- yedek oyuncu (yelek);
- antrenman oyuncusu.

## 7. İskelet

- **Kemikler:** root, pelvis, spine, chest, neck, head, iki klavikula, üst kollar, ön kollar, eller, uyluklar, baldırlar, ayaklar, ayak parmakları.
- **Adlandırma ve ağırlıklar:** Kemik adları tutarlı, deri ağırlıkları temizdir.
- **Deformasyon:** Kafa, omuz, dirsek, kalça, diz ve bilek yumuşak deforme olur.
- **Pozlar:** Bağlama pozu T- veya A-pozdur. Önizleme için ayrıca rahat ayakta duruş pozu vardır.

## 8. Animasyon

- **Temel hareket:** durma, yürüme, jog, koşu, sprint, geri koşu, yan adım, yön değiştirme, hızlanma, yavaşlama, zıplama, iniş.
- **Futbol:** top sürme, kısa pas, uzun pas, şut, sert şut, orta, kafa, top karşılama, top kontrolü, ayakta müdahale, kayarak müdahale, taç, serbest vuruş, korner, penaltı.
- **Kaleci:** hazır duruş, tutma, sola uçma, sağa uçma, yüksek kurtarış, alçak kurtarış, yumrukla uzaklaştırma, kale vuruşu, top dağıtma.
- **Diğer:** gol sevinci, takım sevinci, hayal kırıklığı, düşme, kalkma, hakem düdüğü, sarı kart, kırmızı kart, ofsayt işareti.
- **Geçişler:** Yumuşak karışım ve durum geçişleri.
- **Temas:** Ayak kayması yok. Oyuncu–zemin–top teması inandırıcı olur.
- **Ayrım:** Animasyon mantığı, maç simülasyonundan ayrıdır.

## 9. Performans (tarayıcıda gerçek zamanlı)

- **Sahne kapasitesi:** 22 oyuncu, 3 hakem ve kenar karakterleri aynı sahnede.
- **Üçgen bütçesi:**

| LOD | Üçgen |
|---|---:|
| LOD 0 | 2.000–5.000 |
| LOD 1 | 1.000–2.000 |
| LOD 2 | 300–600 |

- **Teknikler:**
  - mesafeye göre otomatik LOD;
  - ortak geometri, doku ve malzeme;
  - doku atlası;
  - görüş alanı dışını çizmeme (frustum culling);
  - verimli iskelet güncellemesi;
  - animasyonla uyumlu olduğu yerde GPU instancing;
  - uzaktaki karakterlerde seyrek animasyon güncellemesi;
  - optimize gölge.

## 10. Model teknik gereksinimleri

- **Format:** GLB / glTF 2.0 dışa aktarım. Y ekseni yukarı.
- **Tutarlılık:** Tutarlı ölçek. Pivot, zemin seviyesinde ve iki ayağın arasında.
- **Topoloji:** Temiz topoloji ve doğru UV'ler.
- **Kusursuzluk:** Ters normal, istenmeyen üst üste geometri ve görünür dikiş yok.
- **Ekipman:** Modüler bağlantı noktaları.
- **Doku:** 512² veya 1024².

## 11. Önizleme arayüzü (`/mac/3d-demo/figur`)

- **Görünüm:** Koyu lacivert ve kömür arka plan, neon yeşil vurgular.
- **Kamera:**
  - 360° döndürme ve yakınlaştırma;
  - ön, arka, sol, sağ ve üst hazır açıları;
  - perspektif ve ortografik kamera.
- **Görselleştirme:** Tel kafes ve iskelet görünümü.
- **Animasyon:** Animasyon seçimi, oynat ve duraklat.
- **Özelleştirme:** Oran kontrolleri, forma renkleri, forma deseni, numara, rol seçimi.
- **Sıfırlama:** Kamerayı ve karakteri sıfırlama düğmeleri.

## 12. Yazılım mimarisi

- **Mevcut yapı korunur:** React Three Fiber / Three.js; `apps/web/src/features/match-3d`.
- **Modüller:**
  - BaseCharacterMesh
  - CharacterRig
  - CharacterMaterials
  - CharacterCustomization
  - FootballKitSystem
  - CharacterAnimationController
  - CharacterLODManager
  - CharacterFactory
  - CharacterPreview
  - CharacterConfiguration
- **Yapılandırma:** Her oyuncu bir yapılandırma nesnesinden üretilir: kimlik, gövde parametreleri, ekipman, kulüp bilgisi, animasyon durumu.

## 13. Kurallar

- **Yapılmayacaklar:**
  - Referans görseli uygulamada göstermek.
  - Sadece statik bir mockup yapmak.
  - Kutu, çöp adam veya robot benzeri yer tutucu kullanmak.
- **Lisans:** Telifli ticari model kullanılmaz. Dış varlık gerekiyorsa lisansı uygun olur ve kaynağı belgelenir.
- **Kapsam:** Maç motoru, arayüz ve ilgisiz özellikler değiştirilmez.
- **Dürüstlük:** Uygulanıp test edilmeyen bir şey (animasyon, rig, dışa aktarım) "tamamlandı" diye yazılmaz.

## Uygulama kartları

1. **K-1:** Taban karakter, iskelet ve malzeme.
2. **K-2:** Forma sistemi ve roller.
3. **K-3:** Animasyon denetleyicisi.
4. **K-4:** Performans, LOD ve maç entegrasyonu.
5. **K-5:** Önizleme arayüzü ve GLB dışa aktarım.

Kartların GitHub numaraları ve sırası panoda yazılıdır.
