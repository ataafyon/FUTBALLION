"use client";

import { createContext, useContext, type ReactNode } from "react";

const Quality = createContext({ lowQuality: false, shadowColor: "" });

export function usePlayerMeshQuality() {
  return useContext(Quality);
}

export function PlayerMeshes({ children, lowQuality, shadowColor }: {
  children: ReactNode; lowQuality: boolean; shadowColor: string;
}) {
  return <Quality.Provider value={{ lowQuality, shadowColor }}>{children}</Quality.Provider>;
}
