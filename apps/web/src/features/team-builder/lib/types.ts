import type { Crest, PlayerAppearance, Position } from "@futballion/shared";

/** Sihirbazda oluşturulan, henüz kaydedilmemiş oyuncu. Özellikler her zaman 50'dir, burada tutulmaz. */
export interface PlayerDraft {
  /** Sadece arayüz için geçici kimlik. */
  key: string;
  firstName: string;
  lastName: string;
  position: Position;
  age: number;
  shirtNumber: number;
  appearance: PlayerAppearance;
}

export interface ClubDraft {
  name: string;
  shortName: string;
  /** Logo: editörle tasarlanmış veya yüklenmiş. */
  crest: Crest;
  /** Forma renkleri, "#rrggbb" */
  primaryColor: string;
  secondaryColor: string;
  players: PlayerDraft[];
}

export interface ValidationIssue {
  /** "name", "shortName", "squad" veya "player:<key>" */
  field: string;
  message: string;
}
