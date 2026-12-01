"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function RefreshAtOpening({ delayMs }: { delayMs: number }) {
  const router = useRouter();

  useEffect(() => {
    const deadline = performance.now() + delayMs;
    let timer: number;
    const scheduleRefresh = () => {
      const remaining = deadline - performance.now();
      if (remaining <= 0) {
        router.refresh();
      } else {
        timer = window.setTimeout(scheduleRefresh, Math.min(remaining, 2_147_483_647));
      }
    };
    scheduleRefresh();
    return () => window.clearTimeout(timer);
  }, [delayMs, router]);

  return null;
}
