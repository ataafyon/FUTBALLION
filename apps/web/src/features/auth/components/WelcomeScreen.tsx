import Image from "next/image";
import Link from "next/link";

// İlk giriş ekranı: ekibin mokabının Türkçe sürümü (docs/brand/login-mockup-tr.jpg) birebir kullanılır.
// Türkçe yazılar, asıl mokabın (login-mockup.jpg) üzerine Exo 2 yazı tipiyle çizildi.
// Görseldeki GİRİŞ YAP / KAYIT OL butonlarının tam üstüne tıklanabilir alanlar yerleştirilir.
// Konumlar görselin piksel ölçülerinden (1672×941) yüzde olarak hesaplandı; görsel değişirse burası güncellenmeli.
const IMAGE = { src: "/brand/giris-ekrani-tr.webp", width: 1672, height: 941 };

const HOTSPOTS = [
  { href: "/giris", label: "Giriş yap", left: 23.09, top: 67.8, width: 25.54, height: 10.95 },
  { href: "/kayit", label: "Kayıt ol", left: 51.32, top: 67.8, width: 25.66, height: 10.95 },
] as const;

export function WelcomeScreen() {
  return (
    <main className="relative flex min-h-dvh flex-1 flex-col items-center justify-center overflow-hidden bg-[#04080a] text-brand-silver">
      {/* Kenarlarda boşluk kalırsa aynı görselin bulanık hali doldurur. */}
      <Image src={IMAGE.src} alt="" fill priority sizes="100vw" className="scale-110 object-cover opacity-40 blur-2xl" aria-hidden />

      <div
        className="relative w-full"
        style={{ maxWidth: `min(100vw, calc(100dvh * ${IMAGE.width} / ${IMAGE.height}))` }}
      >
        <Image
          src={IMAGE.src}
          width={IMAGE.width}
          height={IMAGE.height}
          priority
          sizes="100vw"
          className="h-auto w-full select-none"
          alt="FUTBALLION — Futbol Menajerliği. Eşit başla, efsane bitir. FUTBALLION'a hoş geldin."
        />
        <h1 className="sr-only">FUTBALLION</h1>
        {HOTSPOTS.map((h) => (
          <Link
            key={h.href}
            href={h.href}
            aria-label={h.label}
            className="absolute rounded-[1.6vw] transition-shadow hover:shadow-[0_0_40px_4px_var(--color-brand-lime)] focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-brand-lime"
            style={{ left: `${h.left}%`, top: `${h.top}%`, width: `${h.width}%`, height: `${h.height}%` }}
          />
        ))}
      </div>

      {/* Telefonda görsel küçük kaldığı için büyük Türkçe butonlar. */}
      <div className="relative mt-4 grid w-full max-w-sm gap-3 px-5 sm:hidden">
        <Link
          href="/giris"
          className="flex min-h-14 items-center justify-center rounded-xl border border-brand-silver/70 bg-brand-charcoal font-display text-lg font-extrabold italic"
        >
          GİRİŞ YAP
        </Link>
        <Link
          href="/kayit"
          className="flex min-h-14 items-center justify-center rounded-xl bg-brand-lime font-display text-lg font-extrabold italic text-brand-charcoal shadow-[0_0_24px_-7px_var(--color-brand-lime)]"
        >
          KAYIT OL
        </Link>
        <Link href="/nasil-oynanir" className="mx-auto mt-3 block w-fit text-sm text-brand-silver underline underline-offset-4 hover:text-brand-lime focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-lime">
          Nasıl oynanır?
        </Link>
      </div>

      <nav className="relative mt-3 mb-4 flex gap-5 text-sm text-brand-silver/70 sm:absolute sm:bottom-3 sm:mt-0 sm:mb-0">
        <Link href="/nasil-oynanir" className="underline underline-offset-4 hover:text-brand-lime">
          Nasıl oynanır?
        </Link>
        {/* Geçici: giriş/kayıt herkes için açılana kadar oyunu denemek için. */}
        <Link href="/kulup" className="underline underline-offset-4 hover:text-brand-lime">
          Giriş yapmadan dene →
        </Link>
      </nav>
    </main>
  );
}
