# Spiker kesitleri (GEL-09 #312)

Bu klasöre kısa, kayıtlı spiker cümleleri konur. Klasör boşken oyun, tarayıcının konuşma sentezini kullanır.

## Kurallar

- **Tür başına 3–6 kesit:** gol, kurtarış, şut, dışarı, faul, sarı kart, kırmızı kart, korner, serbest vuruş, penaltı, ofsayt, santra, devre bitti, maç bitti.
- **Oyuncu adı okunmaz.** İsim yalnızca altyazıda kalır. Örnek cümleler: "Gol!", "Müthiş kurtarış!", "Dışarıda!"
- **Biçim:** `.opus` (tercih edilen) veya `.mp3`, mono ve kısa (1–3 sn).
- **Boyut:** `public/audio` klasörünün tamamı 2 MB'ı geçmemeli. Testler bunu kontrol eder.
- **Dosya adı:** `<tür>-<sıra>.opus`. Örnek: `goal-1.opus`, `save-2.opus`.

## Ekleme

1. Dosyaları bu klasöre koy.
2. `apps/web/src/features/match-3d/audio/commentary.ts` içindeki `COMMENTARY_CLIPS` listesine dosya adlarını yaz. Örnek: `goal: ["goal-1.opus", "goal-2.opus", "goal-3.opus"]`
3. Ses kaynağını ve lisansını aşağıdaki **Lisans** bölümüne yaz: kim kaydetti veya hangi açık lisanslı ses üreticisiyle üretildi.
4. Kontrolleri çalıştır: `pnpm test`. Listede olup klasörde olmayan dosya ya da 2 MB aşımı testi kırar.

## Lisans

Henüz kesit yok.
