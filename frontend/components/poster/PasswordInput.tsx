"use client";

import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";

/** A password input with a button that shows what was typed. */
export default function PasswordInput(props: Omit<ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="poster-password">
      <input {...props} type={visible ? "text" : "password"} className="poster-input" />
      <button
        type="button"
        aria-label={visible ? "Hide password" : "Show password"}
        onClick={() => setVisible(!visible)}
      >
        <Icon aria-hidden className="h-5 w-5" />
      </button>
    </div>
  );
}
