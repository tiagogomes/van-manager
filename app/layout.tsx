import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Carrinha · Aboua Aboua Parapente",
  description: "A carrinha da Aboua: reservas, subidas locais, viagens e contas partilhadas.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Carrinha Aboua", statusBarStyle: "default" },
  icons: {
    icon: "/icon-192.png",
    shortcut: "/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-PT">
      <body className="antialiased">{children}</body>
    </html>
  );
}
