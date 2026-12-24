"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { addPassword, changePassword, passwordAddChallenge } from "@/lib/api/auth";
import { clearAccessToken } from "@/lib/auth/token-store";
import { isApiError } from "@/lib/api/errors";
import GoogleSignIn from "./GoogleSignIn";
import PasswordInput from "@/components/poster/PasswordInput";
import { strongPasswordSchema } from "./password-schema";

const passwordSchema = z
  .object({
    currentPassword: z.string(),
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Passwords must match",
    path: ["confirmPassword"],
  });
type PasswordValues = z.infer<typeof passwordSchema>;

function passwordError(error: unknown, adding: boolean) {
  if (isApiError(error)) {
    if (error.code === "PASSWORD_CURRENT_INVALID")
      return "Your current password was not accepted. Check it and try again.";
    if (error.code === "PASSWORD_REUSED")
      return "Your new password must be different from your current password.";
    if (error.code === "PASSWORD_GOOGLE_VERIFICATION_FAILED")
      return "Google verification failed. Select the Google account already linked to SearchScribe and try again.";
    if (error.status === 429)
      return "Too many attempts. Wait a few minutes and try again.";
    if (error.status === 401)
      return "Your session expired. Log in again before changing your password.";
    if (error.status === 422) return "Check the password requirements and try again.";
    if (error.status === 409)
      return "How you log in has changed. Reload this page before continuing.";
    if (error.status === 400 || error.status === 403)
      return adding
        ? "Google verification failed. Select the Google account already linked to SearchScribe and try again."
        : "Your current password was not accepted. Check it and try again.";
  }
  return "We couldn't change your password. Check your connection and try again.";
}

export default function PasswordManagement({
  hasPassword,
  onComplete,
}: {
  hasPassword: boolean;
  onComplete: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleStep, setGoogleStep] = useState(false);
  const active = useRef(false);
  const submitting = useRef(false);
  const revision = useRef(0);
  const preparedPassword = useRef<string | null>(null);
  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
  });

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      preparedPassword.current = null;
      form.reset();
    };
  }, [form]);

  function editPasswords() {
    if (submitting.current) return;
    revision.current++;
    preparedPassword.current = null;
    setGoogleStep(false);
    setError(null);
  }

  async function mutate(values: PasswordValues, credential?: string) {
    if (submitting.current || !active.current) return;
    const currentRevision = revision.current;
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      if (hasPassword) await changePassword(values.currentPassword, values.password);
      else if (credential) await addPassword(credential, values.password);
      else return;
      const message = hasPassword
        ? "Your password is changed. Log in with the new one."
        : "Your password is added. Log in with it, or with Google as before.";
      preparedPassword.current = null;
      form.reset();
      // Mark completion before clearing the token so the protected page keeps
      // its confirmation visible instead of immediately redirecting to login.
      if (active.current && revision.current === currentRevision) onComplete(message);
      queryClient.clear();
      clearAccessToken();
    } catch (failure) {
      if (active.current && revision.current === currentRevision)
        setError(passwordError(failure, !hasPassword));
    } finally {
      submitting.current = false;
      if (active.current && revision.current === currentRevision) setBusy(false);
    }
  }

  async function submit(values: PasswordValues) {
    if (submitting.current || !active.current) return;
    if (hasPassword) {
      if (!values.currentPassword) {
        form.setError(
          "currentPassword",
          { message: "Enter your current password" },
          { shouldFocus: true },
        );
        return;
      }
      await mutate(values);
    } else {
      preparedPassword.current = values.password;
      setError(null);
      setGoogleStep(true);
    }
  }

  const { errors } = form.formState;
  const field = (name: keyof PasswordValues, id: string, help?: string) => ({
    id,
    disabled: busy,
    "aria-invalid": !!errors[name],
    "aria-describedby":
      [help, errors[name] ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined,
    ...form.register(name),
  });
  const problem = (name: keyof PasswordValues, id: string) =>
    errors[name] ? (
      <p id={`${id}-error`} role="alert" className="poster-error">
        {errors[name].message}
      </p>
    ) : null;

  return (
    <section aria-labelledby="password-heading" className="pt-5">
      <h4 id="password-heading" className="poster-heading">
        {hasPassword ? "Change password" : "Add a password"}
      </h4>
      <form
        method="post"
        noValidate
        onSubmit={(event) => void form.handleSubmit(submit)(event)}
        onChange={editPasswords}
        className="account-form"
      >
        {hasPassword ? null : (
          <p>
            Choose a password, then confirm the same Google account. Your posts and Google
            login stay as they are.
          </p>
        )}
        {hasPassword ? (
          <div>
            <label htmlFor="account-current-password" className="poster-label">
              Current password
            </label>
            <PasswordInput
              autoComplete="current-password"
              {...field("currentPassword", "account-current-password")}
            />
            {problem("currentPassword", "account-current-password")}
          </div>
        ) : null}
        <div>
          <label htmlFor="account-new-password" className="poster-label">
            New password
          </label>
          <PasswordInput
            autoComplete="new-password"
            {...field("password", "account-new-password", "account-password-help")}
          />
          <p id="account-password-help" className="poster-hint">
            8 to 128 characters, with at least one letter and one digit.
          </p>
          {problem("password", "account-new-password")}
        </div>
        <div>
          <label htmlFor="account-confirm-password" className="poster-label">
            Confirm new password
          </label>
          <PasswordInput
            autoComplete="new-password"
            {...field("confirmPassword", "account-confirm-password")}
          />
          {problem("confirmPassword", "account-confirm-password")}
        </div>
        {error ? (
          <p role="alert" className="poster-note is-problem">
            {error}
          </p>
        ) : null}
        {error?.startsWith("Your session expired") ? (
          <Link href="/login" className="poster-link w-fit">
            Log in again
          </Link>
        ) : null}
        {googleStep ? null : (
          <button type="submit" disabled={busy} className="poster-button">
            {busy
              ? "Changing password…"
              : hasPassword
                ? "Change password"
                : "Continue with Google"}
          </button>
        )}
        {hasPassword ? (
          <Link href="/forgot-password" className="poster-link w-fit">
            Forgot your current password?
          </Link>
        ) : null}
      </form>
      {googleStep ? (
        <div className="account-form">
          <p>
            Confirm your Google account to add this password. You will be logged out on
            every device.
          </p>
          <GoogleSignIn
            challengeLoader={passwordAddChallenge}
            showUnavailableMessage
            unavailableMessage="Google can't be checked here, so nothing changed. Keep logging in with Google."
            failureMessage="Google didn't load, so nothing changed. Try again in a moment."
            verificationLabel="Confirming Google and adding your password…"
            onError={setError}
            onCredential={async (credential) => {
              const password = preparedPassword.current;
              if (!password || !active.current) return;
              await mutate({ ...form.getValues(), password }, credential);
            }}
          />
          {busy ? <p role="status">Adding your password…</p> : null}
        </div>
      ) : null}
    </section>
  );
}
