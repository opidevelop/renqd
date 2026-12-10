import type { Metadata } from "next";
import "./globals.css";
import "./ui-v4.css";
import PageTransition from "@/components/page-transition";

const siteTitle = "Renqd — Io Amo le Liste!";
const siteDescription =
  "Crea liste e classifiche su tutto ciò che ami. Organizza le tue passioni secondo le tue regole, confronta le tue scelte e condividile con la community.";

export const metadata: Metadata = {
  metadataBase: new URL("https://renqd.app"),
  title: { default: siteTitle, template: "%s | Renqd" },
  description: siteDescription,
  applicationName: "Renqd",
  openGraph: {
    type: "website",
    siteName: "Renqd",
    title: siteTitle,
    description: "Io Amo le Liste! Crea, organizza e condividi le classifiche delle tue passioni.",
    locale: "it_IT",
  },
  twitter: {
    card: "summary",
    title: siteTitle,
    description: siteDescription,
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="it" className="h-full antialiased">
      <body className="min-h-full">
        <PageTransition>{children}</PageTransition>
      </body>
    </html>
  );
}
