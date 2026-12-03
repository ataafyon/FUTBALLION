import { notFound } from "next/navigation";
import { SharedMatch, shareMetadata } from "../../SharedMatch";
import { loadSharedMatch } from "../../shared-match";

// HTTP 404 için yanıt, yayın denetimi tamamlanana kadar bekler.
export const instant = false;

type Props = { params: Promise<{ id: string }> };

async function requireMatch({ params }: Props, withClip = false) {
  const { id } = await params;
  const match = await loadSharedMatch(id, undefined, withClip);
  if (!match) notFound();
  return match;
}

export async function generateMetadata(props: Props) {
  return shareMetadata(await requireMatch(props));
}

export default async function Page(props: Props) {
  return <SharedMatch match={await requireMatch(props)} />;
}
