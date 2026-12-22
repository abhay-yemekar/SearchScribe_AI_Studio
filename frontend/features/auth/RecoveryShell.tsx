import type { ReactNode } from "react";
import AuthShell from "./AuthShell";

// Used by the account page and its password form until they move to Poster.
export const recoveryInputClass =
  "w-full rounded-sm border border-stone-300 bg-white px-3 py-3 text-sm text-[#17252b] outline-hidden focus:border-[#17252b] focus-visible:ring-2 focus-visible:ring-[#17252b]/20";
export const recoveryButtonClass =
  "studio-primary-action inline-flex w-full items-center justify-center gap-2 bg-[#17252b] px-4 py-3 text-sm font-semibold text-white hover:bg-[#293f48] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#17252b] disabled:cursor-not-allowed disabled:opacity-60";
export const recoveryLinkClass =
  "font-medium underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#17252b]";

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
