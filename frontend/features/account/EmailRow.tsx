"use client";

import { useState } from "react";
import Link from "next/link";
import { recoveryError } from "@/features/auth/recovery-errors";
import { fetchCurrentUser, requestEmailVerification } from "@/lib/api/auth";
import type { User } from "@/lib/api/schemas";

export default function EmailRow({
  user,
  onChecked,
}: {
  user: User | null;
  onChecked: (user: User) => void;
}) {
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"send" | "check" | null>(null);

  async function send() {
    setBusy("send");
    setSent(null);
    setError(null);
    try {
      setSent((await requestEmailVerification()).message);
    } catch (failure) {
      setError(recoveryError(failure));
    } finally {
      setBusy(null);
    }
  }

  async function check() {
    setBusy("check");
    setError(null);
    try {
      onChecked(await fetchCurrentUser({ force: true }));
    } catch {
      setError("We couldn't check your email status. Try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="account-row">
      <div className="account-line">
        <div>
          <h3>Email</h3>
          {user ? <p>{user.email}</p> : null}
        </div>
        <p
          role="status"
          className={user?.email_verified ? "poster-chip-ok" : "poster-chip-open"}
        >
          {!user
            ? "We couldn't load your email status."
            : user.email_verified
              ? "Email verified"
              : "Email not verified"}
        </p>
      </div>
      {user && !user.email_verified ? (
        <div className="grid justify-items-start gap-3 pt-3">
          <p>
            Open the link we email you to confirm this address. Drafts and rewrites need a
            verified email.
          </p>
          <button
            type="button"
            className="poster-button is-small"
            disabled={busy !== null}
            onClick={() => void send()}
          >
            {busy === "send"
              ? "Sending…"
              : sent
                ? "Resend verification email"
                : "Send verification email"}
          </button>
          <Link href="/verify-email" className="poster-link">
            Have a code from an older email?
          </Link>
        </div>
      ) : null}
      {!user || !user.email_verified ? (
        <button
          type="button"
          className="poster-link mt-3"
          disabled={busy !== null}
          onClick={() => void check()}
        >
          {busy === "check" ? "Checking…" : user ? "I've opened the link" : "Try again"}
        </button>
      ) : null}
      {sent ? (
        <p role="status" className="poster-note mt-4">
          {sent}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="poster-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
