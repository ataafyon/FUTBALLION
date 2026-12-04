import type { ReactNode } from "react";
import { AppShell } from "@/features/layout/AppShell";
import { InstallCard } from "@/features/pwa/InstallCard";
import { ServiceWorkerRegistrar } from "@/features/pwa/ServiceWorkerRegistrar";

export default function GameLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell>
      <ServiceWorkerRegistrar />
      <InstallCard />
      {children}
    </AppShell>
  );
}
