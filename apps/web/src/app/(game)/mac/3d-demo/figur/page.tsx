
import type { Metadata } from "next";
import { FigureDemo } from "./FigureDemo";

export const metadata: Metadata = { title: "Oyuncu figürü" };

export default function FigureDemoPage() {
  return (
    <section className="mx-auto max-w-3xl space-y-4 rounded-xl bg-brand-charcoal p-4 text-brand-silver sm:p-6">
      <h1 className="font-display text-2xl font-extrabold italic sm:text-3xl">Oyuncu figürü</h1>
      <FigureDemo />
    </section>
  );
}
