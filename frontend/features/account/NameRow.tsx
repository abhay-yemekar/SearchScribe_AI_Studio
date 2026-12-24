"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { updateName } from "@/lib/api/account";
import type { User } from "@/lib/api/schemas";

export default function NameRow({
  user,
  onSaved,
}: {
  user: User;
  onSaved: (user: User) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);

  // Opening and closing swaps the button for the field, so move the focus with it.
  const opened = useRef(false);
  useEffect(() => {
    if (editing) {
      input.current?.focus();
      input.current?.select();
    } else if (opened.current) editButton.current?.focus();
    opened.current = editing;
  }, [editing]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Write a name.");
      input.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onSaved(await updateName(name.trim()));
      setSaved(true);
      setEditing(false);
    } catch {
      setError("We couldn't save your name. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="account-row">
      <div className="account-line">
        <div>
          <h3>Name</h3>
          {editing ? null : <p>{user.name}</p>}
        </div>
        {editing ? null : (
          <button
            ref={editButton}
            type="button"
            className="poster-button is-line is-small"
            aria-label="Edit name"
            onClick={() => {
              setName(user.name);
              setError(null);
              setSaved(false);
              setEditing(true);
            }}
          >
            Edit
          </button>
        )}
      </div>
      {editing ? (
        <form className="account-form" onSubmit={(event) => void save(event)} noValidate>
          <div>
            <label htmlFor="account-name" className="poster-label">
              Your name
            </label>
            <input
              ref={input}
              id="account-name"
              className="poster-input"
              autoComplete="name"
              maxLength={100}
              value={name}
              aria-invalid={!!error}
              aria-describedby={error ? "account-name-error" : undefined}
              onChange={(event) => setName(event.target.value)}
            />
            {error ? (
              <p id="account-name-error" role="alert" className="poster-error">
                {error}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="poster-button is-small" disabled={busy}>
              {busy ? "Saving…" : "Save name"}
            </button>
            <button
              type="button"
              className="poster-button is-line is-small"
              disabled={busy}
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}
      <p role="status" className={saved ? "poster-hint" : "sr-only"}>
        {saved ? "Name saved." : ""}
      </p>
    </div>
  );
}
