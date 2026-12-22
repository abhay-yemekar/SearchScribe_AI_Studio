"use client";

import { useEffect, useRef } from "react";

/** Mount with a `key` per item so focus moves to Undo for each new delete. */
export default function UndoToast({
  message,
  onUndo,
}: {
  message: string;
  onUndo: () => void;
}) {
  const undoRef = useRef<HTMLButtonElement>(null);
  // The deleted row's button just disappeared; keep keyboard focus nearby.
  useEffect(() => {
    undoRef.current?.focus();
  }, []);

  return (
    <div role="status" className="desk-toast">
      <span className="min-w-0 truncate">{message}</span>
      <button
        ref={undoRef}
        type="button"
        onClick={onUndo}
        className="poster-button is-small"
      >
        Undo
      </button>
    </div>
  );
}
