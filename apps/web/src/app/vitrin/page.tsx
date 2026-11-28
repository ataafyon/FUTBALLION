import type { Metadata } from "next";
import { Showcase } from "@/features/showcase/Showcase";

export const metadata: Metadata = {
  title: "Bileşen vitrini | FUTBALLION",
};

export default function ShowcasePage() {
  return <Showcase />;
}
