// Antrenman seçimini tarayıcıda saklar. Sezona uygulamayı PM ayrıca bağlayacak.
import { parseSettings, type TrainingSettings } from "./preview";

const KEY = "futballion.training.v1";

export function loadTrainingSettings(): TrainingSettings {
  try {
    return parseSettings(window.localStorage.getItem(KEY));
  } catch {
    return parseSettings(null);
  }
}

export function saveTrainingSettings(settings: TrainingSettings): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Depolama kapalıysa seçim sadece bu sayfada yaşar.
  }
}
