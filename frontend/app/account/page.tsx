"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BrandLogo from "@/components/brand/BrandLogo";
import AccountDesk from "@/features/account/AccountDesk";
import SessionLoading from "@/features/auth/SessionLoading";
import { useSession } from "@/features/auth/useSession";

export default function AccountPage() {
  const session = useSession();
  const { token, bootstrapping, setUser } = session;
  const router = useRouter();
  // A new password ends every session, this one too. Say so here instead of jumping to login.
  const [done, setDone] = useState<string | null>(null);
  const ended = useRef(false);

  useEffect(() => {
    if (!bootstrapping && !token && !ended.current) router.replace("/login");
  }, [bootstrapping, token, router]);

  if (done)
    return (
      <div className="poster desk">
        <header className="desk-bar">
          <Link href="/" aria-label="SearchScribe home">
            <BrandLogo />
          </Link>
        </header>
        <main className="account-who">
          <h1 className="poster-title">Log in again</h1>
          <p role="status">{done}</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/login" className="poster-button">
              Go to login
            </Link>
            <Link href="/" className="poster-link">
              Back to website
            </Link>
          </div>
        </main>
      </div>
    );
  if (bootstrapping || !token) return <SessionLoading title="Opening your account" />;
  return (
    <AccountDesk
      session={session}
      onPasswordChanged={(message) => {
        ended.current = true;
        setDone(message);
        setUser(null);
      }}
    />
  );
}
