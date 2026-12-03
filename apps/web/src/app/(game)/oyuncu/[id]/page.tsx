import { PlayerScreen } from "@/features/player/PlayerScreen";

export const metadata = { title: "Oyuncu" };

// Değişken adresli sayfa: menüdeki usePathname derleme anında bilinemiyor (Next 16 cacheComponents).
// Sayfa sunucuda beklemeli (blocking) çalışsın. Kalıcı çözüm: GameNav'ı <Suspense> içine almak.

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PlayerScreen key={id} id={id} />;
}
