import type { Metadata } from "next";
import { GuideScreen } from "@/features/guide/GuideScreen";

export const metadata: Metadata = {
  title: "Nasıl oynanır? | FUTBALLION",
  description: "Kadro kurmayı, maçlara hazırlanmayı ve kulübünü geliştirmeyi öğren.",
};

export default function GuidePage() {
  return <GuideScreen />;
}
