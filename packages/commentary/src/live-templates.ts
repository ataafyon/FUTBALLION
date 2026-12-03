import type { ActionKind } from "@futballion/match-script";

// $ = eylemi yapan oyuncu, % = ikinci oyuncu (pası alan, giren yedek vb.).
// Ad hep yalın hâlde ve ardından ayrı bir kelimeyle gelir; Türkçe ek sorunu çıkmaz.
// Her türün ilk altı cümlesinin sırası korunur (live.ts testleri ilk seçeneğe dayanır).
export const LIVE_TEMPLATES = {
  kickoff: [
    "Santra!", "Başladık!", "$ santrayı yapıyor!", "İlk pas santradan!", "Top oyunda!", "Oyun santradan başlıyor!",
    "$ oyunu başlatıyor!", "Santra yapıldı!", "$ santrada topa ilk dokunan oyuncu!", "Top yeniden oyunda!",
    "$ santrayla oyunu açtı!", "Santrada $!", "$ topu arkadaşına verdi, oyun başladı!", "$ düdükle birlikte topa dokundu!",
  ],
  pass: [
    "Pas!", "Aktardı!", "$ pası veriyor!", "$ topu aktarıyor!", "$ pasla oynuyor!", "$ topu paylaşıyor!",
    "$ topu % ile buluşturdu!", "$ pasını % için çıkardı!", "$ boştaki arkadaşını gördü!", "$ oyunu kurmaya çalışıyor!",
    "Top % ile buluştu!", "$ tek dokunuşla aktardı!", "Paslar dönüyor!", "$ acele etmeden pasını verdi!",
    "$ topu kısa oynadı!", "$ ile % arasında pas!",
  ],
  long_ball: [
    "Orta!", "Havalandırdı!", "$ uzun oynuyor!", "$ topu havalandırıyor!", "$ ortayı açıyor!", "Top havadan gidiyor!",
    "$ uzun topu % için gönderdi!", "$ oyunun yönünü değiştirdi!", "$ topu derine attı!", "Uzun top % ile buluştu!",
    "Top havada süzülüyor!", "$ uzaklara oynadı!", "$ havadan % arıyor!",
  ],
  dribble: [
    "Çalım!", "Sürüyor!", "$ topu sürüyor!", "$ topla ilerliyor!", "$ topu taşıyor!", "Topla devam ediyor!",
    "$ rakibinin üstüne gidiyor!", "$ alan buldu, ilerliyor!", "$ topu ayağından bırakmıyor!", "$ hızlanıyor!",
    "$ önünü açtı!", "$ topla koşuyor!",
  ],
  tackle: [
    "Kaptı!", "Müdahale!", "$ topu kapıyor!", "$ topu söküyor!", "Topu rakibinden aldı!", "Müdahaleyle topu aldı!",
    "$ zamanlamayı tutturdu, top onda!", "$ temiz bir müdahaleyle topu kazandı!", "$ ikili mücadeleden galip çıktı!",
    "$ kararlı girdi, top onda!", "Sert ama temiz müdahale!", "$ omuz omuza mücadeleyi kazandı!",
  ],
  interception: [
    "Kesti!", "Araya!", "$ pası kesiyor!", "$ araya giriyor!", "Pas yolu kapandı!", "Pasın arasına girdi!",
    "$ pası okudu!", "$ doğru yerdeydi!", "$ araya girip topu kazandı!", "Pas hedefini bulamadı!",
    "$ topu sahiplendi!", "Top el değiştirdi!", "$ pas yolunu kapattı!",
  ],
  shot: [
    "Şut!", "Vurdu!", "$ şut çekiyor!", "$ kaleyi deniyor!", "$ topa vuruyor!", "Kaleye bir şut!",
    "$ kaleye doğru gönderdi!", "$ sert vurdu!", "$ şansını deniyor!", "$ ilk fırsatta vurdu!", "Şut geliyor!",
    "$ çerçeveyi arıyor!", "$ bekletmeden vurdu!", "Kaleye doğru tehlikeli vuruş!",
  ],
  header: [
    "Kafa!", "Kafayla!", "$ kafayı vuruyor!", "$ kafa vuruyor!", "$ kafasıyla vuruyor!", "Kafayla bir vuruş!",
    "$ yükseldi, kafayı vurdu!", "$ havada topa ilk dokundu!", "$ kafayla kaleye gönderdi!",
    "$ kafayla şansını deniyor!", "Kafa vuruşu kaleye gidiyor!", "$ hava topunda üstün çıktı!",
  ],
  save: [
    "Kurtardı!", "Çıkardı!", "$ topu çıkarıyor!", "$ gole izin vermiyor!", "$ şutu kurtarıyor!", "Müthiş kurtarış!",
    "$ uzandı, çıkardı!", "$ refleksleriyle kurtardı!", "$ yerini iyi tuttu!", "$ geçit vermiyor!",
    "$ kalesini koruyor!", "Kaleci son anda müdahale etti!", "$ ayakta kaldı, kurtardı!", "$ yine engel oldu!",
  ],
  miss: [
    "Dışarı!", "Girmedi!", "$ kaleyi bulamadı!", "Bu vuruş gol olmadı!", "Hedefi bulmadı!", "Top ağlarla buluşmadı!",
    "Az farkla dışarı!", "Top auta gitti!", "$ çerçeveyi tutturamadı!", "Kaleyi bulmadı, top dışarıda!",
    "$ hedefi ıskaladı!", "Top kale yanından auta çıktı!", "$ istediği vuruşu yapamadı!", "Bu sefer olmadı!",
  ],
  goal: [
    "GOOOL!", "Gol!", "$ ağları sarstı!", "$ golü attı!", "Top ağlarda!", "Ağlar havalandı!",
    "$ topu filelere gönderdi!", "$ affetmedi!", "Ve gol!", "$ kaleciye şans tanımadı!",
  ],
  goal_return: [
    "Top santraya dönüyor.", "Top orta noktaya gidiyor.", "$ topu ortaya gönderiyor.", "$ topu ağlardan alıyor.",
    "Top orta noktada.", "Santra için top hazır.",
  ],
  celebration: [
    "Sevinç!", "Kutlama!", "$ golü kutluyor!", "$ sevincini yaşıyor!", "Gol sevinci başladı!", "Tribünler sevinci paylaşıyor!",
    "$ tribünlere koşuyor!", "$ takım arkadaşlarıyla sevinçte!", "Stat ayakta!", "$ yumruğunu sıktı!",
    "$ kollarını açtı, sevinç büyük!", "Takım arkadaşları $ ile kucaklaşıyor!",
  ],
  foul: [
    "Faul!", "Düdük!", "$ faul yapıyor!", "$ rakibini durdurdu. Faul!", "Hakem faulü verdi!", "Faulle oyun durdu!",
    "$ rakibini düşürdü!", "$ geç kaldı, faul!", "$ % karşısında faul yaptı!", "Düdük çaldı, faul!",
    "$ ikili mücadelede kural dışı girdi!", "Hakem oyunu durdurdu!", "$ formadan çekti, faul!",
  ],
  yellow_card: [
    "Sarı!", "Uyarı!", "$ sarıyı gördü!", "$ sarı kart görüyor!", "Hakemin elinde sarı kart!", "Karar sarı kart!",
    "$ kartla cezalandırıldı!", "Hakem sarı kartı çıkardı!", "$ için sarı kart!", "$ itiraz ediyor ama karar sarı!",
    "Sarı kart, $ uyarıldı!",
  ],
  red_card: [
    "Kırmızı!", "İhraç!", "$ kırmızıyı gördü!", "$ oyun dışı kaldı!", "Hakemin elinde kırmızı kart!", "Karar kırmızı kart!",
    "$ soyunma odasının yolunu tuttu!", "$ için kırmızı kart!", "Hakem kırmızıyı çıkardı!", "$ oyundan atıldı!",
  ],
  corner: [
    "Korner!", "Köşeden!", "$ korneri kullanıyor!", "$ köşeden gönderiyor!", "Köşeden top oyunda!", "Korner kullanıldı!",
    "$ köşe vuruşunu kullanıyor!", "Korner kullanılıyor!", "$ topu ceza sahasına gönderiyor!",
    "Köşe vuruşu ceza sahasına!", "$ korner için topun başında!", "Ceza sahası kalabalık, korner!",
  ],
  free_kick: [
    "Frikik!", "Serbest!", "$ serbest vuruşu kullanıyor!", "$ frikiği kullanıyor!", "Serbest vuruş kullanıldı!", "Faul atışıyla devam!",
    "$ topun başında!", "Serbest vuruş kullanılıyor!", "$ duran topu kullanıyor!", "$ frikiği gönderdi!",
    "Duran top kullanıldı!",
  ],
  penalty: [
    "Penaltı!", "Noktadan!", "$ penaltıyı kullanıyor!", "$ penaltıda vuruyor!", "Penaltı vuruşu geldi!", "Top penaltı noktasından çıktı!",
    "$ topun başında, vuruş!", "$ penaltıyı vuruyor!", "Herkes nefesini tuttu, penaltı!", "$ kaleciyle karşı karşıya!",
  ],
  penalty_missed: [
    "Kaçtı!", "Kaçırdı!", "$ penaltıyı kaçırdı!", "Penaltı gol olmadı!", "Penaltıdan gol çıkmadı!", "Penaltı fırsatı kaçtı!",
    "$ penaltıdan yararlanamadı!", "Penaltı kaçtı!", "$ penaltıda gol bulamadı!", "Noktadan gol yok!",
  ],
  offside: [
    "Ofsayt!", "Bayrak!", "$ ofsaytta kaldı!", "$ ofsayda yakalandı!", "Bayrak havada, ofsayt!", "Ofsayt düdüğü geldi!",
    "Ofsayt kararı!", "$ erken çıktı, ofsayt!", "Yan hakem bayrağı kaldırdı!",
  ],
  injury: [
    "Sakatlık!", "Yerde!", "$ yerde kaldı!", "$ sakatlık geçiriyor!", "Sakatlık nedeniyle oyun durdu!", "$ yerde, sakatlık var!",
    "$ acı içinde!", "Sağlık ekibi sahada!", "$ tedavi görüyor!", "Oyun sakatlık için durdu!",
    "$ yerde kaldı, sağlık ekibi geliyor!",
  ],
  substitution: [
    "Değişiklik!", "Değişim!", "$ oyundan çıkıyor!", "$ yerini bırakıyor!", "Oyuncu değişikliği var!", "$ çıkıyor, % giriyor!",
    "$ kenara geliyor, % oyunda!", "% oyuna giriyor!", "$ yerini % için bırakıyor!", "% sahaya adım attı!",
    "Değişiklik: $ çıktı, % girdi!", "Kenardan hamle, % oyunda!",
  ],
  half_time: [
    "Devre!", "Ara!", "İlk yarı bitti!", "Devre arasına gidiyoruz!", "İlk yarının son düdüğü!", "Takımlar devre arasına giriyor!",
  ],
  full_time: [
    "Bitti!", "Final!", "Maç sona erdi!", "Son düdük geldi!", "Karşılaşma tamamlandı!", "Hakem maçı bitirdi!",
  ],
  extra_time: ["Uzatma başladı!", "Uzatmadayız!", "Uzatma oynanıyor!", "Uzatma!", "Oyun sürüyor!", "Devam!"],
  shootout_start: ["Penaltılar başlıyor!", "Sıra penaltılarda!", "Penaltı atışları!", "Penaltılar!", "İlk atış!", "Vuruşlar!"],
  shootout_kick: ["Vuruş!", "Penaltı!", "Topun başında!", "Hazır!", "Atış!", "Vurdu!"],
  shootout_result: ["Sonuç!", "Atış bitti!", "Vuruş tamam!", "Penaltı bitti!", "Atış tamam!", "Tamam!"],
} satisfies Record<ActionKind, [string, string, string, string, string, string, ...string[]]>;

/** Aynı eylem türünün özel durumları (kale vuruşu, taç vb.). Motor bunları başka türlerle gönderir. */
export const SITUATION_TEMPLATES = {
  goal_kick: [
    "Kale vuruşu!", "$ kale vuruşunu kullanıyor!", "$ oyunu kaleden başlatıyor!", "Oyun kaleden başlıyor!",
    "$ topu kaleden uzağa gönderdi!", "Kale vuruşu kullanıldı!",
  ],
  keeper_distribution: [
    "$ topu hemen oyuna soktu!", "$ oyunu çabuk başlatıyor!", "$ oyunu elle başlattı!", "$ topu arkadaşına verdi!",
    "Kaleci oyunu başlattı!", "$ topu % için oyuna soktu!",
  ],
  keeper_volley: [
    "$ voleyle uzağa gönderdi!", "$ topu havadan ileri yolladı!", "$ elinden bırakıp vurdu!",
    "Kaleciden uzun top!", "$ oyunu uzun başlattı!",
  ],
  throw_in: [
    "Taç!", "$ taç atışını kullanıyor!", "$ taçtan oyuna soktu!", "Taç atışıyla devam!", "$ topu taçtan attı!",
    "Oyun taçla sürüyor!", "$ taçtan % arıyor!",
  ],
  out_for_throw: [
    "Top taça çıktı!", "Top çizgiyi geçti!", "Taç çizgisinden dışarı!", "$ topu taça kaçırdı!",
    "Top oyun alanını terk etti!", "$ topu çizgide tutamadı!",
  ],
  second_half: [
    "İkinci yarı başladı!", "$ ikinci yarıyı başlatıyor!", "Devre arası bitti, oyun başladı!",
    "İkinci 45 dakika başladı!", "Takımlar sahada, ikinci yarı başlıyor!",
  ],
} as const;

export type Situation = keyof typeof SITUATION_TEMPLATES;
