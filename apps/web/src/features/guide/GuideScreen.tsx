import Image from "next/image";
import Link from "next/link";
import "@/features/layout/stadium-theme.css";
import { guideSections, tacticExamples } from "./sections";

const focusStyle = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-lime";

export function GuideScreen() {
  return (
    <main className="oyun-sahne flex-1 px-4 pt-[max(2rem,env(safe-area-inset-top))] pb-8 text-brand-silver sm:px-8 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <header className="rounded-2xl border border-brand-green/60 bg-brand-deep px-5 py-8 sm:px-10 sm:py-12">
          <Link href="/" className={`inline-flex min-h-11 items-center gap-2 font-display text-lg font-extrabold italic hover:text-brand-lime ${focusStyle}`}>
            <Image src="/brand/arma.webp" alt="" width={268} height={283} className="h-12 w-auto" />
            FUTBALLION
          </Link>
          <h1 className="mt-4 font-display text-4xl font-extrabold italic sm:text-6xl">Nasıl oynanır?</h1>
          <p className="mt-4 max-w-xl leading-relaxed">
            Kendi kulübünü kur, maç planını hazırla ve takımını üst liglere taşı.
          </p>
        </header>

        <nav aria-labelledby="guide-contents" className="my-6 rounded-2xl border border-brand-green/60 bg-brand-deep p-4 sm:p-6">
          <h2 id="guide-contents" className="mb-2 font-display text-lg font-bold">İçindekiler</h2>
          <ul className="grid grid-cols-2 gap-x-2 gap-y-1 sm:grid-cols-4">
            {guideSections.map(({ id, title }) => (
              <li key={id}>
                <a href={`#${id}`} className={`flex min-h-11 items-center rounded-lg px-2 text-sm underline underline-offset-4 hover:bg-brand-deep hover:text-brand-lime ${focusStyle}`}>
                  {title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="grid gap-4 md:grid-cols-2">
          {guideSections.map(({ id, title, icon, description }) => (
            <section key={id} id={id} aria-labelledby={`${id}-baslik`} className="scroll-mt-6 rounded-2xl border border-brand-green/60 bg-brand-deep/50 p-5 target:border-brand-lime sm:p-6">
              <div className="flex items-center gap-3">
                <span className={`grid size-11 shrink-0 place-items-center rounded-xl border border-brand-green bg-brand-charcoal ${id === "rozetler" ? "text-brand-gold" : "text-brand-silver"}`}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d={icon} />
                  </svg>
                </span>
                <h2 id={`${id}-baslik`} className="font-display text-2xl font-extrabold italic">{title}</h2>
              </div>
              <p className="mt-4 leading-relaxed">{description}</p>
              {id === "taktikler" && (
                <table className="mt-4 w-full border-collapse text-left text-sm">
                  <caption className="sr-only">Taktik seçimlerinin artıları ve bedelleri</caption>
                  <thead className="bg-brand-charcoal">
                    <tr>
                      <th scope="col" className="p-2">Seçim</th>
                      <th scope="col" className="p-2">Artısı</th>
                      <th scope="col" className="p-2">Bedeli</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tacticExamples.map(([choice, benefit, cost]) => (
                      <tr key={choice} className="border-b border-brand-green/60 align-top">
                        <th scope="row" className="p-2 font-semibold">{choice}</th>
                        <td className="p-2">{benefit}</td>
                        <td className="p-2">{cost}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          ))}
        </div>

        <footer className="mt-8 text-center">
          <Link href="/kulup-kur" className={`inline-flex min-h-12 items-center justify-center rounded-xl bg-brand-lime px-8 py-3 font-display text-xl font-extrabold italic text-brand-charcoal hover:bg-brand-lime/85 ${focusStyle}`}>
            Kulübünü kur
          </Link>
        </footer>
      </div>
    </main>
  );
}
