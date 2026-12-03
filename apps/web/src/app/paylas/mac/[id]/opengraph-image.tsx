import { loadSharedMatch } from "../../shared-match";
import { shareImage } from "../../share-image";

export const dynamic = "force-dynamic";
export const alt = "Maç özeti";
export const contentType = "image/png";
export const size = { width: 1200, height: 630 };

export default async function OpenGraphImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return shareImage(await loadSharedMatch(id));
}
