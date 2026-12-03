import type { Metadata } from "next";
import { Showcase } from "@/features/showcase/Showcase";

export const metadata: Metadata = {
  title: "Bileşen vitrini",
};

export default function ShowcasePage() {
  return <Showcase />;
}
