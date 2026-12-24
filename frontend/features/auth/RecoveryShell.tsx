import type { ReactNode } from "react";
import AuthShell from "./AuthShell";

export default function RecoveryShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <AuthShell back={{ href: "/login", label: "Back to login" }} title={title}>
      <p className="mb-6">{description}</p>
      {children}
    </AuthShell>
  );
}
