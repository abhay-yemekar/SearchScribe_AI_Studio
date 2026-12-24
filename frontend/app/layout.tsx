import "./globals.css";
import type { Metadata } from "next";
import Providers from "./providers";
import "./poster.css";
import { Bricolage_Grotesque } from "next/font/google";

const poster = Bricolage_Grotesque({
  subsets: ["latin"],
  axes: ["wdth", "opsz"],
  variable: "--font-poster",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://searchscribe-ai.vercel.app"),
  title: "SearchScribe | Write it. Check it. Post it.",
  description:
    "Turn a topic and your own story into a blog post, check it beside its sources, and download it.",
  icons: { apple: "/brand/apple-touch-icon.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // On <html>, because Tailwind 4 resolves its default font at the root element.
    <html lang="en" className={poster.variable}>
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
