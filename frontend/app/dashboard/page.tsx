"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import SessionLoading from "@/features/auth/SessionLoading";
import { useSession } from "@/features/auth/useSession";
import WritingWorkspace from "@/features/workspace/WritingWorkspace";

export default function DashboardPage() {
  const router = useRouter();
  const session = useSession();
  const { token, user, bootstrapping } = session;
  useEffect(() => {
    if (!bootstrapping && !token) router.replace("/login");
  }, [bootstrapping, token, router]);
  if (bootstrapping) return <SessionLoading />;
  return token && user ? <WritingWorkspace key={user.id} session={session} /> : null;
}
