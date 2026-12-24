"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import BrandLogo from "@/components/brand/BrandLogo";
import type { useSession } from "@/features/auth/useSession";
import { fetchConnections, type Connections } from "@/lib/api/account";
import DraftsLeft from "./DraftsLeft";
import EmailRow from "./EmailRow";
import GoogleRow from "./GoogleRow";
import NameRow from "./NameRow";
import PasswordRow from "./PasswordRow";

export default function AccountDesk({
  session,
  onPasswordChanged,
}: {
  session: ReturnType<typeof useSession>;
  onPasswordChanged: (message: string) => void;
}) {
  const { user, setUser, logout } = session;
  const client = useQueryClient();
  const [loggingOut, setLoggingOut] = useState(false);
  const key = ["connections", user?.id];
  const connections = useQuery({
    queryKey: key,
    queryFn: fetchConnections,
    retry: false,
  });

  return (
    <div className="poster desk">
      <header className="desk-bar">
        <Link href="/" aria-label="SearchScribe home">
          <BrandLogo />
        </Link>
        <nav aria-label="Workspace">
          <Link href="/dashboard" className="desk-link">
            All posts
          </Link>
          <Link href="/account" className="desk-link" aria-current="page">
            Account
          </Link>
          <button
            type="button"
            className="desk-link"
            disabled={loggingOut}
            onClick={() => {
              setLoggingOut(true);
              void logout().finally(() => setLoggingOut(false));
            }}
          >
            Log out
          </button>
        </nav>
      </header>
      <main>
        <div className="account-blocks">
          <section className="account-who">
            <h1 className="poster-title">{user?.name ?? "Your account"}</h1>
            {user ? <p>{user.email}</p> : null}
          </section>
          <DraftsLeft userId={user?.id} />
        </div>
        <div className="account-parts">
          <section aria-labelledby="you-title">
            <h2 id="you-title">You</h2>
            {user ? <NameRow user={user} onSaved={setUser} /> : null}
            <EmailRow user={user} onChecked={setUser} />
          </section>
          <section aria-labelledby="login-title">
            <h2 id="login-title">How you log in</h2>
            {connections.isPending ? (
              <p role="status" className="account-row">
                Loading how you log in…
              </p>
            ) : connections.isError ? (
              <div className="account-row">
                <p role="alert" className="poster-note is-problem">
                  We couldn&apos;t load how you log in.
                </p>
                <button
                  type="button"
                  className="poster-link mt-4"
                  onClick={() => void connections.refetch()}
                >
                  Try again
                </button>
              </div>
            ) : (
              <>
                {connections.data.password || connections.data.google ? (
                  <PasswordRow
                    hasPassword={connections.data.password}
                    onComplete={onPasswordChanged}
                  />
                ) : null}
                <GoogleRow
                  connections={connections.data}
                  onLinked={() =>
                    client.setQueryData<Connections>(key, {
                      password: true,
                      google: true,
                    })
                  }
                />
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
