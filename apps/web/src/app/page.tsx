import { DemoMatch } from "@/features/demo-match/DemoMatch";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 bg-[#0b1410] px-4 py-16 text-white">
      <div className="text-center">
        <h1 className="text-4xl font-black tracking-tight sm:text-5xl">FUTBALLION</h1>
        <p className="mt-2 text-white/60">Arkadaşlarınla online futbol menajerliği</p>
      </div>
      <DemoMatch />
    </main>
  );
}
