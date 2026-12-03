"use client";

// Ekranların kullanacağı tek giriş noktası (SÖZLEŞME — dışa açık hali değişmemeli).
//   const { season, loading, playNextRound, reset } = useSeason();
// Kulüp kurulmadıysa season = null olur.

import { useCallback, useEffect, useState } from "react";
import { completeUpgrades } from "@futballion/facilities";
import { isSupabaseConfigured } from "../../lib/supabase/env";
import { readClubFacilities } from "../facilities/lib/actions";
import { loadDemo } from "../facilities/lib/storage";
import { loadClub } from "../team-builder/lib/storage";
import { createDemoSeason, playNextRound as advanceSeason } from "./lib/demo-season";
import { nextTuesday } from "./lib/start-date";
import { loadSeason, saveSeason } from "./lib/storage";
import type { LocalSeason } from "./lib/types";

export function useSeason() {
  const [season, setSeason] = useState<LocalSeason | null>(null);
  const [loading, setLoading] = useState(true);
  const [facilities, setFacilities] = useState<Awaited<ReturnType<typeof readClubFacilities>>>();

  useEffect(() => {
    let active = true;
    const remoteFacilities = isSupabaseConfigured ? readClubFacilities() : Promise.resolve(null);
    remoteFacilities.then((remote) => {
      if (active) setFacilities(remote ?? loadDemo()?.facilities ?? null);
    }).catch((error: unknown) => {
      console.error("Tesisler okunamadı.", error);
      if (active) setFacilities(null);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let s = loadSeason();
    const club = loadClub();
    if (!s && club) {
      s = createDemoSeason(
        { id: club.id, name: club.name, shortName: club.shortName, crest: club.crest, players: club.players },
        Math.floor(Math.random() * 1_000_000_000),
        nextTuesday(new Date()),
      );
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayıcı deposundan tek seferlik yükleme
    setSeason(s);
    setLoading(false);
  }, []);

  const playNextRound = useCallback(() => {
    if (facilities === undefined) return;
    const current = facilities ? completeUpgrades(facilities, new Date()) : undefined;
    setSeason((s) => (s ? advanceSeason(s, { facilities: current }) : s));
  }, [facilities]);

  useEffect(() => {
    if (season) saveSeason(season);
  }, [season]);

  const reset = useCallback(() => {
    saveSeason(null);
    setSeason(null);
    window.location.reload();
  }, []);

  return { season, loading, playNextRound, reset, facilities };
}
