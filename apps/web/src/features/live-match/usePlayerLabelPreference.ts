"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_LABEL_MODE, parseLabelMode, type LabelMode } from "./lib/labels";

// "Oyuncu adları" tercihi (GÖR-24): sayfa yenilenince korunur.
const storageKey = "futballion.match-labels";
const preferenceEvent = "futballion:match-labels";
let sessionMode: LabelMode | undefined;

function readMode(): LabelMode {
  if (sessionMode !== undefined) return sessionMode;
  try {
    return parseLabelMode(window.localStorage.getItem(storageKey));
  } catch {
    return DEFAULT_LABEL_MODE;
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

function setMode(mode: LabelMode) {
  try {
    window.localStorage.setItem(storageKey, mode);
    sessionMode = undefined;
  } catch {
    sessionMode = mode;
  }
  window.dispatchEvent(new Event(preferenceEvent));
}

export function usePlayerLabelPreference() {
  const mode = useSyncExternalStore(subscribe, readMode, (): LabelMode => DEFAULT_LABEL_MODE);
  return { mode, setMode };
}
