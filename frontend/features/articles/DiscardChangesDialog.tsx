"use client";

import { useEffect, useId, useRef } from "react";

export default function DiscardChangesDialog({
  onKeep,
  onDiscard,
}: {
  onKeep: () => void;
  onDiscard: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const node = dialog.current;
    node?.showModal();
    keep.current?.focus();
    return () => {
      node?.close();
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        onKeep();
      }}
      className="poster-dialog"
    >
      <h2 id={titleId} className="poster-heading">
        Discard unsaved changes?
      </h2>
      <p id={descriptionId} className="mt-3">
        Your latest edits have not been saved. Keep editing, or discard them to continue.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          ref={keep}
          type="button"
          onClick={onKeep}
          className="poster-button is-line is-small"
        >
          Keep editing
        </button>
        <button
          type="button"
          onClick={onDiscard}
          className="poster-button is-red is-small"
        >
          Discard changes
        </button>
      </div>
    </dialog>
  );
}
