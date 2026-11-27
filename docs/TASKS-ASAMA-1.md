# Aşama 1 — Görev Kartları

Her kart bir GitHub Issue (#2–#10). **Klasör** sütunu, kimin nereye dokunacağını belirler. Kartlar farklı klasörlerde olduğu için aynı anda yapılabilir.

## Sıra
1. **Önce (tek kişi):** K1 ve K2. Diğer kartlar bunlara dayanır; yaklaşık 1–2 gün sürer.
2. **Sonra paralel:** K3–K9. Her kişi bir kart alır.

| # | Kart | Klasör | Bağımlı |
|---|------|--------|---------|
| K1 (#2) | Ortak tipleri genişlet: Club, World, League, Fixture, Tactic; Player'a yaş, kondisyon, potansiyel, maaş alanları | `packages/shared` | — |
| K2 (#3) | Supabase projesi + ilk tablolar (worlds, leagues, clubs, players, managers, fixtures) + `.env.example` | `supabase/migrations` | K1 |
| K3 (#4) | Kayıt / giriş / çıkış ekranları (Supabase Auth) | `apps/web/src/features/auth` | K2 |
| K4 (#5) | Kurgusal isim, kulüp ve oyuncu üretici (seed'li, testli) | `packages/worldgen` (yeni) | K1 |
| K5 (#6) | Fikstür üretici (16 takım, çift devre, 30 hafta, 2 günde bir 21:00) + puan tablosu hesaplama (testli) | `packages/league` (yeni) | K1 |
| K6 (#7) | Motor: diziliş ve takım talimatları (tarz, pres, tempo) maça etki etsin (testli) | `packages/engine` | K1 |
| K7 (#8) | Arayüz kabuğu: üst menü, sayfa düzeni, renkler, mobil uyum | `apps/web/src/features/layout` | — |
| K8 (#9) | Dünya oluştur / katıl ve bot kulübü devralma | `apps/web/src/features/world` | K2, K4 |
| K9 (#10) | Kadro ekranı (oyuncu listesi, mevki, güç, yaş, kondisyon) | `apps/web/src/features/squad` | K1 |

## Her kart için "bitti" tanımı
- `pnpm lint && pnpm test && pnpm build` geçer.
- PR'da "nasıl denenir" yazılıdır.
- Kural değiştiyse `docs/GAME_DESIGN.md` de güncellenir.

## Dikkat
- K4, K5 ve K6 saf TypeScript'tir; ekran gerektirmez. Testlerle doğrulanır.
- Yeni paket (K4, K5) açan kişi kök `package.json`'a dokunmaz; `pnpm-workspace.yaml` zaten `packages/*` klasörlerini kapsıyor.
- K2'yi yapan kişi o haftanın **DB sorumlusu**dur.
