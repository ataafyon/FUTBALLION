// Bildirim (toast) sırası — saf, testli. Ekran sadece buradaki listeyi çizer.

export type ToastKind = "success" | "error" | "info";

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

/** Aynı anda en fazla bu kadar bildirim görünür. */
export const MAX_TOASTS = 3;
/** Bildirim bu kadar süre sonra kendiliğinden kapanır. */
export const TOAST_DURATION_MS = 4000;

/** Yeni bildirimi sona ekler; sınır aşılırsa en eski olanlar düşer. */
export function addToast(queue: readonly Toast[], toast: Toast, max = MAX_TOASTS): Toast[] {
  const next = [...queue, toast];
  return next.length > max ? next.slice(next.length - max) : next;
}

/** Bildirimi kapatır; yoksa listeyi aynen döner. */
export function removeToast(queue: readonly Toast[], id: number): Toast[] {
  return queue.some((t) => t.id === id) ? queue.filter((t) => t.id !== id) : [...queue];
}
