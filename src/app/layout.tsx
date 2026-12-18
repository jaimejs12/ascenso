import type { Metadata, Viewport } from "next";
import { Lato, Michroma } from "next/font/google";
import { ServiceWorkerRegistrar } from "@/components/pwa/ServiceWorkerRegistrar";
import "./globals.css";

/** Lato: misiones, avisos y texto. Michroma: títulos, cabeceras y cifras de juego. */
const lato = Lato({ subsets: ["latin", "latin-ext"], weight: ["400", "700", "900"], variable: "--font-lato", display: "swap" });
const michroma = Michroma({ subsets: ["latin", "latin-ext"], weight: "400", variable: "--font-michroma", display: "swap" });

export const metadata: Metadata = {
  title: "Ascenso",
  description: "Tu plan de entrenamiento y hábitos, convertido en misiones diarias.",
  applicationName: "Ascenso",
  appleWebApp: { capable: true, title: "Ascenso", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: "/icons/192", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#05070c",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${lato.variable} ${michroma.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
