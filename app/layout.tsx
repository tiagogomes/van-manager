import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Van Manager · Flight Club",
  description: "One van. More flying. Shared bookings, lifts and trip costs for your club.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Van Manager", statusBarStyle: "default" },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
