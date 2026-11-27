import type { ReactNode } from "react";
import { AppShell } from "@/features/layout/AppShell";

export default function GameLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
