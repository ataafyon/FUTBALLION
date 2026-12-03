"use client";

// GEL-12 (#315): pil tasarrufu tercihi (Otomatik/Açık/Kapalı) ve pil durumu (destekleyen tarayıcılarda).
import { useEffect, useState, useSyncExternalStore } from "react";
import { BATTERY_SAVER_KEY, batterySaverActive, parseBatterySaverChoice, type BatterySaverChoice } from "./battery-saver";

const CHOICE_EVENT = "futballion:battery-saver";

function readChoice(): BatterySaverChoice {
  try { return parseBatterySaverChoice(window.localStorage.getItem(BATTERY_SAVER_KEY)); } catch { return "auto"; }
}

function subscribe(notify: () => void) {
  window.addEventListener(CHOICE_EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(CHOICE_EVENT, notify);
    window.removeEventListener("storage", notify);
  };
}

export function setBatterySaverChoice(choice: BatterySaverChoice) {
  try { window.localStorage.setItem(BATTERY_SAVER_KEY, choice); } catch { /* depolama kapalı */ }
  window.dispatchEvent(new Event(CHOICE_EVENT));
}

type BatteryManagerLike = EventTarget & { level: number; charging: boolean };

export function useBatterySaver() {
  const choice = useSyncExternalStore(subscribe, readChoice, (): BatterySaverChoice => "auto");
  const [battery, setBattery] = useState<{ level: number; charging: boolean } | null>(null);

  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> };
    if (typeof nav.getBattery !== "function") return;
    let manager: BatteryManagerLike | null = null;
    let active = true;
    const read = () => { if (manager && active) setBattery({ level: manager.level, charging: manager.charging }); };
    nav.getBattery().then((found) => {
      manager = found;
      read();
      found.addEventListener("levelchange", read);
      found.addEventListener("chargingchange", read);
    }).catch(() => {});
    return () => {
      active = false;
      manager?.removeEventListener("levelchange", read);
      manager?.removeEventListener("chargingchange", read);
    };
  }, []);

  return { choice, active: batterySaverActive(choice, battery), setChoice: setBatterySaverChoice };
}
