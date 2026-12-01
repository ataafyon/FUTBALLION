import type { ReactNode } from "react";
import { AppShell } from "@/features/layout/AppShell";
import { ClientErrorListener } from "@/lib/ClientErrorListener";

export default function GameLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell>
      <ClientErrorListener />
      {children}
    </AppShell>
  );
}
