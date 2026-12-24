"use client";

import { useState } from "react";
import PasswordManagement from "@/features/auth/PasswordManagement";

export default function PasswordRow({
  hasPassword,
  onComplete,
}: {
  hasPassword: boolean;
  onComplete: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="account-row">
      <div className="account-line">
        <div>
          <h3>Password</h3>
          <p>
            {hasPassword
              ? "Changing it logs you out on every device."
              : "None yet. You log in with Google."}
          </p>
        </div>
        <button
          type="button"
          className="poster-button is-line is-small"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Close" : hasPassword ? "Change" : "Add"}{" "}
          <span className="sr-only">password form</span>
        </button>
      </div>
      {open ? (
        <PasswordManagement hasPassword={hasPassword} onComplete={onComplete} />
      ) : null}
    </div>
  );
}
