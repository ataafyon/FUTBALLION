# 0004 — Bölgeli saha, detaylı mevkiler ve dizilişler

**Tarih:** 2026-11-29 · **Durum:** Kabul edildi · GAME_DESIGN §2, §3 ve §9'u genişletir

## Karar
Diziliş, maçın en önemli kararlarından biridir. Bu yüzden saha forvet, orta saha ve defans gibi üç dört parçaya değil, **30 bölgeye** bölünür. Motor her oyuncunun **dizilişteki yerine** bakar.

### 1. Saha: 6 şerit × 5 koridor = 30 bölge
- **Şerit (boyuna, kendi kalemizden rakip kaleye):**
  - 0 kendi ceza sahası
  - 1 savunma
  - 2 ön savunma (6 numara bölgesi)
  - 3 orta saha
  - 4 hücum orta sahası (10 numara bölgesi)
  - 5 rakip ceza sahası
- **Koridor (enine):**
  - 0 sol kanat
  - 1 sol iç koridor
  - 2 merkez
  - 3 sağ iç koridor
  - 4 sağ kanat
- Bizim (şerit s, koridor k) bölgemiz, rakibin (5−s, 4−k) bölgesiyle karşı karşıyadır.

### 2. Detaylı mevkiler (14 rol)
| Rol | Türkçe | Hat |
|---|---|---|
| GK | Kaleci | GK |
| CB | Stoper | DF |
| LB / RB | Sol bek / Sağ bek | DF |
| LWB / RWB | Sol / Sağ kanat bek | DF |
| DM | Ön libero | MF |
| CM | Merkez orta saha | MF |
| LM / RM | Sol / Sağ orta saha | MF |
| AM | Ofansif orta saha (10 numara) | MF |
| LW / RW | Sol / Sağ kanat | FW |
| ST | Santrfor | FW |

- Oyuncunun asıl mevkisi bu 14 rolden biridir. Eski 4'lü mevki (GK/DF/MF/FW), rolün **hattı** olarak kalır; mevcut kodun çoğu bozulmaz.
- Rol kuruluşta seçilir. Lig başladıktan sonra yaş ve özellikler gibi rol de kilitlenir.
- Eşit başlangıç değişmez: herkes rolleri serbestçe seçer, özellikler yine hepsi 50'dir.
- Mevcut oyuncular şöyle dönüştürülür: DF → CB, MF → CM, FW → ST, GK → GK.
- Bot kadrosu (25 oyuncu): 2 GK, 4 CB, 2 LB, 2 RB, 2 DM, 3 CM, 1 LM, 1 RM, 2 AM, 1 LW, 1 RW, 4 ST.

### 3. Dizilişler = yerlerin listesi
- Her diziliş 11 **yer** (slot) tanımlar. Her yerin bir rolü ve sahada bir ana bölgesi vardır (şerit, koridor).
- Mevcut 7 dizilişe 4 diziliş eklenir. Toplam 11 diziliş:
  - mevcut: 4-4-2, 4-3-3, 4-2-3-1, 3-5-2, 5-3-2, 4-5-1, 3-4-3
  - yeni: 4-1-4-1, 4-1-2-1-2 (elmas), 5-4-1, 3-4-2-1
- Örnek: 4-3-3'te iki stoper (1,1) ve (1,3) bölgesinde durur. Sol kanat (4,0), santrfor (5,2) bölgesindedir.

### 4. Yerine uyum (mevkisinde oynamama cezası)
Oyuncunun gücü mevki uyumuyla çarpılır. Oyuncunun asıl rolü dizilişteki yerin rolüyle aynıysa uyum 1,00'dır. Örneğin stoper, (1,1) bölgesindeki sol stoper yerinde tam uyumla oynar.

| Şerit | Roller ve ana bölgeleri (şerit, koridor) |
|---|---|
| 0 | GK (0,2) |
| 1 | CB (1,2), LB (1,0), RB (1,4) |
| 2 | LWB (2,0), RWB (2,4), DM (2,2) |
| 3 | CM (3,2), LM (3,0), RM (3,4) |
| 4 | AM (4,2), LW (4,0), RW (4,4) |
| 5 | ST (5,2) |

Saha oyuncusunun rolü farklıysa asıl rolünün ana bölgesi ile dizilişteki yerin bölgesi arasındaki uzaklık, şerit farkının mutlak değeri ile koridor farkının mutlak değerinin yarısı toplanarak hesaplanır. Uyum `max(0,35, 0,97 − 0,10 × uzaklık)` olur. Hedef rolün ana bölgesi örnek alındığında CM → DM ve LB → LWB 0,87 uyum alır. LB → RB ve ST → LW için uyum 0,77, CB → ST için 0,57, LB → RW için 0,47 olur. Kaleci saha oyuncusu rolünde 0,30 uyum alır.

**Kaleci kuralı:** İlk 11'in 1. yeri her zaman kalecidir ve oraya sadece asıl rolü GK olan oyuncu konabilir. İlk 11'de başka kaleci olamaz. Bu kural sunucuda (veritabanı kuralı) da uygulanır.

### 5. Motor: bölge gücü ve atak akışı
- **Etki alanı:** Her oyuncu ana bölgesini 1,0, komşu bölgeleri (çapraz dahil) 0,5, iki bölge ötesini 0,2 ağırlıkla kapsar.
- **Bölge gücü bir ortalama değil, toplamdır:**
  - Bölgeyi kapsayan oyuncuların "etki × ilgili özellikler × yerine uyum × kondisyon" değerleri toplanır.
  - Boş bırakılan bölge zayıftır. "Herkesi forvete koy" açığı böylece kapanır.
- **Atağın ilerleyişi:**
  1. Top hangi koridordan oyuna sokulacak? Orta sahadaki koridor üstünlüğü bunu belirler.
  2. Atak şerit şerit ilerler. Her adımda bizim hücum gücümüz, rakibin karşı bölgedeki savunma gücüyle karşılaştırılır.
  3. Rakip ceza sahasına ulaşan atakta şut kalitesini belirleyenler:
     - bitiricilik, pozisyon alma ve kafa;
     - kanattan gelen atakta orta ve kafa;
     - rakip savunma ve kalecinin refleksi.
- **Talimatlar bölgeleri kaydırır:**
  - savunma hattı yüksek/düşük → defans bir şerit ileri/geri;
  - pres → hücum şeritlerinde ilk 60 dakika etki artar;
  - oyun tarzı → bekler ve orta sahalar atakta bir şerit ileri çıkar, karşılığında arkada boşluk kalır;
  - pas tipi → uzun pas şerit atlatır ama başarı ihtimali düşer.
- Aynı girdi ve aynı seed her zaman aynı sonucu verir. Penaltı, frikik, korner, kart ve sakatlık mantığı korunur.

### 6. Denge şartları (otomatik testle kilitlenir)
- Bütün oyuncular eşitken (hepsi 50) her diziliş, diğer bütün dizilişlere karşı en az 400 maç oynar.
- Hiçbir dizilişin genel galibiyet oranı (beraberlik hariç) %40'ın altına düşmez, %60'ın üstüne çıkmaz.
  → "Tek doğru diziliş" yoktur.
- Her dizilişin, %55'ten fazla kaybettiği en az bir rakip dizilişi vardır.
  → Taş-kağıt-makas gibidir; rakibe göre seçmek önemlidir.
- Doğru mevkilere dizilmiş kadro, aynı oyuncularla rastgele dizilmiş kadroyu en az %70 yener.
- Maç başına ortalama gol 2,3–3,0 arasında kalır.

## Neden
- Ekip kararı: dizilişler ve sahadaki bölgeler maçı gerçekten belirlemeli.
- Bölge gücünün toplam olması ve mevkisinde oynamama cezası, adil oyunu korur: sonucu kadroyu doğru kurma kararı belirler, bir açık değil.

## Kartlar (sırayla)
1. Ortak tipler: roller, bölgeler, diziliş yerleri, mevki uyumu (`packages/shared`)
2. Bölgeli maç motoru ve denge testleri (`packages/engine`) · 3. Veritabanı ve bot kadroları (`supabase/migrations`, `packages/worldgen`). 2 ve 3 paralel yapılır.
4. Takım kurma ve kadro ekranlarında rol
5. Taktik ekranı, sunucu maç günü ve bot taktik seçici
6. Canlı maç (2D/3D) oyuncuları bölgelerine göre yerleştirsin
