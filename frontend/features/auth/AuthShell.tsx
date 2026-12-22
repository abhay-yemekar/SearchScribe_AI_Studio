import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import BrandLogo from "@/components/brand/BrandLogo";
import PosterArt from "@/components/poster/PosterArt";

/** The page around login, sign up and account recovery. */
export default function AuthShell({
  back,
  title,
  children,
}: {
  back: { href: string; label: string };
  title: string;
  children: ReactNode;
}) {
  return (
    <main className="poster auth-shell">
      <PosterArt className="auth-art" />
      <div className="auth-column">
        <header className="auth-header">
          {back.href === "/" ? (
            <BrandLogo />
          ) : (
            <Link href="/" aria-label="SearchScribe home">
              <BrandLogo />
            </Link>
          )}
          <Link href={back.href} className="poster-link inline-flex items-center gap-2">
            <ArrowLeft aria-hidden className="h-4 w-4" /> {back.label}
          </Link>
        </header>
        <section aria-labelledby="auth-title" className="auth-panel">
          <h1 id="auth-title" className="poster-title">
            {title}
          </h1>
          {children}
        </section>
      </div>
    </main>
  );
}
