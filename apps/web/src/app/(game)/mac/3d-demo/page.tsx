import type { Metadata } from "next";
import { sampleMatchScript } from "../sample-script";
import { StadiumPreview } from "./StadiumPreview";

export const metadata: Metadata = { title: "3D saha demosu" };

export default function PitchDemoPage() {
  return (
    <section className="mx-auto max-w-6xl space-y-4 text-brand-silver">
      <h1 className="font-display text-3xl font-extrabold italic">3D saha demosu</h1>
      <StadiumPreview script={sampleMatchScript()} />
    </section>
  );
}
