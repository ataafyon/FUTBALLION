import { createContext, useContext } from "react";
import type { StadiumConfig } from "./config";

export const StadiumSettings = createContext<StadiumConfig | undefined>(undefined);
export function useStadiumSettings() {
  return useContext(StadiumSettings);
}
