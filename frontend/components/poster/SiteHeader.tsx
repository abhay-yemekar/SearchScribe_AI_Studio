"use client";

import Link from "next/link";
import BrandLogo from "@/components/brand/BrandLogo";
import { useSession } from "@/features/auth/useSession";

/** The bar above public pages in the Poster look. */
export default function SiteHeader() {
  const { user } = useSession({ publicView: true });
  return (
    <header className="desk-bar landing-bar">
      <Link href="/" aria-label="SearchScribe home">
        <BrandLogo />
      </Link>
      <nav aria-label="Main navigation">
        <Link href="/how-it-works" className="desk-link landing-wide">
          How it works
        </Link>
        <Link href="/features" className="desk-link landing-wide">
          Features
        </Link>
        <Link href="/example" className="desk-link landing-wide">
          Example
        </Link>
        <Link href={user ? "/account" : "/login"} className="desk-link">
          {user ? "Account" : "Log in"}
        </Link>
        <Link
          href={user ? "/dashboard" : "/login?mode=signup"}
          className="poster-button is-small"
          aria-label={user ? "Your posts" : "Start writing"}
        >
          {user ? "Your" : "Start"}
          <span className="desk-wide-word">{user ? "posts" : "writing"}</span>
        </Link>
      </nav>
    </header>
  );
}
