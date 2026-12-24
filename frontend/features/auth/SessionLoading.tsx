"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import BrandLogo from "@/components/brand/BrandLogo";
import { ArticleSkeleton, Spinner } from "@/components/shared/States";

export default function SessionLoading({
  title = "Opening your workspace",
}: {
  title?: string;
}) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <main className="poster desk">
      <header className="desk-bar">
        <Link href="/" aria-label="SearchScribe home">
          <BrandLogo />
        </Link>
      </header>
      <div className="desk-head">
        <h1 className="poster-title">{title}</h1>
        <p role="status" className="mt-4 flex items-center gap-3">
          <Spinner />{" "}
          {slow
            ? "SearchScribe is waking up. This can take about a minute."
            : "Restoring session…"}
        </p>
      </div>
      <div aria-hidden="true" className="desk-wait">
        <ArticleSkeleton />
      </div>
    </main>
  );
}
