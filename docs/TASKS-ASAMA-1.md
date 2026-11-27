# Aşama 1 — Görev Kartları

Her kart bir GitHub Issue'dur. **Klasör** sütunu, kimin nereye dokunacağını belirler. Kartlar farklı klasörlerde olduğu için aynı anda yapılabilir.
Kurallar: [GAME_DESIGN.md](GAME_DESIGN.md) · Görsel kimlik: [BRAND.md](BRAND.md)

## Sıra
1. **Önce (tek kişi):** K1, ardından K2. Diğer kartlar bunlara dayanır; yaklaşık 1–2 gün sürer.
2. **Sonra paralel:** K3–K11. Her kişi bir kart alır.

| # | Kart | Klasör | Bağımlı |
|---|------|--------|---------|
| K1 (#2) | Ortak tipler: Club (ad, kısaltma, logo), Player (özellikler, yaş 17–34), World, League, Fixture, Tactic, Facility | `packages/shared` | — |
| K2 (#3) | Supabase projesi + ilk tablolar + `.env.example` | `supabase/migrations` | K1 |
| K3 (#4) | Kayıt / giriş / çıkış ekranları (Supabase Auth) | `apps/web/src/features/auth` | K2 |
| K4 (#5) | **Bot kulüp** üretici: kurgusal isimler, 25 oyuncu, tüm özellikler 50 (seed'li, testli) | `packages/worldgen` (yeni) | K1 |
| K5 (#6) | Fikstür üretici (16 takım, çift devre, 30 hafta) + puan tablosu (testli) | `packages/league` (yeni) | K1 |
| K6 (#7) | Motor: özellikler, diziliş ve takım talimatları maça etki etsin (testli) | `packages/engine` | K1 |
| K7 (#8) | Arayüz kabuğu: menü, sayfa düzeni, marka teması, mobil | `apps/web/src/features/layout` | — |
| K8 (#9) | Dünya oluştur / katıl, kurduğun kulüple bir bot kulübün yerine geç | `apps/web/src/features/world` | K2, K4, K10 |
| K9 (#10) | Kadro ekranı (oyuncu listesi, mevki, özellikler, yaş, kondisyon) | `apps/web/src/features/squad` | K1 |
| K10 (#11) | Takım kurma sihirbazı: kulüp adı + tam 25 oyuncu (isim, mevki, yaş 17–34, numara, görünüm) | `apps/web/src/features/team-builder` | K1 |
| K11 (#12) | Logo editörü (şekil, renk, desen, simge, kısaltma) + resim yükleme | `apps/web/src/features/crest` | K1 |

## Her kart için "bitti" tanımı
- `pnpm lint && pnpm test && pnpm build` geçer.
- PR'da "nasıl denenir" yazılıdır.
- Kural değiştiyse `docs/GAME_DESIGN.md` de güncellenir.

## Dikkat
- K4, K5 ve K6 saf TypeScript'tir; ekran gerektirmez. Testlerle doğrulanır.
- Yeni paket (K4, K5) açan kişi kök `package.json`'a dokunmaz; `pnpm-workspace.yaml` zaten `packages/*` klasörlerini kapsıyor.
- K2'yi yapan kişi o haftanın **DB sorumlusu**dur.
- K10'daki kadro kuralları (25 oyuncu, özellikler 50, yaş 17–34) ileride sunucuda da doğrulanacak.
