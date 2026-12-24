"use client";

import { useEffect } from "react";

import { reportError } from "@/lib/sentry";

// Replaces the root layout when it crashes, so it brings its own document and styles.
const button = {
  display: "inline-block",
  padding: "14px 24px",
  border: "2px solid #17205c",
  font: "inherit",
  fontWeight: 700,
  textDecoration: "none",
  cursor: "pointer",
};

export default function GlobalError({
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
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          alignItems: "center",
          background: "#ffc9dc",
          color: "#17205c",
          font: '500 19px/1.5 "Arial Narrow", Arial, sans-serif',
        }}
      >
        <title>Something went wrong | SearchScribe</title>
        <main style={{ padding: "48px clamp(20px, 4vw, 60px)" }}>
          <h1
            style={{
              margin: "0 0 20px",
              fontSize: "clamp(48px, 7vw, 96px)",
              fontWeight: 800,
              lineHeight: 0.95,
            }}
          >
            Something went wrong
          </h1>
          <p style={{ margin: "0 0 28px" }}>
            This page stopped working. Every version you saved is safe.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <button
              type="button"
              onClick={() => retry()}
              style={{ ...button, background: "#17205c", color: "#fff" }}
            >
              Try again
            </button>
            {/* A full page load, not client routing: the app shell itself crashed. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ ...button, color: "#17205c" }}>
              Go to the home page
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
