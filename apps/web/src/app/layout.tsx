import type { Metadata, Viewport } from "next";
import { Exo_2, Geist, Geist_Mono } from "next/font/google";
import { ToastProvider } from "@/features/notifications/ToastProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "latin-ext"],
});

// Başlık yazı tipi (docs/BRAND.md). Kullanım: className="font-display"
const exo2 = Exo_2({
  variable: "--font-exo2",
  subsets: ["latin", "latin-ext"],
  weight: ["700", "800"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  // Sayfalar kısa başlık verir; sekmede "Kadro | FUTBALLION" görünür.
  title: { default: "FUTBALLION", template: "%s | FUTBALLION" },
  description: "Eşit başla. Efsane bitir. Arkadaşlarınla online futbol menajerliği.",
  // iPhone'da "Ana Ekrana Ekle" ile açılınca adres çubuğu olmadan, uygulama gibi açılır.
  appleWebApp: { capable: true, title: "FUTBALLION", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#0e0f14",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="tr"
      className={`${geistSans.variable} ${geistMono.variable} ${exo2.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
