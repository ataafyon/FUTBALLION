"use client";

import { useEffect, useEffectEvent, useState, useSyncExternalStore } from "react";
import {
  getQualityProfile,
  parseQualityPreference,
  recordFrame,
  resetFpsWindow,
  type QualityPreference,
  type QualityProfile,
} from "./quality";

const storageKey = "futballion.match-quality";
const preferenceEvent = "futballion:match-quality";
let sessionPreference: QualityPreference | undefined;

function getPreference() {
  if (sessionPreference !== undefined) return sessionPreference;
  try {
    return parseQualityPreference(window.localStorage.getItem(storageKey));
  } catch {
    return "auto";
  }
}

function getServerPreference(): QualityPreference {
  return "auto";
}

function subscribe(notify: () => void) {
  function handleStorage(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) notify();
  }

  window.addEventListener("storage", handleStorage);
  window.addEventListener(preferenceEvent, notify);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(preferenceEvent, notify);
  };
}

function setPreference(preference: QualityPreference) {
  try {
    window.localStorage.setItem(storageKey, preference);
    sessionPreference = undefined;
  } catch {
    sessionPreference = preference;
  }
  window.dispatchEvent(new Event(preferenceEvent));
}

/** Çizici her kareyi bu döngüden alır. Zaman damgası canlı maç saatine göre yorumlanır. */
export function useMatchQuality(
  draw: (timestamp: number, profile: QualityProfile) => void,
) {
  const preference = useSyncExternalStore(subscribe, getPreference, getServerPreference);
  const [automaticQuality, setAutomaticQuality] = useState<"high" | "low">("high");
  const profile = getQualityProfile(preference, automaticQuality);
  const drawFrame = useEffectEvent((timestamp: number) => draw(timestamp, profile));
  const getAutomaticQuality = useEffectEvent(() => automaticQuality);

  useEffect(() => {
    let measurement = resetFpsWindow(getAutomaticQuality());
    let frameId: number | undefined;
    let active = true;

    function tick(timestamp: number) {
      frameId = undefined;
      if (!active || document.hidden) return;

      if (preference === "auto") {
        const next = recordFrame(measurement, timestamp);
        if (next.quality !== measurement.quality) setAutomaticQuality(next.quality);
        measurement = next;
      }
      drawFrame(timestamp);
      if (active) updateVisibility();
    }

    function updateVisibility() {
      if (document.hidden) {
        if (frameId !== undefined) window.cancelAnimationFrame(frameId);
        frameId = undefined;
        measurement = resetFpsWindow(measurement.quality);
      } else if (frameId === undefined) {
        frameId = window.requestAnimationFrame(tick);
      }
    }

    document.addEventListener("visibilitychange", updateVisibility);
    updateVisibility();
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", updateVisibility);
      if (frameId !== undefined) window.cancelAnimationFrame(frameId);
    };
  }, [preference]);

  return { preference, setPreference, profile };
}
