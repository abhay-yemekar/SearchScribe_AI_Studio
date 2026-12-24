"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/sentry";

/** Shown in place of a page that crashed. The rest of the app keeps running. */
export default function PageError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    reportError(error);
  }, [error]);

  return (
    <main className="poster site-lost is-error">
      <h1 className="poster-title">Something went wrong</h1>
      <p>This page stopped working. Every version you saved is safe.</p>
      <div>
        <button type="button" className="poster-button" onClick={() => retry()}>
          Try again
        </button>
        {/* A full page load gives a crashed page a clean start. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="poster-button is-line">
          Go to the home page
        </a>
      </div>
    </main>
  );
}
