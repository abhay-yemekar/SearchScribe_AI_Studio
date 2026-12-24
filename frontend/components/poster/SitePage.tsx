import type { ReactNode } from "react";
import Link from "next/link";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";

/** The frame of every public page. */
export default function SitePage({
  children,
  closing = true,
}: {
  children: ReactNode;
  /** The last block, which asks the visitor to start. */
  closing?: boolean;
}) {
  return (
    <div className="poster landing">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main-content">
        {children}
        {closing ? (
          <section className="landing-close">
            <h2>What will you write first?</h2>
            <Link href="/login?mode=signup" className="poster-button">
              Start writing
            </Link>
          </section>
        ) : null}
      </main>
      <SiteFooter />
    </div>
  );
}
