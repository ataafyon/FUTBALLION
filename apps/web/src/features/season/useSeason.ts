"use client";

// Ekranların kullanacağı tek giriş noktası (SÖZLEŞME — dışa açık hali değişmemeli).
//   const { season, loading, playNextRound, reset } = useSeason();
// Kulüp kurulmadıysa season = null olur.

import { useCallback, useEffect, useState } from "react";
import { loadClub } from "@/features/team-builder/lib/storage";
import { createDemoSeason, playNextRound as playRound } from "./lib/demo-season";
import type { LocalSeason } from "./lib/types";

const KEY = "futballion.season.v1";

function read(): LocalSeason | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as LocalSeason) : null;
    return parsed?.version === 1 ? parsed : null;
  } catch {
    return null;
  }
}

function write(season: LocalSeason | null) {
  try {
    if (season) window.localStorage.setItem(KEY, JSON.stringify(season));
    else window.localStorage.removeItem(KEY);
  } catch {
    // Depolama kapalıysa sezon sadece bu sayfada yaşar.
  }
}

function nextTuesday(): string {
  const d = new Date();
  d.setDate(d.getDate() + ((9 - d.getDay()) % 7 || 7));
  return d.toISOString().slice(0, 10);
}

export function useSeason() {
  const [season, setSeason] = useState<LocalSeason | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let s = read();
    const club = loadClub();
    if (!s && club) {
      s = createDemoSeason(
        { id: club.id, name: club.name, shortName: club.shortName, crest: club.crest, players: club.players },
        Math.floor(Math.random() * 1_000_000_000),
        nextTuesday(),
      );
      write(s);
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayıcı deposundan tek seferlik yükleme
    setSeason(s);
    setLoading(false);
  }, []);

  const playNextRound = useCallback(() => {
    setSeason((s) => {
      if (!s) return s;
      const next = playRound(s);
      write(next);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    write(null);
    setSeason(null);
    window.location.reload();
  }, []);

  return { season, loading, playNextRound, reset };
}
