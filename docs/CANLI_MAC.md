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
