"use client";

import { useSyncExternalStore } from "react";
import { parseQualityPreference, type QualityPreference } from "../match-3d/quality/quality";

// Yayın ayarlarıyla aynı tercih. FPS, tarayıcı RAF'ı yerine 3D tuvalinde ölçülür.
const storageKey = "futballion.match-quality";
const preferenceEvent = "futballion:match-quality";
let sessionPreference: QualityPreference | undefined;

function readPreference() {
  if (sessionPreference !== undefined) return sessionPreference;
  try {
    return parseQualityPreference(window.localStorage.getItem(storageKey));
  } catch {
    return "auto";
  }
}

function subscribe(notify: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) notify();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(preferenceEvent, notify);
  return () => {
    window.removeEventListener("storage", onStorage);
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

export function useQualityPreference() {
  const preference = useSyncExternalStore(subscribe, readPreference, (): QualityPreference => "auto");
  return { preference, setPreference };
}
