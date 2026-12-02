import type { ActionKind } from "@futballion/match-script";

export const LIVE_TEMPLATES = {
  kickoff: [
    "Santra!", "Başladık!", "$ santrayı yapıyor!", "İlk pas santradan!", "Top oyunda!", "Oyun santradan başlıyor!",
  ],
  pass: [
    "Pas!", "Aktardı!", "$ pası veriyor!", "$ topu aktarıyor!", "$ pasla oynuyor!", "$ topu paylaşıyor!",
  ],
  long_ball: [
    "Orta!", "Havalandırdı!", "$ uzun oynuyor!", "$ topu havalandırıyor!", "$ ortayı açıyor!", "Top havadan gidiyor!",
  ],
  dribble: [
    "Çalım!", "Sürüyor!", "$ topu sürüyor!", "$ topla ilerliyor!", "$ topu taşıyor!", "Topla devam ediyor!",
  ],
  tackle: [
    "Kaptı!", "Müdahale!", "$ topu kapıyor!", "$ topu söküyor!", "Topu rakibinden aldı!", "Müdahaleyle topu aldı!",
  ],
  interception: [
    "Kesti!", "Araya!", "$ pası kesiyor!", "$ araya giriyor!", "Pas yolu kapandı!", "Pasın arasına girdi!",
  ],
  shot: [
    "Şut!", "Vurdu!", "$ şut çekiyor!", "$ kaleyi deniyor!", "$ topa vuruyor!", "Kaleye bir şut!",
  ],
  header: [
    "Kafa!", "Kafayla!", "$ kafayı vuruyor!", "$ kafa vuruyor!", "$ kafasıyla vuruyor!", "Kafayla bir vuruş!",
  ],
  save: [
    "Kurtardı!", "Çıkardı!", "$ topu çıkarıyor!", "$ gole izin vermiyor!", "$ şutu kurtarıyor!", "Müthiş kurtarış!",
  ],
  miss: [
    "Dışarı!", "Girmedi!", "$ kaleyi bulamadı!", "Bu vuruş gol olmadı!", "Hedefi bulmadı!", "Top ağlarla buluşmadı!",
  ],
  goal: [
    "GOOOL!", "Gol!", "$ ağları sarstı!", "$ golü attı!", "Top ağlarda!", "Ağlar havalandı!",
  ],
  goal_return: [
    "Top santraya dönüyor.", "Top orta noktaya gidiyor.", "$ topu ortaya gönderiyor.", "$ topu ağlardan alıyor.",
    "Top orta noktada.", "Santra için top hazır.",
  ],
  celebration: [
    "Sevinç!", "Kutlama!", "$ golü kutluyor!", "$ sevincini yaşıyor!", "Gol sevinci başladı!", "Tribünler sevinci paylaşıyor!",
  ],
  foul: [
    "Faul!", "Düdük!", "$ faul yapıyor!", "$ rakibini durdurdu. Faul!", "Hakem faulü verdi!", "Faulle oyun durdu!",
  ],
  yellow_card: [
    "Sarı!", "Uyarı!", "$ sarıyı gördü!", "$ sarı kart görüyor!", "Hakemin elinde sarı kart!", "Karar sarı kart!",
  ],
  red_card: [
    "Kırmızı!", "İhraç!", "$ kırmızıyı gördü!", "$ oyun dışı kaldı!", "Hakemin elinde kırmızı kart!", "Karar kırmızı kart!",
  ],
  corner: [
    "Korner!", "Köşeden!", "$ korneri kullanıyor!", "$ köşeden gönderiyor!", "Köşeden top oyunda!", "Korner kullanıldı!",
  ],
  free_kick: [
    "Frikik!", "Serbest!", "$ serbest vuruşu kullanıyor!", "$ frikiği kullanıyor!", "Serbest vuruş kullanıldı!", "Faul atışıyla devam!",
  ],
  penalty: [
    "Penaltı!", "Noktadan!", "$ penaltıyı kullanıyor!", "$ penaltıda vuruyor!", "Penaltı vuruşu geldi!", "Top penaltı noktasından çıktı!",
  ],
  penalty_missed: [
    "Kaçtı!", "Kaçırdı!", "$ penaltıyı kaçırdı!", "Penaltı gol olmadı!", "Penaltıdan gol çıkmadı!", "Penaltı fırsatı kaçtı!",
  ],
  offside: [
    "Ofsayt!", "Bayrak!", "$ ofsaytta kaldı!", "$ ofsayda yakalandı!", "Bayrak havada, ofsayt!", "Ofsayt düdüğü geldi!",
  ],
  injury: [
    "Sakatlık!", "Yerde!", "$ yerde kaldı!", "$ sakatlık geçiriyor!", "Sakatlık nedeniyle oyun durdu!", "$ yerde, sakatlık var!",
  ],
  substitution: [
    "Değişiklik!", "Değişim!", "$ oyundan çıkıyor!", "$ yerini bırakıyor!", "Oyuncu değişikliği var!", "$ çıkıyor, % giriyor!",
  ],
  half_time: [
    "Devre!", "Ara!", "İlk yarı bitti!", "Devre arasına gidiyoruz!", "İlk yarının son düdüğü!", "Takımlar devre arasına giriyor!",
  ],
  full_time: [
    "Bitti!", "Final!", "Maç sona erdi!", "Son düdük geldi!", "Karşılaşma tamamlandı!", "Hakem maçı bitirdi!",
  ],
} satisfies Record<ActionKind, [string, string, string, string, string, string, ...string[]]>;
