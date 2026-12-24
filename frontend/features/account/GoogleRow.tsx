"use client";

import { useState } from "react";
import PasswordInput from "@/components/poster/PasswordInput";
import GoogleSignIn from "@/features/auth/GoogleSignIn";
import type { Connections } from "@/lib/api/account";
import { linkGoogle } from "@/lib/api/auth";

export default function GoogleRow({
  connections,
  onLinked,
}: {
  connections: Connections;
  onLinked: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState("");
  const [linked, setLinked] = useState(false);
  const { google } = connections;

  return (
    <div className="account-row">
      <div className="account-line">
        <div>
          <h3>Google</h3>
          <p>{google ? "Google is linked to your account." : "Not linked."}</p>
        </div>
        {google || !connections.password ? null : (
          <button
            type="button"
            className="poster-button is-line is-small"
            aria-expanded={open}
            onClick={() => {
              setPassword("");
              setProblem("");
              setOpen(!open);
            }}
          >
            {open ? "Close" : "Link"} <span className="sr-only">Google account</span>
          </button>
        )}
      </div>
      {open && !google ? (
        <div className="account-form">
          <p>
            Type your password, then choose the Google account with the same email. Your
            posts stay in this account.
          </p>
          <div>
            <label htmlFor="link-password" className="poster-label">
              Current password to link Google
            </label>
            <PasswordInput
              id="link-password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          {password ? (
            <GoogleSignIn
              showUnavailableMessage
              unavailableMessage="Google login isn't available here."
              failureMessage="Google didn't load. Try again in a moment."
              onError={setProblem}
              onCredential={async (credential) => {
                await linkGoogle(credential, password);
                setPassword("");
                setProblem("");
                setLinked(true);
                onLinked();
              }}
            />
          ) : null}
          {problem ? (
            <p role="alert" className="poster-error">
              {problem}
            </p>
          ) : null}
        </div>
      ) : null}
      {linked ? (
        <p role="status" className="poster-note mt-4">
          Google is linked. You can log in either way now.
        </p>
      ) : null}
    </div>
  );
}
