import { goalOrdinal, loadSharedMatch } from "../../../shared-match";
import { shareImage } from "../../../share-image";

export const dynamic = "force-dynamic";
export const alt = "Gol klibi";
export const contentType = "image/png";
export const size = { width: 1200, height: 630 };

export default async function OpenGraphImage({ params }: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await params;
  const ordinal = goalOrdinal(n);
  return shareImage(ordinal === null ? null : await loadSharedMatch(id, ordinal));
}
