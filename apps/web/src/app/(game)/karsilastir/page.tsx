import { Suspense } from "react";
import { CompareScreen } from "@/features/compare/CompareScreen";

export const metadata = { title: "Karşılaştır" };

export default function ComparePage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="font-display text-3xl font-extrabold italic text-brand-silver">
        Oyuncu karşılaştırma
      </h1>
      <Suspense fallback={<p role="status">Oyuncular yükleniyor…</p>}>
        <CompareScreen />
      </Suspense>
    </div>
  );
}
