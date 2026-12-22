import "./globals.css";
import type { Metadata } from "next";
import Providers from "./providers";
import "./poster.css";
import {
  Bricolage_Grotesque,
  DM_Serif_Display,
  IBM_Plex_Mono,
  Manrope,
} from "next/font/google";

const sans = Manrope({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const display = DM_Serif_Display({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});
const mono = IBM_Plex_Mono({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const poster = Bricolage_Grotesque({
  subsets: ["latin"],
  axes: ["wdth", "opsz"],
  variable: "--font-poster",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://searchscribe-ai.vercel.app"),
  title: "SearchScribe | An open-source writing studio",
  description:
    "Shape a topic into an article, edit its SEO details, revise with version history, and export HTML.",
  icons: { apple: "/brand/apple-touch-icon.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // Font variables on <html>: Tailwind 4 resolves its theme (preflight's
    // code/kbd font, --default-font-family) at the root element.
    <html
      lang="en"
      className={`${sans.variable} ${display.variable} ${mono.variable} ${poster.variable}`}
    >
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
