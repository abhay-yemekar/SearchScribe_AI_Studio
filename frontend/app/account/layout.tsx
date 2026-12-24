import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Your account | SearchScribe",
  robots: { index: false, follow: false },
};
// Nonce CSP from proxy.ts needs a per-request render (see lib/security-headers.mjs).
export const dynamic = "force-dynamic";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return children;
}
