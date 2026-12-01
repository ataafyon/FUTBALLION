// GEL-12 (#315): "Ana ekrana ekle" kartının ne göstereceği (saf, testli).

export const INSTALL_DISMISS_KEY = "futballion.install-card";

export type InstallCardMode = "prompt" | "ios" | null;

/**
 * - Tarayıcı kurulabilir olduğunu bildirdiyse (beforeinstallprompt) → "Ana ekrana ekle" düğmesi.
 * - iPhone/iPad Safari'de (kurulum olayı yok) → "Paylaş → Ana Ekrana Ekle" anlatımı.
 * - Zaten uygulama olarak açıldıysa veya kullanıcı kapattıysa → kart yok.
 */
export function installCardMode(input: { canPrompt: boolean; userAgent: string; standalone: boolean; dismissed: boolean }): InstallCardMode {
  if (input.standalone || input.dismissed) return null;
  if (input.canPrompt) return "prompt";
  const ios = /iPhone|iPad|iPod/i.test(input.userAgent);
  return ios ? "ios" : null;
}
