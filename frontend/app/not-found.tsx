import type { Metadata } from "next";
import Link from "next/link";
import SitePage from "@/components/poster/SitePage";

export const metadata: Metadata = { title: "Page not found | SearchScribe" };

export default function NotFound() {
  return (
    <SitePage closing={false}>
      <section className="site-lost">
        <h1 className="poster-title">This page isn&apos;t here</h1>
        <p>The address may be mistyped, or the page may have moved.</p>
        <div>
          <Link href="/" className="poster-button">
            Go to the home page
          </Link>
          <Link href="/dashboard" className="poster-button is-line">
            Open your posts
          </Link>
        </div>
      </section>
    </SitePage>
  );
}
