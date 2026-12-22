"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { forgotPassword } from "@/lib/api/auth";
import { Spinner } from "@/components/shared/States";
import { useHydrated } from "@/lib/useHydrated";
import RecoveryShell from "./RecoveryShell";
import { recoveryError } from "./recovery-errors";

const schema = z.object({ email: z.string().trim().email("Enter a valid email") });

export default function ForgotPasswordForm() {
  const hydrated = useHydrated();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  });

  async function submit(values: z.infer<typeof schema>) {
    setError(null);
    setMessage(null);
    try {
      const result = await forgotPassword(values.email);
      setMessage(result.message);
    } catch (failure) {
      setError(recoveryError(failure));
    }
  }

  return (
    <RecoveryShell
      title="Forgot your password?"
      description="Enter your email and we'll send you a link to choose a new one."
    >
      <form method="post" onSubmit={form.handleSubmit(submit)} noValidate>
        <div>
          <label htmlFor="recovery-email" className="poster-label">
            Email
          </label>
          <input
            id="recovery-email"
            type="email"
            autoComplete="email"
            disabled={!hydrated}
            className="poster-input"
            aria-invalid={!!form.formState.errors.email}
            aria-describedby={
              form.formState.errors.email ? "recovery-email-error" : undefined
            }
            {...form.register("email")}
          />
          {form.formState.errors.email && (
            <p id="recovery-email-error" role="alert" className="poster-error">
              {form.formState.errors.email.message}
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="poster-error">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="leading-relaxed">
            {message}
          </p>
        )}
        <button
          type="submit"
          disabled={!hydrated || form.formState.isSubmitting}
          className="poster-button w-full"
        >
          {form.formState.isSubmitting && (
            <span aria-hidden="true">
              <Spinner />
            </span>
          )}
          {form.formState.isSubmitting
            ? "Requesting email…"
            : message
              ? "Request another email"
              : "Request reset email"}
        </button>
      </form>
      <p className="mt-5 leading-relaxed">
        If you signed up with Google, log in with Google on the{" "}
        <Link href="/login" className="poster-link">
          login page
        </Link>
        .
      </p>
      <p className="mt-3 text-[15px]">
        For privacy, we never say whether an email has an account.
      </p>
    </RecoveryShell>
  );
}
