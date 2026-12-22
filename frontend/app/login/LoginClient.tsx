"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import AuthForm from "@/features/auth/AuthForm";
import { useSession } from "@/features/auth/useSession";
import { Spinner } from "@/components/shared/States";

export default function LoginClient({
  initialMode,
}: {
  initialMode: "login" | "signup";
}) {
  const router = useRouter();
  const { token, bootstrapping } = useSession();

  useEffect(() => {
    if (!bootstrapping && token) router.replace("/dashboard");
  }, [bootstrapping, token, router]);

  if (!bootstrapping && token) {
    return (
      <div className="poster flex items-center justify-center gap-3 text-lg font-bold">
        <Spinner className="h-6 w-6" /> Opening your workspace…
      </div>
    );
  }
  return <AuthForm initialMode={initialMode} sessionPending={bootstrapping} />;
}
