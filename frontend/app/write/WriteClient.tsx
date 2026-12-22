"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import SessionLoading from "@/features/auth/SessionLoading";
import { useSession } from "@/features/auth/useSession";
import StoryFlow from "@/features/story/StoryFlow";

export default function WriteClient() {
  const router = useRouter();
  const { token, user, bootstrapping } = useSession();
  useEffect(() => {
    if (!bootstrapping && !token) router.replace("/login");
  }, [bootstrapping, token, router]);
  if (bootstrapping) return <SessionLoading />;
  return token && user ? <StoryFlow key={user.id} userId={user.id} /> : null;
}
