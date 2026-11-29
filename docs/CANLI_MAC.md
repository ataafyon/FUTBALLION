# Canlı 3D maç — nasıl çalışır?

Maç 21:00'de sunucuda motorla oynanır. İzleyici `/mac/<id>/canli` sayfasında maçı **canlı** izler:
spiker bir şey söylediği **anda** sahadaki oyuncu o hareketi yapar.

```
Maç motoru (packages/engine)  →  Senaryo üretici (buildScript)  →  MatchScript
                                                                     │
          ┌───────────────────────────────┬──────────────────────────┼───────────────────┐
          ▼                               ▼                          ▼                   ▼
  Hareket hesaplayıcı             Spiker (metin + ses)         3D sahne + oyuncular    2D saha (yedek)
  (her oyuncunun o anki yeri)     (cümle t anında)             (animasyon t anında)
```

## Tek kural
Her şey `packages/match-script` içindeki **`MatchScript`** sözleşmesini kullanır (`src/types.ts`).
Bir eylemin (`ScriptAction`) `t` anında: spiker cümlesi (`commentary`) ekrana gelir ve okunur, `actor` oyuncu
`kind` hareketini yapmaya başlar, top `ball` yolunu `duration` içinde tamamlar.

Motor bağlantısı hazır olmadan geliştirmek için örnek senaryo: `DEMO_SCRIPT`.

## Görsel stil
Oyuncular basit, **parçalı mekanik figürler**: kutu/kapsül gövde, ayrı kafa, eklemli kol ve bacaklar (robot gibi),
düz renkler, forma rengi takım renginden. Yüz detayı yok. Stadyum ve ışıklar marka paletinde (lime parıltı).
Telefonda akıcı çalışmalı (hedef 60 FPS, en kötü 30).

## Kartlar
Dalga L kartları (`L-01` … `L-12`): her biri ayrı klasörde, birbirini beklemez. Sözleşmeyi değiştirmek gerekirse önce issue.

## Görsel kalite ölçütleri

`pnpm --filter @futballion/web test` sekiz tohumla motoru ve canlı maç senaryosunu çalıştırır. Vitest her tohum için ayrı satır yazar. Hareket kareleri 100 ms aralıkla, temas ve santra kareleri doğrudan olay zamanından alınır. P90, ölçümlerin %90'ının altında veya eşit olduğu değerdir.

| Ölçüt | Ölçüm | Eşik | İlgili kart |
|---|---|---|---|
| Vurucu–top | Vuruş hazırlığı bittiğinde yatay mesafe | P50 ≤ 0,6 m, P90 ≤ 1,2 m, en çok 2,5 m | 3D-5, #281 |
| Sahipsiz top | Vuruş uçuşu ve duraklamalar hariç, aktif oyuncuların tamamına 1,5 m'den uzak topun görüldüğü karelerin oranı | <%3 | 3D-5, #281 |
| Top sıçraması | Vuruş uçuşuyla kesişmeyen ardışık kareler arasındaki en büyük yatay top hareketi | ≤4 m / 100 ms | 3D-5, #281 |
| Santra dizilimi | Santra başında vurucu hariç kendi yarı sahasını en fazla aşan oyuncu | Hedef 0 m, TODO | Santra dizilimi kartı |
| Takım boyu | Aktif saha oyuncularının kale çizgilerine dik eksende kapladığı uzunluk, P90 | TODO | Takım boyu kartı |
| Kaleci konumu | Kendi kale çizgisine ve kale merkez eksenine uzaklık, ayrı ayrı P90 | TODO | Kaleci konumu kartı |
| Şut hedefi çeşitliliği | Şut, kafa ve penaltı hedeflerinin kale çizgisine paralel eksendeki farklı 1 m aralıkları, iki yön aynalanarak | TODO | Şut hedefi kartı |
| Kurtarış teması | Kurtarış başladığında kaleci–top mesafesi, P90 | TODO | Kurtarış teması kartı |
| Faul teması | Faul hareketinin ortasında faulü yapan ile faul yapılan arasındaki mesafe, P90 | TODO | Faul teması kartı |

GÖR-31 (#301) bu ölçümleri raporlar. TODO satırları için ilgili GÖR kartının numarası ve kabul eşiği yerel kayıtlarda bulunamadığından tabloda kart konusu kullanıldı. Eşikler ilgili kart birleştiğinde etkinleştirilir. Bir maçta kurtarış veya faul yoksa tablodaki değer “örnek yok” olur.

`pnpm --filter @futballion/web test:e2e live-match-visual` örnek maçı durdurur ve başlangıç, ilk şut, ilk gol ve devre arasında yayın ve 2D saha görüntülerini kaydeder. Chromium, WebGL için SwiftShader kullanır. Boş veya tek renk saha ve %50'yi aşan saf siyah piksel oranı testi başarısız kılar. CI, PNG dosyalarını **canli-mac-ekran-goruntuleri** adıyla yükler.
