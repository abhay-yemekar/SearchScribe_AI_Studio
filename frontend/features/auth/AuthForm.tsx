"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "next/link";

import { googleLogin, login, signup } from "@/lib/api/auth";
import GoogleSignIn from "./GoogleSignIn";
import { isApiError, isUnreachable } from "@/lib/api/errors";
import { Spinner } from "@/components/shared/States";
import PasswordInput from "@/components/poster/PasswordInput";
import AuthShell from "./AuthShell";
import { strongPasswordSchema } from "./password-schema";

const authSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().email("Enter a valid email"),
  password: strongPasswordSchema,
});

const loginSchema = authSchema.omit({ name: true });

type SignupValues = z.infer<typeof authSchema>;

const SLOW_SESSION_CHECK_MS = 8000;

function SessionCheck() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_SESSION_CHECK_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <p role="status" className="poster-note mb-4">
      {slow
        ? "SearchScribe is waking up. This can take about a minute."
        : "Checking your session…"}{" "}
      You can fill in the form while we connect.
    </p>
  );
}

export default function AuthForm({
  initialMode = "login",
  sessionPending = false,
  topic = "",
}: {
  initialMode?: "login" | "signup";
  sessionPending?: boolean;
  /** Typed on the home page; it is waiting in the workspace. */
  topic?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [serverError, setServerError] = useState<string | null>(null);
  const [unreachable, setUnreachable] = useState(false);
  const [busy, setBusy] = useState(false);

  const isSignup = mode === "signup";

  const form = useForm<SignupValues & { name?: string }>({
    resolver: zodResolver(isSignup ? authSchema : (loginSchema as never)),
    defaultValues: { name: "", email: "", password: "" },
  });
  const { errors } = form.formState;

  const onSubmit = async (values: SignupValues & { name?: string }) => {
    // A rotating refresh must finish before a second authentication mutation.
    if (sessionPending) return;
    setServerError(null);
    setBusy(true);
    try {
      if (isSignup) {
        await signup({
          name: values.name ?? "",
          email: values.email,
          password: values.password,
        });
      } else {
        await login({ email: values.email, password: values.password });
      }
      router.push("/dashboard");
    } catch (error) {
      if (isUnreachable(error)) {
        setUnreachable(true);
      } else if (isApiError(error)) {
        setServerError(error.message);
      } else {
        setServerError("Something went wrong. Try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      back={{ href: "/", label: "Back to SearchScribe" }}
      title={isSignup ? "Create account" : "Back to work"}
    >
      {topic ? (
        <p className="poster-note mb-4 wrap-anywhere">
          We kept your topic: <strong>{topic}</strong>
        </p>
      ) : null}
      {sessionPending ? (
        <SessionCheck />
      ) : unreachable ? (
        <div role="alert" className="poster-note is-problem mb-4">
          <p className="font-bold">We can&apos;t reach SearchScribe right now</p>
          <p>
            Your password isn&apos;t the problem. Check your internet connection, or try
            again in a few minutes.
          </p>
          <button
            type="button"
            className="poster-link mt-2"
            onClick={() => {
              setServerError(null);
              setUnreachable(false);
            }}
          >
            Try again
          </button>
        </div>
      ) : (
        <GoogleSignIn
          showUnavailableMessage
          onError={setServerError}
          onUnreachable={() => setUnreachable(true)}
          onCredential={async (credential) => {
            setServerError(null);
            await googleLogin(credential);
            router.push("/dashboard");
          }}
        />
      )}
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        {isSignup && (
          <div>
            <label htmlFor="name" className="poster-label">
              Name
            </label>
            <input
              id="name"
              type="text"
              autoComplete="name"
              className="poster-input"
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "name-error" : undefined}
              {...form.register("name")}
            />
            {errors.name && (
              <p id="name-error" role="alert" className="poster-error">
                {errors.name.message}
              </p>
            )}
          </div>
        )}

        <div>
          <label htmlFor="email" className="poster-label">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className="poster-input"
            placeholder="you@example.com"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "email-error" : undefined}
            {...form.register("email")}
          />
          {errors.email && (
            <p id="email-error" role="alert" className="poster-error">
              {errors.email.message}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="password" className="poster-label">
              Password
            </label>
            {!isSignup && (
              <Link href="/forgot-password" className="poster-link">
                Forgot password?
              </Link>
            )}
          </div>
          <PasswordInput
            id="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            aria-invalid={!!errors.password}
            aria-describedby={
              [isSignup && "password-hint", errors.password && "password-error"]
                .filter(Boolean)
                .join(" ") || undefined
            }
            {...form.register("password")}
          />
          {isSignup && (
            <p id="password-hint" className="poster-hint">
              Use 8–128 characters, including a letter and a digit.
            </p>
          )}
          {errors.password && (
            <p id="password-error" role="alert" className="poster-error">
              {errors.password.message}
            </p>
          )}
        </div>

        {serverError && (
          <p role="alert" className="poster-error">
            {serverError}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || sessionPending}
          className="poster-button is-red w-full"
        >
          {busy && <Spinner />}
          {busy ? "Please wait…" : isSignup ? "Sign up" : "Log in"}
        </button>
      </form>

      <button
        type="button"
        onClick={() => {
          setServerError(null);
          form.clearErrors();
          setMode(isSignup ? "login" : "signup");
        }}
        className="poster-link mt-4"
      >
        {isSignup ? "Already have an account? Log in" : "Don't have an account? Sign up"}
      </button>
    </AuthShell>
  );
}
