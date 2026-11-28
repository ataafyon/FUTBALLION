"use client";

// Ekranların kullanacağı tek giriş noktası (SÖZLEŞME — dışa açık hali değişmemeli).
//   const { season, loading, playNextRound, reset } = useSeason();
// Kulüp kurulmadıysa season = null olur.

import { useCallback, useEffect, useState } from "react";
import { completeDemoUpgrades } from "../facilities/lib/demo";
import { loadDemo } from "../facilities/lib/storage";
import { loadClub } from "../team-builder/lib/storage";
import { createDemoSeason, playNextRound as advanceSeason } from "./lib/demo-season";
import { loadSeason, saveSeason } from "./lib/storage";
import type { LocalSeason } from "./lib/types";

function nextTuesday(): string {
  const d = new Date();
  d.setDate(d.getDate() + ((9 - d.getDay()) % 7 || 7));
  return d.toISOString().slice(0, 10);
}

export function useSeason() {
  const [season, setSeason] = useState<LocalSeason | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let s = loadSeason();
    const club = loadClub();
    if (!s && club) {
      s = createDemoSeason(
        { id: club.id, name: club.name, shortName: club.shortName, crest: club.crest, players: club.players },
        Math.floor(Math.random() * 1_000_000_000),
        nextTuesday(),
      );
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayıcı deposundan tek seferlik yükleme
    setSeason(s);
    setLoading(false);
  }, []);

  const playNextRound = useCallback(() => {
    const demo = loadDemo();
    const facilities = demo ? completeDemoUpgrades(demo, new Date()).facilities : undefined;
    setSeason((s) => (s ? advanceSeason(s, { facilities }) : s));
  }, []);

  useEffect(() => {
    if (season) saveSeason(season);
  }, [season]);

  const reset = useCallback(() => {
    saveSeason(null);
    setSeason(null);
    window.location.reload();
  }, []);

  return { season, loading, playNextRound, reset };
}
