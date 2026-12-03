"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { matchSharePath, reportMatchId } from "../lib/share-path";

export function ShareMatchButton({ matchId, goal }: { matchId?: string; goal?: number }) {
  const path = usePathname();
  const href = matchSharePath(matchId ?? reportMatchId(path), goal);
  const [status, setStatus] = useState("");
  if (!href) return null;
  const sharePath = href;

  async function share() {
    const url = new URL(sharePath, window.location.origin).href;
    setStatus("");
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: goal === undefined ? "Maç özeti" : "Gol klibi", url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Bağlantı kopyalandı.");
    } catch {
      setStatus(url);
    }
  }

  return <span className="inline-flex flex-wrap items-center gap-2">
    <button type="button" onClick={share} className="rounded-lg bg-brand-green px-2.5 py-1.5 text-sm font-bold text-brand-silver">Paylaş</button>
    <span role="status" className="break-all text-sm text-brand-silver">{status}</span>
  </span>;
}
