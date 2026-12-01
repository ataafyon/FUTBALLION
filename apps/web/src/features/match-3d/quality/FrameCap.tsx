"use client";

// GEL-12 (#315): pil tasarrufunda kareleri elle, saniyede en çok `fps` kez çizer.
// Canvas'ın frameloop'u "never" iken çalışır. Sekme görünmezken tarayıcı requestAnimationFrame'i
// durdurur; bu yüzden arka planda hiç çizim yapılmaz.
import { advance } from "@react-three/fiber";
import { useEffect } from "react";
import { createFrameLimiter } from "./battery-saver";

export function FrameCap({ fps }: { fps: number }) {
  useEffect(() => {
    const allow = createFrameLimiter(fps);
    let id = requestAnimationFrame(function tick(timestamp) {
      if (allow(timestamp)) advance(timestamp);
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [fps]);
  return null;
}
