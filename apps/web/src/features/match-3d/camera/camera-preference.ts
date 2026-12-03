"use client";

import { useSyncExternalStore } from "react";
import { CAMERA_MODES, type CameraMode } from "./camera-path";

export interface CameraPreference {
  mode: CameraMode;
  behindPlayer: boolean;
  autoGoal: boolean;
  goalEnd: -1 | 1;
  goalReplays?: boolean;
}

const key = "futballion.match-camera";
const eventName = "futballion:match-camera";
const defaults: CameraPreference = { mode: "broadcast", behindPlayer: false, autoGoal: true, goalEnd: 1 };
let fallback: string | null = null;
let cachedRaw: string | null = null;
let cached = defaults;

export function parseCameraPreference(raw: string | null): CameraPreference {
  if (!raw) return defaults;
  try {
    const data: Partial<CameraPreference> = JSON.parse(raw);
    return {
      mode: CAMERA_MODES.find((mode) => mode === data?.mode) ?? defaults.mode,
      behindPlayer: data?.behindPlayer === true,
      autoGoal: data?.autoGoal !== false,
      goalEnd: data?.goalEnd === -1 ? -1 : 1,
      ...(data?.goalReplays === false && { goalReplays: false }),
    };
  } catch {
    return defaults;
  }
}

function read() {
  let raw = fallback;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    // Depolama kapalıysa tercih bu oturumda kalır.
  }
  raw = fallback ?? raw;
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parseCameraPreference(raw);
  }
  return cached;
}

function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(eventName, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(eventName, notify);
  };
}

function update(change: Partial<CameraPreference>) {
  const raw = JSON.stringify({ ...read(), ...change });
  try {
    window.localStorage.setItem(key, raw);
    fallback = null;
  } catch {
    fallback = raw;
  }
  window.dispatchEvent(new Event(eventName));
}

export function useCameraPreference() {
  return [useSyncExternalStore(subscribe, read, () => defaults), update] as const;
}
