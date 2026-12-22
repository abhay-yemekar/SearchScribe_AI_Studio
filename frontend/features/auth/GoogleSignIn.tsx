"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Script from "next/script";
import { z } from "zod";
import { apiFetch } from "@/lib/api/client";
import { isUnreachable } from "@/lib/api/errors";

const challengeSchema = z.discriminatedUnion("enabled", [
  z.object({ enabled: z.literal(false) }),
  z.object({ enabled: z.literal(true), client_id: z.string(), nonce: z.string() }),
]);

export type GoogleChallenge = z.infer<typeof challengeSchema>;

function loginChallenge() {
  return apiFetch<unknown>("/api/v1/auth/google/challenge", {}, { skipAuth: true });
}

type GoogleSdk = {
  accounts: {
    id: {
      initialize: (input: {
        client_id: string;
        nonce: string;
        auto_select: boolean;
        callback: (response: { credential: string }) => void;
      }) => void;
      renderButton: (
        container: HTMLElement,
        options: Record<string, string | number>,
      ) => void;
    };
  };
};

export default function GoogleSignIn({
  onCredential,
  onError,
  onUnreachable,
  showUnavailableMessage = false,
  challengeLoader = loginChallenge,
  unavailableMessage = "Google login isn't available here. Use your email and password.",
  failureMessage = "Google login didn't load. You can still use your email and password.",
  verificationLabel = "Verifying Google sign-in…",
}: {
  onCredential: (credential: string) => Promise<void>;
  onError: (message: string) => void;
  /** Called instead of onError when the API can't be reached at all. */
  onUnreachable?: () => void;
  showUnavailableMessage?: boolean;
  challengeLoader?: () => Promise<unknown>;
  unavailableMessage?: string;
  failureMessage?: string;
  verificationLabel?: string;
}) {
  const [challenge, setChallenge] = useState<z.infer<typeof challengeSchema> | null>(
    null,
  );
  const [sdkReady, setSdkReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential);
  const errorCallback = useRef(onError);
  const unreachableCallback = useRef(onUnreachable);
  const active = useRef(false);
  const processing = useRef(false);
  const generation = useRef(0);
  useEffect(() => {
    callback.current = onCredential;
    errorCallback.current = onError;
    unreachableCallback.current = onUnreachable;
  });

  useEffect(() => {
    let cancelled = false;
    active.current = true;
    generation.current++;
    // A fresh provider challenge replaces the old SDK authorization boundary.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setChallenge(null);
    void challengeLoader()
      .then((data) => {
        if (!cancelled) {
          setChallenge(challengeSchema.parse(data));
          setLoadFailed(false);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadFailed(true);
          setChallenge(null);
          if (unreachableCallback.current && isUnreachable(error))
            unreachableCallback.current();
          else errorCallback.current(failureMessage);
        }
      });
    return () => {
      cancelled = true;
      active.current = false;
    };
  }, [attempt, challengeLoader, failureMessage]);

  const render = useCallback(() => {
    const sdk = (window as Window & { google?: GoogleSdk }).google;
    if (!sdk || !container.current || !challenge?.enabled) return;
    const currentGeneration = generation.current;
    sdk.accounts.id.initialize({
      client_id: challenge.client_id,
      nonce: challenge.nonce,
      auto_select: false,
      callback: ({ credential }) => {
        if (
          !active.current ||
          generation.current !== currentGeneration ||
          processing.current
        )
          return;
        processing.current = true;
        setBusy(true);
        void callback
          .current(credential)
          .catch((error: unknown) => {
            if (active.current && generation.current === currentGeneration)
              errorCallback.current(
                error instanceof Error ? error.message : "Google sign-in failed.",
              );
          })
          .finally(() => {
            processing.current = false;
            if (active.current && generation.current === currentGeneration) {
              setBusy(false);
              setChallenge(null);
              setAttempt((value) => value + 1);
            }
          });
      },
    });
    container.current.replaceChildren();
    sdk.accounts.id.renderButton(container.current, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: "signin_with",
      // Google allows 200 to 400px; fill the form's column up to that.
      width: Math.min(400, container.current.clientWidth || 280),
    });
  }, [challenge]);

  useEffect(() => {
    if (sdkReady) render();
  }, [sdkReady, render]);
  if (loadFailed)
    return (
      <button
        type="button"
        onClick={() => {
          setLoadFailed(false);
          setAttempt((value) => value + 1);
        }}
        className="mb-4 block font-medium underline underline-offset-4"
      >
        Retry Google connection
      </button>
    );
  if (!challenge?.enabled) {
    return challenge?.enabled === false && showUnavailableMessage ? (
      <p role="status" className="mb-4 leading-relaxed">
        {unavailableMessage}
      </p>
    ) : null;
  }
  return (
    <div className="mb-4 flex min-h-10 flex-col gap-2">
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={() => {
          if (active.current) setSdkReady(true);
        }}
        onError={() => {
          if (active.current) onError(failureMessage);
        }}
      />
      <div ref={container} className={busy ? "pointer-events-none opacity-60" : ""} />
      {busy && <p role="status">{verificationLabel}</p>}
    </div>
  );
}
