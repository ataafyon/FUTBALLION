# Görsel Kimlik (Marka)

Ekibin GPT ile yaptığı mokaptan çıkarılmıştır. Arayüz yazan AI'lar renk ve yazı tipini **buradan** ve `apps/web/src/app/globals.css` içindeki tema değişkenlerinden alır; rastgele renk kullanılmaz.

## Ruh
- Gece maçı, stadyum ışıkları, koyu zemin üzerinde parlayan yeşil.
- Premium ve rekabetçi: altın taç = şampiyonluk, aslan = güç.
- Slogan: **"Equal start. Legendary finish."** (Türkçe öneri: **"Eşit başla. Efsane bitir."**). Oyunun "herkes 50 ile başlar" kuralıyla birebir uyumlu.

## Renk paleti

| İsim | Hex | Tema değişkeni | Kullanım |
|---|---|---|---|
| Deep Green | `#0B3D2E` | `--color-brand-deep` | Kart ve panel zeminleri, saha |
| Green | `#1F7A4E` | `--color-brand-green` | İkincil butonlar, kenarlıklar, aktif sekme |
| Lime | `#A6FF4D` | `--color-brand-lime` | **Ana vurgu**: birincil buton, seçili öğe, önemli sayı, parlama |
| Gold | `#D4AF37` | `--color-brand-gold` | Kupa, şampiyonluk, premium, 1. sıra |
| Silver | `#C9D1D9` | `--color-brand-silver` | Ana metin, ikonlar |
| Charcoal | `#0E0F14` | `--color-brand-charcoal` | Sayfa arka planı |

Kurallar:
- Arka plan her zaman koyu (Charcoal). Açık tema şimdilik yok.
- Lime azar azar kullanılır: ekranda tek bir ana eylem lime olur.
- Gold sadece ödül, şampiyonluk ve 1. sıra için; sıradan butonlarda kullanılmaz.
- Okunabilirlik: Lime üzerine koyu (Charcoal) yazı; koyu zemin üzerine Silver yazı.

## Yazı tipi
- **Başlıklar / logo yazısı:** kalın, italik, geniş spor yazı tipi. Öneri: **Exo 2** (800, italik). Türkçe karakter desteği var. Tema değişkeni: `font-display`.
- **Metin:** Geist (mevcut), sade ve okunaklı.
- Başlıklar BÜYÜK HARF ve geniş harf aralığıyla yazılabilir ("FOOTBALL MANAGEMENT" gibi).

## İkonlar
- İnce çizgili (outline), yuvarlatılmış kare çerçeve içinde, Silver renk; aktifken Lime.
- Mokaptaki ikonlar: kadro (insanlar), taktik (X–O okları), finans (para), stadyum, kupa.
- Öneri: `lucide-react` ikon seti bu stile uyar (eklemek için önce grupta konuşun — yeni paket).

## Logo
- Ana logo: taçlı kalkan + aslan + top, altında "FUTBALLION / FOOTBALL MANAGEMENT".
- Kısa logo: taçlı "F" (uygulama ikonu, favicon).
- Logo dosyaları `apps/web/public/brand/` klasörüne konacak (PNG ve tercihen SVG).
- Mokap görseli: `docs/brand/mockup.png`.

> Not: Bu, oyunun **kendi** logosudur. Menajerlerin kulüp logoları ayrıdır (bkz. GAME_DESIGN → Kulüp kurma).

## Oyun içi arayüz hedefi (2 Aralık 2026)
Sahibinin onayladığı yön: `docs/brand/ana-sayfa-mockup.png`. Ekranlar yazıyla değil görselle anlatılır.
- Az yazı: açıklama paragrafı yok; başlık, sayı, arma, ikon ve tek bir lime ana eylem.
- Kartlar: koyu cam panel, ince yeşil kenar, sol üstte lime çizgili kısa başlık ("— İlk 11").
- Arka planda gece stadyumu ışıkları; armalar ve formalar büyük ve belirgin.
- Alt menü bütün ekran boyutlarında: Kulüp, Kadro, Taktik, Fikstür, Daha fazla. Aktif sekme lime zeminli.
- Üst çubuk: oyun logosu solda; menajer adı, "Menajer" etiketi ve avatar sağda.
