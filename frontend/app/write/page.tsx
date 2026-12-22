import type { Metadata } from "next";
import WriteClient from "./WriteClient";

// Nonce CSP from proxy.ts needs a per-request render (see lib/security-headers.mjs).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your story | SearchScribe",
  robots: { index: false, follow: false },
};

export default function WritePage() {
  return <WriteClient />;
}
