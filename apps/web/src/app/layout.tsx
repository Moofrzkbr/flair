import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import "./globals.css";

// Une seule famille, utilisée avec intention : 400 texte, 500 interface, 700 chiffres forts, 800 titres.
const schibsted = Schibsted_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-schibsted",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Flair", template: "%s — Flair" },
  description: "Sourcing Vinted en temps réel et analyse des niches de vêtements qui se revendent.",
  applicationName: "Flair",
  appleWebApp: { capable: true, title: "Flair", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ecebe6" },
    { media: "(prefers-color-scheme: dark)", color: "#131412" },
  ],
};

// Appliqué avant l'affichage pour éviter le « flash » de mauvais thème.
const themeScript = `(function(){try{var t=localStorage.getItem('flair-theme')||'auto';var d=t==='sombre'||(t==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'sombre':'clair';}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" className={schibsted.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
