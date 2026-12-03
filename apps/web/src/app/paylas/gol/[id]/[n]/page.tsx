import { notFound } from "next/navigation";
import { SharedMatch, shareMetadata } from "../../../SharedMatch";
import { goalOrdinal, loadSharedMatch } from "../../../shared-match";

// HTTP 404 için yanıt, yayın denetimi tamamlanana kadar bekler.
export const instant = false;

type Props = { params: Promise<{ id: string; n: string }> };

async function requireMatch({ params }: Props, withClip = false) {
  const { id, n } = await params;
  const ordinal = goalOrdinal(n);
  if (ordinal === null) notFound();
  const match = await loadSharedMatch(id, ordinal, withClip);
  if (!match) notFound();
  return match;
}

export async function generateMetadata(props: Props) {
  return shareMetadata(await requireMatch(props));
}

export default async function Page(props: Props) {
  return <SharedMatch match={await requireMatch(props, true)} />;
}
