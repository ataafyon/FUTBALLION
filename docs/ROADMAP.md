# Yol Haritası

Detaylar zamanla birlikte netleşecek. Her madde bir veya birkaç GitHub Issue olur.

## Aşama 0 — Altyapı ✅
- Monorepo iskeleti, kurallar (`AGENTS.md`), dokümanlar, CI
- Basit, testli maç motoru (`packages/engine`)

## Aşama 1 — Temel (online iskelet)
Paralel alanlar (farklı klasörler → çakışma yok):
- **Hesap:** Supabase kurulumu, kayıt/giriş/çıkış — `features/auth`
- **Lig:** lig oluştur, davet koduyla katıl, takım seç — `features/league`
- **Veri:** kurgusal kulüp + oyuncu üretici, DB tabloları — `supabase/`, `features/seed`
- **Motor:** diziliş ve taktiklerin maça etkisi — `packages/engine`
- **Arayüz kabuğu:** menü, sayfa düzeni, tema — `features/layout`

## Aşama 2 — Oyun döngüsü
- Kadro ekranı, ilk 11 seçimi, diziliş — `features/squad`, `features/tactics`
- Maç günü zamanlayıcı (sunucuda, belli saatlerde maçlar oynanır)
- Maç raporu, puan tablosu, fikstür — `features/match`, `features/league`

## Aşama 3 — Ekonomi
- Transfer pazarı, teklifler — `features/transfers`
- Bütçe, maaşlar, stadyum geliri — `features/finance`
- Antrenman ve oyuncu gelişimi

## Aşama 4 — Cilalama
- Bildirimler, mobil uyum, lig sohbeti, istatistikler
