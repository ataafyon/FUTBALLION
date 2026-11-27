# Yol Haritası

Kurallar: [GAME_DESIGN.md](GAME_DESIGN.md). Her madde bir veya birkaç GitHub Issue olur.

## Aşama 0 — Altyapı ✅
- Monorepo iskeleti, kurallar (`AGENTS.md`), dokümanlar, CI
- Basit, testli maç motoru (`packages/engine`)

## Aşama 1 — Temel (online iskelet)
Görev kartları: [TASKS-ASAMA-1.md](TASKS-ASAMA-1.md)
- Ortak tipler ve veritabanı tabloları (önce bunlar)
- Hesap: kayıt/giriş
- Dünya: 3 lig × 16 kulüp üret, bot kulüp devral
- Takım kurma sihirbazı: kulüp adı, tam 25 oyuncu, tüm özellikler 50
- Logo editörü ve logo yükleme
- Bot kulüp üretici
- Fikstür (çift devre) ve puan tablosu
- Motor: özellikler, diziliş ve takım talimatlarının etkisi
- Marka temalı arayüz kabuğu ve kadro ekranı

## Aşama 2 — Oyun döngüsü
- Zamanlayıcı: 2 günde bir 21:00'de maçları sunucuda oynat
- Maç raporu, fikstür ve puan tablosu ekranları
- Taktik ekranı (diziliş, ilk 11, takım talimatları)
- Bot menajer: kadro ve taktiği otomatik seçer
- Kondisyon, sakatlık, kartlar ve cezalar

## Aşama 3 — Ekonomi ve sezon
- 24 saatlik açık artırmalı transfer pazarı
- Bütçe, maaşlar, bilet ve TV gelirleri
- Antrenman ve oyuncu gelişimi/yaşlanma
- Tesis yönetimi: stadyum, antrenman sahası, fizik tedavi kliniği ve diğerleri (seviye 1–10, para ve inşaat süresi)
- Sezon sonu: küme düşme/çıkma, yeni sezon

## Aşama 4 — Derinlik ve cilalama
- Detaylı taktik: oyuncu talimatları, duran toplar, maç planı
- Bildirimler, lig sohbeti, istatistikler, mobil uyum
- Açık sorular: akademi, kupa, çoklu dünya
