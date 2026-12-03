import { AcademyScreen } from "@/features/youth-academy/AcademyScreen";
import { loadAcademy } from "@/features/youth-academy/lib/load-academy";

export const metadata = { title: "Akademi" };

export default async function AcademyPage() {
  return <AcademyScreen academy={await loadAcademy()} />;
}
