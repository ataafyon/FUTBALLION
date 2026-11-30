import type { MatchResult } from "@futballion/shared";

export type TrainingMatchResult = MatchResult & { trainingAbsences?: Record<string, string> };
